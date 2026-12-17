import { Role, draw_champion, eligible_count, roster_json } from './wasm/engine.js';
import hadeeths from './hadeeths.json' with { type: 'json' };

export type Lane = 'top' | 'jungle' | 'mid' | 'bot' | 'support';
export type Champion = { id: number; name: string; name_ar: string; roles: Lane[] };
export type Language = 'en' | 'ar';
export type Verdict = 'obeyed' | 'defied';
export type Revelation = { id: number; role: Role; revealAt: number; verdict: Verdict | null };
export type State = { role: Role; exiled: number[]; latest: Revelation | null; language: Language };
export const REVELATION_DELAY_MS = 2500;
export const RECKONING_DELAY_MS = 12_000;
export const storageKey = 'hadeeth-delivery:v1';
export const roles = [
    { value: Role.Top, label: 'Top', icon: 'top' },
    { value: Role.Jungle, label: 'Jungle', icon: 'jungle' },
    { value: Role.Mid, label: 'Mid', icon: 'mid' },
    { value: Role.Bot, label: 'Bot', icon: 'bot' },
    { value: Role.Support, label: 'Support', icon: 'support' },
    { value: Role.Any, label: 'Fill', icon: 'fill' },
] as const;

export const initialState = (): State => ({ role: Role.Any, exiled: [], latest: null, language: 'en' });
export function getRoster(): Champion[] {
    return JSON.parse(roster_json()) as Champion[];
}

function isRole(value: unknown): value is Role {
    return roles.some(role => role.value === value);
}

export function parseState(raw: string | null, roster: Champion[], now = Date.now()): State {
    if (raw === null) return initialState();
    try {
        const saved = JSON.parse(raw) as Partial<State>;
        const ids = new Set(roster.map(c => c.id));
        const exiled = Array.isArray(saved.exiled)
            ? [...new Set(saved.exiled.filter(id => ids.has(id)))] : [];
        const oldLatest = saved.latest;
        let latest: Revelation | null = null;
        if (oldLatest && exiled.includes(oldLatest.id) && isRole(oldLatest.role)) {
            const deadline = oldLatest.revealAt;
            const revealAt = Number.isSafeInteger(deadline) && deadline >= 0
                ? Math.min(deadline, now + REVELATION_DELAY_MS) : 0;
            const verdict = oldLatest.verdict === 'obeyed' || oldLatest.verdict === 'defied'
                ? oldLatest.verdict : null;
            // Older sessions had no reveal deadline or verdict. Their latest
            // champion becomes immediately visible, awaiting the new verdict.
            latest = { id: oldLatest.id, role: oldLatest.role, revealAt, verdict };
        }
        return {
            role: isRole(saved.role) ? saved.role : Role.Any,
            exiled, latest,
            language: saved.language === 'ar' ? 'ar' : 'en',
        };
    } catch {
        return initialState();
    }
}

export function available(state: State): number {
    return eligible_count(state.role, Uint32Array.from(state.exiled));
}

function browserEntropy(): number {
    return crypto.getRandomValues(new Uint32Array(1))[0];
}

export function isRevealing(state: State, now = Date.now()): boolean {
    return state.latest !== null && state.latest.revealAt > now;
}

export function awaitsVerdict(state: State): boolean {
    return state.latest !== null && state.latest.verdict === null;
}

// Derive the second deadline from the persisted revelation time. A refresh
// or language change cannot restart the reading period.
export function isReckoningDue(state: State, now = Date.now()): boolean {
    return state.latest !== null && awaitsVerdict(state) &&
        now >= state.latest.revealAt + RECKONING_DELAY_MS;
}

export function deliver(state: State, entropy: () => number = browserEntropy, now = Date.now()): State {
    if (isRevealing(state, now) || awaitsVerdict(state)) return state;
    const excluded = Uint32Array.from(state.exiled);
    let id: number;
    do {
        id = draw_champion(state.role, excluded, entropy());
    } while (id === -2);
    if (id === -1) return state;
    if (id <= 0 || state.exiled.includes(id)) throw new Error('Invalid engine result');
    return {
        ...state, exiled: [...state.exiled, id],
        latest: { id, role: state.role, revealAt: now + REVELATION_DELAY_MS, verdict: null },
    };
}

