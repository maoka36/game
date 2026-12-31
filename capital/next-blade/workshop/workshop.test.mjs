import assert from 'node:assert/strict';
import { test, beforeEach, afterEach, vi } from 'vitest';
import { getWorldState as world, loadWorldState, mutateWorld } from '../../../docs/collab/gemini/world/src/state.js';
import { computeBilletMetrics, evaluateCraftOrder, latestMatchingBlade } from '../../../docs/collab/gemini/world/src/forge-rules.js';
import { ORDER_SLIPS, WEAPON_NAME_PREFIXES, WEAPON_NAME_SUFFIXES } from '../../../docs/collab/gemini/world/src/forge-data.js';
import { applyItemDestination, takeSmallGuildDeposit } from '../../../docs/collab/gemini/world/src/forge-tx.js';
import * as C from '../../../docs/collab/gemini/world/src/craft-rules.js';
import { diagram, emergency, ironScraps, salvage, useStock, alloys, consign, equip, finish, measure, name, pending, persist, plan, quote, recommend, research, sample, smelt, start } from './model.js';

let data;
beforeEach(() => {
  data = null;
  vi.stubGlobal('window',{localStorage:{
    getItem() { return data; },
    setItem(k,v) { data=v; },
  }});
  loadWorldState();
  mutateWorld(s => {
    Object.assign(s.warehouseMaterials, {iron:28,steel:25,copper:2,mithril:8,gold:12});
    Object.assign(s.social.smallGuild, {depositUnlocked:true,bigGuildInvited:true});
  });
});
afterEach(() => vi.unstubAllGlobals());

function shape(d, loss = 0) {
  const c = d.craft;
  C.pour(c);
  c.w = [...C.FORM[c.form].T];
  c.heat = .6;
  c.loss = loss;
  c.spots = [];
  assert(C.quenchBlade(c));
  c.edge.fill(1);
  C.startFit(c, computeBilletMetrics(d.mix.slots));
  for(let i=0;i<3;i++) C.dropPart(c,0);
  assert(persist(d).ok);
  return d;
}

for (const key of ['whiteFeather','heavyBreaker','goldCollector','smallGuildDeposit','bigGuildCoop']) {
  for (const loss of [0,C.MAX_LOSS]) {
    test(key+' recommendation earns the tip at loss '+loss, () => {
      const order = ORDER_SLIPS[key], mix = recommend(order);
      const prev = { ...world().materials }, gold = world().gold;
      const {metrics,verdict} = measure(mix, prev, order);
      assert(verdict.eligible);
      if(order.depositGold) assert(takeSmallGuildDeposit().ok);
      const draft = shape(start(mix).draft, loss);
      const {itemId, item} = finish(draft);
      assert.equal(item.weight,metrics.weight-loss);
      if(order.grip) assert.equal(item.grip,order.grip);
      assert(evaluateCraftOrder(order,item).eligible);
      assert.equal(latestMatchingBlade(order,world().items).itemId,itemId);
      assert.equal(finish(draft).reason,'duplicate_op');
      for(const [id,n] of Object.entries(metrics.counts)) assert.equal(prev[id]-world().materials[id],n);
      const delivery = applyItemDestination(itemId,'deliver:order',{slipKey:key});
      assert(delivery.ok);
      assert.equal(world().gold-gold,order.baseGold+order.tipGold);
      assert(!consign(itemId).ok);
      assert(!equip(itemId).ok);
      assert(!latestMatchingBlade(order,world().items));
    });
  }
}

test('one billet survives reload until the final rivet, and blocks a second furnace', () => {
  const mix = recommend();
  const {draft} = start(mix);
  const stock = {...world().materials};
  assert(!finish(draft).ok);
  assert.equal(start(mix).reason,'occupied');
  assert.equal(smelt('featherSteel').reason,'occupied');
  shape(draft);
  loadWorldState();
  assert.deepEqual(world().materials,stock);
  assert.equal(pending(world()).craft.stage,'fit');
  assert(finish(pending(world())).ok);
  loadWorldState();
  assert.equal(pending(world()),null);
  assert.equal(persist(draft).reason,'duplicate_op');
  assert.equal(world().materials.iron,stock.iron-8);
});

test('incomplete and unaffordable billets never open a furnace', () => {
  const mix = recommend();
  mix.slots.pop();
  assert(!start(mix).ok);
  assert(!start(plan(sample('pure_mithril_sword'))).ok);
  assert(!pending(world()));
});

