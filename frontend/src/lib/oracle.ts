import { Role, draw_champion, eligible_count, roster_json } from './wasm/engine.js';
import hadeeths from './hadeeths.json' with { type: 'json' };

export type Lane = 'top' | 'jungle' | 'mid' | 'bot' | 'support';
export type Champion = { id: number; name: string; name_ar: string; roles: Lane[] };
export type Language = 'en' | 'ar';
export type State = { role: Role; exiled: number[]; latest: { id: number; role: Role } | null; language: Language };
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

export function parseState(raw: string | null, roster: Champion[]): State {
    if (raw === null) return initialState();
    try {
        const saved = JSON.parse(raw) as Partial<State>;
        const ids = new Set(roster.map(c => c.id));
        const exiled = Array.isArray(saved.exiled)
            ? [...new Set(saved.exiled.filter(id => ids.has(id)))] : [];
        const latest = saved.latest && exiled.includes(saved.latest.id) && isRole(saved.latest.role)
            ? saved.latest : null;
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

export function toggleLanguage(state: State): State {
    return { ...state, language: state.language === 'en' ? 'ar' : 'en' };
}

// Original fictional gaming narrations, not religious quotations.
type HadeethEntry = { title_en: string; title_ar: string; en: string; ar: string };
const catalog: Record<string, HadeethEntry> = hadeeths;
const lanes: Record<Role, { en: string; ar: string }> = {
    [Role.Any]: { en: 'Any eligible role', ar: 'أي موضع مناسب' },
    [Role.Top]: { en: 'Top', ar: 'المسار العلوي' },
    [Role.Jungle]: { en: 'Jungle', ar: 'الأدغال' },
    [Role.Mid]: { en: 'Mid', ar: 'المسار الأوسط' },
    [Role.Bot]: { en: 'Bot', ar: 'المسار السفلي' },
    [Role.Support]: { en: 'Support', ar: 'الدعم' },
};

export function narration(champion: Champion, role: Role) {
    const entry = catalog[champion.id];
    if (!entry) throw new Error(`No hadeeth for champion ${champion.id}`);
    const lane = lanes[role];
    return {
        titleEn: entry.title_en,
        titleAr: entry.title_ar,
        en: `It was narrated among the people of the Rift concerning ${champion.name}:\n\n${entry.en}\n\nAppointed role: ${lane.en}.`,
        ar: `رُوي عن أهل الصدع في شأن ${champion.name_ar}:\n\n${entry.ar}\n\nالموضع المختار: ${lane.ar}.`,
    };
}