export function recordVerdict(state: State, verdict: Verdict, now = Date.now()): State {
    if (!state.latest || !isReckoningDue(state, now)) return state;
    return { ...state, latest: { ...state.latest, verdict } };
}

export function clearExile(state: State, now = Date.now()): State {
    if (awaitsVerdict(state) || isRevealing(state, now)) return state;
    return { ...state, exiled: [], latest: null };
}

export function toggleLanguage(state: State): State {
    return { ...state, language: state.language === 'en' ? 'ar' : 'en' };
}

// Original fictional gaming narrations, not religious quotations.
type HadeethEntry = { title_en: string; title_ar: string; en: string; ar: string };
const catalog: Record<string, HadeethEntry> = hadeeths;

// A deterministic choice keeps the decree and judgment stable on reload and
// when the language is changed. The satire is about the game, not real faith.
const decrees = [
    {
        en: (name: string) => `The scroll hath spoken: lock in ${name}! Turn not from the decree, lest the Rift bear witness to thy cowardice at champion select.`,
        ar: (name: string) => `قد نطقت اللفافة: ثبّت اختيار ${name}! فلا تحِد عن المرسوم لئلا يشهد الصدع على جبنك عند اختيار الأبطال.`,
    },
    {
        en: (name: string) => `Thy cursor is a test of conviction. Let it descend upon ${name}, and let neither temptation nor the counsel of thy duo lead it elsewhere!`,
        ar: (name: string) => `مؤشر الفأرة امتحان لعزمك. فليستقر على ${name}، ولا يغرّنك الإغراء ولا مشورة رفيقك فتختار سواه!`,
    },
    {
        en: (name: string) => `This is no suggestion, O pilgrim of the ranked queue. Lock in ${name}; the champions of the Rift shall remember whether thou kept faith with the scroll.`,
        ar: (name: string) => `ليست هذه مشورة يا حاجّ الطابور المصنّف. ثبّت اختيار ${name}، فإن أبطال الصدع سيذكرون هل وفيت بعهد اللفافة أم لا.`,
    },
    {
        en: (name: string) => `Behold, ${name} is thy appointed champion! Seal the choice with a righteous click, and surrender not thy resolve to the whispers of the meta.`,
        ar: (name: string) => `ألا إن ${name} هو الاختيار الموعود! اختمه بنقرة صالحة ولا تسلّم عزيمتك لهمسات الميتا.`,
    },
    {
        en: (name: string) => `The hour of trial is at hand. Cast aside all other picks and lock in ${name}, for the oracle has demanded a deed, not merely an admiring glance.`,
        ar: (name: string) => `قد دنت ساعة الامتحان. دع سائر الاختيارات وثبّت اختيار ${name}، فإن العرّاف طلب منك فعلًا لا مجرد نظرة إعجاب.`,
    },
    {
        en: (name: string) => `Go forth and play ${name}! Let the record of champion select proclaim thy obedience, not the shameful clicking of some unappointed champion.`,
        ar: (name: string) => `انطلق والعب بـ${name}! وليشهد سجل اختيار الأبطال على وفائك، لا على نقرك المخزي لاختيار بطل لم تعيّنه اللفافة.`,
    },
] as const;

export function mandate(champion: Champion) {
    const decree = decrees[champion.id % decrees.length];
    return { en: decree.en(champion.name), ar: decree.ar(champion.name_ar) };
}
export function narration(champion: Champion) {
    const entry = catalog[champion.id];
    if (!entry) throw new Error(`No hadeeth for champion ${champion.id}`);
    const decree = mandate(champion);
    return {
        titleEn: entry.title_en,
        titleAr: entry.title_ar,
        en: `Thus it is recorded in the scrolls of the Rift concerning ${champion.name}:\n\n${entry.en}\n\n${decree.en}`,
        ar: `هكذا سُطّر في لفائف الصدع في شأن ${champion.name_ar}:\n\n${entry.ar}\n\n${decree.ar}`,
    };
}
