import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import init, { Role, eligible_ids, eligible_count, draw_champion } from '../src/lib/wasm/engine.js';
import { parseState, initialState, getRoster, available, deliver, clearExile, narration } from '../src/lib/oracle.ts';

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
    const h=narration(c,Role.Any);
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
