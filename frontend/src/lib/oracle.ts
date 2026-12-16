import { Role, draw_champion, eligible_count, roster_json } from './wasm/engine.js';

export type Lane = 'top' | 'jungle' | 'mid' | 'bot' | 'support';
export type Champion = { id: number; name: string; name_ar: string; roles: Lane[] };
export type State = { role: Role; exiled: number[]; latest: { id: number; role: Role } | null };
export const storageKey = 'hadeeth-delivery:v1';
export const roles = [
    { value: Role.Any, label: 'Any role' },
    { value: Role.Top, label: 'Top' },
    { value: Role.Jungle, label: 'Jungle' },
    { value: Role.Mid, label: 'Mid' },
    { value: Role.Bot, label: 'Bot' },
    { value: Role.Support, label: 'Support' },
] as const;

export const initialState = (): State => ({ role: Role.Any, exiled: [], latest: null });
export function getRoster(): Champion[] {
    return JSON.parse(roster_json()) as Champion[];
}

function isRole(value: unknown): value is Role {
    return roles.some(role => role.value === value);
}

export function parseState(raw: string | null, roster: Champion[]): State {
    if (raw === null) return initialState();
    try {
        const saved = JSON.parse(raw) as Partial<State>;
        const ids = new Set(roster.map(c => c.id));
        const exiled = Array.isArray(saved.exiled)
            ? [...new Set(saved.exiled.filter(id => ids.has(id)))] : [];
        const latest = saved.latest && exiled.includes(saved.latest.id) && isRole(saved.latest.role)
            ? saved.latest : null;
        return { role: isRole(saved.role) ? saved.role : Role.Any, exiled, latest };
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

export function deliver(state: State, entropy: () => number = browserEntropy): State {
    const excluded = Uint32Array.from(state.exiled);
    let id: number;
    do {
        id = draw_champion(state.role, excluded, entropy());
    } while (id === -2);
    if (id === -1) return state;
    if (id <= 0 || state.exiled.includes(id)) throw new Error('Invalid engine result');
    return { ...state, exiled: [...state.exiled, id], latest: { id, role: state.role } };
}

export function clearExile(state: State): State {
    return { ...state, exiled: [], latest: null };
}

// Original fictional narration templates, not religious quotations.
const wisdom: Record<Role, { lane: string; laneAr: string; en: string; ar: string }> = {
    [Role.Any]: {
        lane: 'Any eligible role', laneAr: 'أي موضع مناسب',
        en: 'Let not the promises of glory cause thee to neglect the humble minion. For the champion who forgets the small things shall soon behold a grey screen.',
        ar: 'لا تدع وعود المجد تنسيك الجندي الصغير، فإن البطل الذي يغفل عن صغائر الأمور سرعان ما يرى الشاشة رمادية.',
    },
    [Role.Top]: {
        lane: 'Top', laneAr: 'المسار العلوي',
        en: 'Be patient upon the lonely path, and when the enemy jungler appears for the third time, let thy retreat be wiser than thy pride.',
        ar: 'اصبر في المسار المنعزل، وإذا ظهر لاعب الأدغال المعادي للمرة الثالثة فليكن انسحابك أحكم من كبريائك.',
    },
    [Role.Jungle]: {
        lane: 'Jungle', laneAr: 'الأدغال',
        en: 'Tend thy camps with diligence, and let not the cries of three losing lanes lead thee into three further calamities.',
        ar: 'اعتن بمعسكراتك باجتهاد، ولا تدع صرخات ثلاثة مسارات خاسرة تقودك إلى ثلاث مصائب أخرى.',
    },
    [Role.Mid]: {
        lane: 'Mid', laneAr: 'المسار الأوسط',
        en: 'Gather thy minions before seeking glory elsewhere, for the wisdom of a roam is diminished when thy tower is left to perish.',
        ar: 'اجمع جنودك قبل طلب المجد في موضع آخر، فإن حكمة التجوال تنقص حين تترك برجك للهلاك.',
    },
    [Role.Bot]: {
        lane: 'Bot', laneAr: 'المسار السفلي',
        en: 'Stand not before thy protection, and chase not the wounded foe into the darkness. For damage dealt while alive is greater than damage imagined while dead.',
        ar: 'لا تتقدم على من يحميك، ولا تطارد العدو الجريح في الظلام، فإن الضرر الذي تلحقه وأنت حي أعظم مما تتخيله وأنت ميت.',
    },
    [Role.Support]: {
        lane: 'Support', laneAr: 'الدعم',
        en: 'Place thy wards where darkness gathers, and guide thy carry with patience. If they follow thee not, remember that vision cannot bestow wisdom upon the blind.',
        ar: 'ضع وسائل الرؤية حيث يجتمع الظلام، وأرشد رفيقك بالصبر، فإن لم يتبعك فتذكر أن الرؤية لا تمنح الحكمة لمن أبى أن يبصر.',
    },
};

export function narration(champion: Champion, role: Role) {
    const w = wisdom[role];
    return {
        en: `It was narrated among the people of the Rift that today's chosen champion is ${champion.name}.\n\nAnd it was said: ${w.en}\n\nAppointed role: ${w.lane}.`,
        ar: `رُوي عن أهل الصدع أن بطل هذا اليوم هو ${champion.name_ar}.\n\nوقيل: ${w.ar}\n\nالموضع المختار: ${w.laneAr}.`,
    };
}
