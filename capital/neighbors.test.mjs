import { test } from 'vitest';
import assert from 'node:assert/strict';
import {createDefaultWorldState, sanitizeWorldState} from '../docs/collab/gemini/world/src/state.js';
import {getTotalAvailableMat, consumeMaterialUnifiedMut} from '../docs/collab/gemini/world/src/inventory.js';
import {planVisit, commitVisit, readBoard} from '../docs/collab/gemini/world/src/shop-notes.js';

const hook='evt-barkeep-kettle-hook', bread='evt-baker-quiet-bread', tag='evt-maeve-tag-ledger';
const fresh=()=>createDefaultWorldState();
const has=(w,id)=>readBoard(w).offers.some(e=>e.eventId===id);
function perform(w,...args) {
  const plan=planVisit(w,...args);
  assert.ok(plan.ok,plan.reason);
  assert.ok(commitVisit(w,plan));
  return plan;
}

test('an old notebook is readable and opening is explicit, quiet, and story gated',()=>{
  const w=fresh();
  const saved=JSON.stringify(w);
  assert.equal(readBoard(w).journal.dayNumber,1);
  assert.equal(JSON.stringify(w),saved);
  w.cityLife={eileenMet:true};
  perform(w,'open');
  assert.ok(has(w,hook));
  for (const id of [tag,'evt-eileen-patrol-check','evt-nora-ink-measure']) assert.ok(!has(w,id));
  w.location.area='capital';
  assert.equal(planVisit(w,'close').ok,false);
  assert.equal(planVisit(w,'accept',hook,'repair_with_iron').ok,false);
});

test('confirmed handback charges once, even if stale buttons are clicked after reload',()=>{
  const w=fresh(), before=getTotalAvailableMat(w,'iron'), gold=w.gold;
  perform(w,'open');
  perform(w,'accept',hook,'repair_with_iron');
  assert.equal(getTotalAvailableMat(w,'iron'),before);
  const committed=perform(w,'settle',hook);
  assert.ok(committed.echo);
  assert.equal(commitVisit(w,committed),false);
  assert.equal(getTotalAvailableMat(w,'iron'),before-1);
  const loaded=sanitizeWorldState(JSON.parse(JSON.stringify(w))).state;
  assert.equal(planVisit(loaded,'settle',hook).ok,false);
  assert.equal(readBoard(loaded).journal.events[hook].status,'settled');
  assert.equal(getTotalAvailableMat(loaded,'iron'),before-1);
  assert.equal(loaded.gold,gold);
  assert.deepEqual(loaded.receipts,[]);
});

test('a changed stock level or tampered cost cannot consume iron or complete a favor',()=>{
  const w=fresh();
  perform(w,'open');
  perform(w,'accept',hook,'repair_with_iron');
  const cost=w.notebook.shopJournal.events[hook].metadata.requiresMaterials;
  cost.iron=5;
  assert.equal(planVisit(w,'settle',hook).ok,false);
  cost.iron=1;
  const planned=planVisit(w,'settle',hook);
  consumeMaterialUnifiedMut(w,'iron',getTotalAvailableMat(w,'iron'));
  assert.equal(commitVisit(w,planned),false);
  assert.equal(planVisit(w,'settle',hook).ok,false);
  assert.equal(readBoard(w).journal.events[hook].status,'accepted');
});

test('custody survives a day boundary and opening twice does not skip a day',()=>{
  const w=fresh();
  perform(w,'open');
  perform(w,'accept',bread,'accept_custody');
  perform(w,'defer',hook);
  perform(w,'close');
  assert.equal(planVisit(w,'close').ok,false);
  perform(w,'open');
  assert.equal(planVisit(w,'open').ok,false);
  assert.equal(readBoard(w).journal.dayNumber,2);
  perform(w,'settle',bread);
  perform(w,'decline',hook);
  assert.equal(planVisit(w,'accept',hook,'repair_with_iron').ok,false);
  assert.equal(readBoard(w).journal.events[hook].status,'declined');
});

test('foreign or broken journal stays untouched',()=>{
  for (const raw of ['bad json',{schemaVersion:99,dayNumber:2}]) {
    const w=fresh();
    w.notebook.shopJournal=raw;
    assert.equal(readBoard(w),null);
    assert.equal(planVisit(w,'open').ok,false);
    assert.equal(w.notebook.shopJournal,raw);
  }
});