test('three alloys use raw inventory in whole batches; saving failure does not consume inputs', () => {
  for(const alloy of alloys) {
    const stock = {...world().materials};
    const r = smelt(alloy.id);
    assert(r.ok);
    assert(world().forge.alloyUnlocked.includes(alloy.id));
    assert.equal(world().materials[alloy.id],stock[alloy.id]+alloy.outputQty);
    for(const [id,n] of Object.entries(alloy.inputs)) assert.equal(world().materials[id],stock[id]-n);
  }
  const before = structuredClone(world());
  window.localStorage.setItem = () => { throw Error('QuotaExceeded'); };
  assert(!smelt('featherSteel').ok);
  assert.deepEqual(world(),before);
});

test('the hidden pattern needs both material and structural choices; its original wielder remains', () => {
  const mix = plan(sample('swallow_return_blank'));
  const plain = finish(shape(start({...mix,ridge:false}).draft));
  assert(!plain.discovered);
  const {discovered,itemId,item} = finish(shape(start(mix).draft));
  assert.equal(discovered.patternId,'swallow_return');
  assert.equal(research(world()).pattern.firstItemId,itemId);
  assert(world().notebook.known.includes('swallow_return_blank'));
  assert(name(itemId, WEAPON_NAME_PREFIXES[0],WEAPON_NAME_SUFFIXES[0]).ok);
  assert(equip(itemId).ok);
  assert(!consign(itemId).ok);
  assert(equip(itemId).ok);
  assert.equal(research(world()).pattern.firstWielder,world().smith.name);
  const before = world().gold;
  assert(consign(itemId).ok);
  loadWorldState();
  assert(!consign(itemId).ok);
  assert.equal(world().gold,before+quote(item));
});

test('a second tab cannot silently replace a save or consume its metal', () => {
  const before = structuredClone(world());
  data = '{}';
  assert.equal(start(recommend()).reason,'external_change');
  assert.deepEqual(world(),before);
  assert.equal(data,'{}');
});

test('an equipment save failure preserves the previous weapon and first wielder', () => {
  const result = finish(shape(start(recommend()).draft));
  const before = structuredClone(world());
  window.localStorage.setItem = () => { throw Error('QuotaExceeded'); };
  assert.equal(equip(result.itemId).reason,'save_failed');
  assert.deepEqual(world(),before);
});

test('emergency salvage needs four distinct iron pieces, pays no cash, and fills only the shortage', () => {
  assert(!salvage(ironScraps).ok);
  mutateWorld(s => {
    for(const id in s.warehouseMaterials) s.warehouseMaterials[id]=0;
    s.gold=0;
  });
  const iron = world().materials.iron;
  const need = 10-iron-world().materials.steel;
  assert(need>0);
  assert(!salvage(['shoe','link','oak','gear']).ok);
  assert(!salvage(['shoe','shoe','gear','bolts']).ok);
  const r=salvage(ironScraps);
  assert.equal(r.n,need);
  assert.equal(world().materials.iron,iron+need);
  assert.equal(world().gold,0);
  assert.equal(emergency(world()),0);
  assert.equal(useStock(world().materials).length,10);
  assert.equal(salvage(ironScraps).reason,'stock_sufficient');
});

test('salvage respects current iron price and counts all carried ingredients', () => {
  mutateWorld(s => {
    for(const id in s.warehouseMaterials) s.warehouseMaterials[id]=0;
    s.gold=18;
  });
  assert.equal(emergency(world()),3);
  mutateWorld(s => { s.westCart.cleared=true; });
  assert.equal(emergency(world()),0);
  assert(!salvage(ironScraps).ok);
});

test('a damaged workshop draft leaves stock intact and does not block later work', () => {
  const d=shape(start(recommend()).draft);
  mutateWorld(s=>{s.workshop.draft.craft.edge=null;});
  assert(!pending(world()));
  assert(!finish(d).ok);
  mutateWorld(s=>{s.workshop='bad write';});
  assert(start(recommend()).ok);
  assert(pending(world()));
});

test('the recipe check helps find an alternate pattern without unlocking it in advance', () => {
  const mix = plan(sample('swallow_return_blank'));
  mix.slots = ['iron','iron','iron','iron','steel','featherSteel','featherSteel','mithril','mithril','mithril'];
  assert(diagram(mix).every(([ok])=>ok));
  assert(!research(world()).pattern);
  assert(smelt('featherSteel').ok);
  const result = finish(shape(start(mix).draft));
  assert.equal(result.discovered.patternId,'swallow_return');
  assert.equal(world().materials.featherSteel,1);
  assert(!diagram({...mix,ridge:false}).every(([ok])=>ok));
});
