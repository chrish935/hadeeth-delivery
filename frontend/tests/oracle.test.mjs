import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import init, { Role, eligible_ids, eligible_count, draw_champion } from '../src/lib/wasm/engine.js';
import { parseState, initialState, getRoster, available, deliver, clearExile, narration, toggleLanguage, isRevealing, isReckoningDue, awaitsVerdict, recordVerdict, mandate, REVELATION_DELAY_MS, RECKONING_DELAY_MS } from '../src/lib/oracle.ts';
import hadeeths from '../src/lib/hadeeths.json' with { type: 'json' };
import { copy, championName, numberLabel } from '../src/lib/i18n.ts';
import { judgment } from '../src/lib/judgment.ts';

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
    const due = state.latest.revealAt + RECKONING_DELAY_MS;
    const judged = recordVerdict(state, 'obeyed', due);
    assert.equal(available(clearExile(judged, due)),roster.length);
    assert.deepEqual(clearExile(judged, due).latest,null);
});
test('draws cannot repeat until clear', () => {
    let state = initialState();
    let now = 100_000;
    for(let i=0;i<roster.length;i++){
        const prior=state;
        state=deliver(state,()=>0,now);
        assert.ok(!prior.exiled.includes(state.latest.id));
        now += REVELATION_DELAY_MS + RECKONING_DELAY_MS;
        state=recordVerdict(state,'obeyed',now);
    }
    assert.equal(available(state),0);
    assert.equal(deliver(state,()=>0,now),state);
    assert.equal(available(clearExile(state,now)),roster.length);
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
    const due = arabic.latest.revealAt + RECKONING_DELAY_MS;
    const judged = recordVerdict(arabic, 'obeyed', due);
    assert.deepEqual(clearExile(judged, due), { ...arabic, exiled: [], latest: null });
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
        assert.ok(h.en.includes(hadeeths[champion.id].en));
        assert.ok(h.ar.includes(hadeeths[champion.id].ar));
        assert.ok(h.en.endsWith(mandate(champion).en));
        assert.ok(h.ar.endsWith(mandate(champion).ar));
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


test('refreshed roles include the observed secondary picks without reducing Fill', () => {
    const counts = [[Role.Top,67],[Role.Jungle,68],[Role.Mid,63],[Role.Bot,43],[Role.Support,53],[Role.Any,173]];
    for (const [role,count] of counts) assert.equal(eligible_count(role,new Uint32Array()),count);
    for (const id of [517,14,31,143,122,950,133,105,54,246,126,805,98,2,68]) {
        assert.ok([...eligible_ids(Role.Jungle,new Uint32Array())].includes(id), `Jungle: ${id}`);
    }
    assert.ok([...eligible_ids(Role.Support,new Uint32Array())].includes(517));
    assert.ok([...eligible_ids(Role.Bot,new Uint32Array())].includes(30));
    assert.ok(![...eligible_ids(Role.Jungle,Uint32Array.of(517))].includes(517));
});

test('a draw creates exactly one exile and a persisted 2.5 second deadline', () => {
    const now = 100_000;
    let calls = 0;
    const entropy = () => { calls++; return 0; };
    const state = deliver({...initialState(),role:Role.Jungle},entropy,now);
    assert.equal(calls,1);
    assert.equal(state.exiled.length,1);
    assert.equal(state.latest.revealAt,now+REVELATION_DELAY_MS);
    assert.equal(state.latest.verdict,null);
    assert.equal(isRevealing(state,now),true);
    assert.equal(isRevealing(state,state.latest.revealAt-1),true);
    assert.equal(isRevealing(state,state.latest.revealAt),false);
    assert.deepEqual(parseState(JSON.stringify(state),roster,now+500),state);
    assert.equal(deliver(state,entropy,now+100),state);
    assert.equal(calls,1);
    assert.equal(recordVerdict(state,'obeyed',now+100),state);
    assert.equal(clearExile(state,now+100),state);
});

test('verdict is required after revelation and cannot be overwritten', () => {
    const now=100_000;
    const state=deliver(initialState(),()=>0,now);
    const revealed=state.latest.revealAt;
    assert.equal(awaitsVerdict(state),true);
    assert.equal(deliver(state,()=>{ throw new Error('must not draw'); },revealed),state);
    assert.equal(clearExile(state,revealed),state);
    const due = revealed + RECKONING_DELAY_MS;
    assert.equal(recordVerdict(state,'defied',due-1),state);
    const defied=recordVerdict(state,'defied',due);
    assert.equal(defied.latest.verdict,'defied');
    assert.equal(awaitsVerdict(defied),false);
    assert.equal(recordVerdict(defied,'obeyed',due),defied);
    assert.deepEqual(parseState(JSON.stringify(defied),roster,due),defied);
    assert.deepEqual(toggleLanguage(defied),{...defied,language:'ar'});
    const next=deliver({...defied,role:Role.Mid},()=>0,due);
    assert.notEqual(next.latest.id,state.latest.id);
    assert.equal(next.latest.verdict,null);
    assert.equal(next.exiled.length,2);
    assert.equal(isRevealing(next,due),true);
    assert.deepEqual(clearExile(defied,due),{...defied,exiled:[],latest:null});
});

test('pre-verdict stored sessions migrate safely without redrawing', () => {
    const state = deliver(initialState(),()=>0,100_000);
    const old = {...state,latest:{id:state.latest.id,role:state.latest.role}};
    const migrated = parseState(JSON.stringify(old),roster,100_100);
    assert.deepEqual(migrated,{...state,latest:{...old.latest,revealAt:0,verdict:null}});
    assert.equal(isRevealing(migrated,100_100),false);
    assert.equal(awaitsVerdict(migrated),true);
    assert.equal(isReckoningDue(migrated,100_100),true);
    const malformed = {...old,latest:{...old.latest,revealAt:1e20,verdict:'bogus'}};
    assert.deepEqual(parseState(JSON.stringify(malformed),roster,100_100),migrated);
    const future = {...old,latest:{...old.latest,revealAt:999_999}};
    assert.equal(parseState(JSON.stringify(future),roster,100_100).latest.revealAt,100_100+REVELATION_DELAY_MS);
});

test('every decree and both judgments are stable, bilingual, and name their champion', () => {
    for (const c of roster) {
        assert.ok(mandate(c).en.includes(c.name));
        assert.ok(mandate(c).ar.includes(c.name_ar));
        assert.doesNotMatch(mandate(c).ar,/[a-z]/i);
        for (const verdict of ['obeyed','defied']) {
            const en=judgment(c,verdict,'en'),ar=judgment(c,verdict,'ar');
            assert.ok(en.includes(verdict === 'defied' ? c.name.toUpperCase() : c.name));
            if (verdict === 'defied') assert.equal(en,en.toUpperCase());
            assert.ok(ar.includes(c.name_ar));
            assert.doesNotMatch(ar,/[a-z]/i);
            assert.equal(judgment(c,verdict,'en'),en);
            assert.equal(judgment(c,verdict,'ar'),ar);
        }
        assert.notEqual(judgment(c,'obeyed','en'),judgment(c,'defied','en'));
        assert.notEqual(judgment(c,'obeyed','ar'),judgment(c,'defied','ar'));
    }
});

test('the Reckoning starts only after a persisted 12-second reading period', () => {
    const now = 100_000;
    const state = deliver(initialState(), () => 0, now);
    const revealAt = now + REVELATION_DELAY_MS;
    const due = revealAt + RECKONING_DELAY_MS;
    assert.equal(RECKONING_DELAY_MS, 12_000);
    assert.equal(isReckoningDue(initialState(), due), false);
    assert.equal(isReckoningDue(state, revealAt), false);
    assert.equal(isReckoningDue(state, due - 1), false);
    assert.equal(isReckoningDue(state, due), true);
    assert.equal(recordVerdict(state, 'obeyed', due - 1), state);
    const resumed = parseState(JSON.stringify(toggleLanguage(state)), roster, due - 500);
    assert.deepEqual(resumed.exiled, state.exiled);
    assert.equal(resumed.latest.id, state.latest.id);
    assert.equal(isReckoningDue(resumed, due - 1), false);
    assert.equal(isReckoningDue(resumed, due), true);
    const judged = recordVerdict(resumed, 'obeyed', due);
    assert.equal(isReckoningDue(judged, due + 1), false);
    assert.equal(recordVerdict(judged, 'defied', due + 1), judged);
});
