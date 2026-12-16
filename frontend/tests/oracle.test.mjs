import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import init, { Role, eligible_ids, eligible_count, draw_champion } from '../src/lib/wasm/engine.js';
import { parseState, initialState, getRoster, available, deliver, clearExile, narration, toggleLanguage } from '../src/lib/oracle.ts';
import hadeeths from '../src/lib/hadeeths.json' with { type: 'json' };
import { copy, championName, numberLabel } from '../src/lib/i18n.ts';

await init({ module_or_path: await readFile(new URL('../src/lib/wasm/engine_bg.wasm', import.meta.url)) });
const roster = getRoster();

test('fresh install: full roster and zero exiles', () => {
    const state = parseState(null, roster);
    assert.deepEqual(state, initialState());
    assert.equal(roster.length, 173);
    assert.equal(available(state), 173);
});
for (const [lane, role] of [['top',Role.Top],['jungle',Role.Jungle],['mid',Role.Mid],['bot',Role.Bot],['support',Role.Support]]) {
    test(`${lane} filters the catalog`, () => {
        const ids = roster.filter(c => c.roles.includes(lane)).map(c => c.id);
        assert.deepEqual([...eligible_ids(role,new Uint32Array())],ids);
        const state = deliver({...initialState(),role},()=>0);
        assert.equal(state.latest.id, ids[0]);
        assert.equal(available(state), ids.length-1);
    });
}
test('switching role does not pardon any champion', () => {
    const c = roster.find(c => c.roles.length > 1);
    const state = {...initialState(), exiled: [c.id]};
    for (const role of [Role.Top,Role.Jungle,Role.Mid,Role.Bot,Role.Support,Role.Any]) {
        assert.ok(![...eligible_ids(role,Uint32Array.from(state.exiled))].includes(c.id));
    }
});
test('draw state persists across serialization, clear restores all', () => {
    const state = deliver(initialState(),()=>0);
    assert.equal(state.exiled.length,1);
    assert.deepEqual(parseState(JSON.stringify(state),roster),state);
    assert.equal(available(clearExile(state)),roster.length);
    assert.deepEqual(clearExile(state).latest,null);
});
test('draws cannot repeat until clear', () => {
    let state = initialState();
    for(let i=0;i<roster.length;i++){
        const prior=state;
        state=deliver(state,()=>0);
        assert.ok(!prior.exiled.includes(state.latest.id));
    }
    assert.equal(available(state),0);
    assert.equal(deliver(state,()=>0),state);
    assert.equal(available(clearExile(state)),roster.length);
});
test('malformed storage falls back safely', () => {
    assert.deepEqual(parseState('broken-json',roster),initialState());
    const state=parseState(JSON.stringify({role:999,exiled:[roster[0].id,roster[0].id,999999],latest:null}),roster);
    assert.deepEqual(state.exiled,[roster[0].id]);
    assert.equal(state.role,Role.Any);
});
test('the two passages use their respective champion names', () => {
    const c=roster[0];
    const h=narration(c);
    assert.ok(h.en.includes(c.name));
    assert.ok(h.ar.includes(c.name_ar));
});
test('retry sentinel rejects the incomplete bucket', () => {
    const keep=roster.slice(0,3).map(c=>c.id);
    const excluded=Uint32Array.from(roster.filter(c=>!keep.includes(c.id)).map(c=>c.id));
    assert.equal(eligible_count(Role.Any,excluded),3);
    assert.equal(draw_champion(Role.Any,excluded,0xffffffff),-2);
    assert.equal(draw_champion(Role.Any,excluded,0xfffffffe),keep[2]);
});

test('existing v1 session migrates to English without losing exile or latest draw', () => {
    const { language, ...old } = deliver({ ...initialState(), role: Role.Jungle }, () => 0);
    assert.equal(language, 'en');
    assert.deepEqual(parseState(JSON.stringify(old), roster), { ...old, language: 'en' });
    assert.deepEqual(parseState(JSON.stringify({ ...old, language: 'fr' }), roster), { ...old, language: 'en' });
});

test('language toggle changes only language, persists, and survives clearing exile', () => {
    const state = deliver({ ...initialState(), role: Role.Mid }, () => 0);
    const arabic = toggleLanguage(state);
    assert.deepEqual(arabic, { ...state, language: 'ar' });
    assert.equal(available(arabic), available(state));
    assert.deepEqual(parseState(JSON.stringify(arabic), roster), arabic);
    assert.deepEqual(toggleLanguage(arabic), state);
    assert.deepEqual(clearExile(arabic), { ...arabic, exiled: [], latest: null });
});

test('every roster champion has a distinct titled bilingual passage', () => {
    assert.deepEqual(Object.keys(hadeeths).map(Number).sort((a,b)=>a-b),
        roster.map(c=>c.id).sort((a,b)=>a-b));
    for (const field of ['title_en', 'title_ar', 'en', 'ar']) {
        assert.equal(new Set(Object.values(hadeeths).map(entry => entry[field])).size, roster.length);
        assert.ok(Object.values(hadeeths).every(entry => typeof entry[field] === 'string' && entry[field].trim()));
    }
    for (const champion of roster) {
        const h = narration(champion);
        assert.equal(h.titleEn, hadeeths[champion.id].title_en);
        assert.equal(h.titleAr, hadeeths[champion.id].title_ar);
        assert.ok(h.en.includes(hadeeths[champion.id].en));
        assert.ok(h.ar.includes(hadeeths[champion.id].ar));
        assert.ok(h.en.includes(champion.name));
        assert.ok(h.ar.includes(champion.name_ar));
        assert.doesNotMatch(h.ar + h.titleAr, /[a-z]/i);
    }
});

test('narration contains no appointed-role label in either language', () => {
    for (const champion of roster) {
        const h = narration(champion);
        assert.doesNotMatch(h.en, /appointed role:/i);
        assert.doesNotMatch(h.ar, /الموضع المختار/);
        assert.ok(h.en.endsWith(hadeeths[champion.id].en));
        assert.ok(h.ar.endsWith(hadeeths[champion.id].ar));
    }
});

test('all UI copy keys and role labels have Arabic and English equivalents', () => {
    assert.deepEqual(Object.keys(copy.en).sort(), Object.keys(copy.ar).sort());
    assert.deepEqual(Object.keys(copy.en.positions), Object.keys(copy.ar.positions));
    for (const [key, value] of Object.entries(copy.ar)) {
        if (typeof value === 'string') {
            assert.ok(value.trim(), key);
            assert.doesNotMatch(value, /[a-z]/i, key);
        }
    }
    for (const position of Object.values(copy.ar.positions)) {
        assert.ok(position.trim());
        assert.doesNotMatch(position, /[a-z]/i);
    }
    assert.equal(numberLabel('ar', 173), '١٧٣');
    assert.equal(numberLabel('en', 173), '173');
    assert.equal(copy.en.available(1), '1 eligible champion');
    assert.match(copy.ar.available(173), /١٧٣/);
});

test('localized exile feedback uses the chosen language without mutating selection', () => {
    const state = deliver(initialState(), () => 0);
    const c = roster.find(champion => champion.id === state.latest.id);
    assert.ok(copy.en.enteredExile(championName('en', c)).includes(c.name));
    assert.ok(copy.ar.enteredExile(championName('ar', c)).includes(c.name_ar));
    assert.doesNotMatch(copy.ar.enteredExile(championName('ar', c)), /[a-z]/i);
    assert.deepEqual(toggleLanguage(state), { ...state, language: 'ar' });
});
