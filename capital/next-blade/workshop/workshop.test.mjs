import assert from 'node:assert/strict';
import { test, beforeEach, afterEach, vi } from 'vitest';
import { getWorldState as world, loadWorldState, mutateWorld } from '../../../docs/collab/gemini/world/src/state.js';
import { computeBilletMetrics, evaluateCraftOrder, latestMatchingBlade } from '../../../docs/collab/gemini/world/src/forge-rules.js';
import { ORDER_SLIPS, WEAPON_NAME_PREFIXES, WEAPON_NAME_SUFFIXES } from '../../../docs/collab/gemini/world/src/forge-data.js';
import { applyItemDestination, takeSmallGuildDeposit } from '../../../docs/collab/gemini/world/src/forge-tx.js';
import * as C from '../../../docs/collab/gemini/world/src/craft-rules.js';
import { diagram, emergency, ironScraps, salvage, useStock, alloys, consign, equip, finish, measure, name, pending, persist, plan, quote, recommend, research, sample, smelt, start } from './model.js';
import { library, saveRecipe, fit, mend, recipeOf, fitted, canRefit } from './library.js';
import { matchPattern, patterns } from './research.js';
import { computeWielderCombatProfile } from '../../../docs/collab/gemini/world/src/forge-combat.js';
import { swordLook,swordCells } from '../../forge/sword.js';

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


const prototypes=[
  ['red_weir',{iron:2,redCopperSteel:4,steel:4}],
  ['reed_glow',{iron:4,featherSteel:3,silver:1,mithril:2}],
  ['watch_light',{iron:5,goldGleamSteel:3,copper:2}],
];
function stockedPattern(index){
  const [patternId,counts]=prototypes[index],p=patterns[index];
  mutateWorld(w=>Object.assign(w.warehouseMaterials,{redCopperSteel:8,featherSteel:8,goldGleamSteel:8,silver:6,copper:8}));
  const mix={...plan({counts}),profileId:p.profileId,handle:p.handle,guard:p.guard,ridge:p.ridge};
  const metrics=computeBilletMetrics(mix.slots);
  assert.equal(matchPattern(mix,metrics)?.patternId,patternId);
  return {mix,metrics,p};
}
for(const [i,[id]] of prototypes.entries()) {
  test(id+' is learned once after actual crafting and the same recipe has room for workshops to vary',()=>{
    const {mix,metrics,p}=stockedPattern(i);
    const wrong={...mix,handle:mix.handle==='wood'?'leather':'wood'};
    assert(!matchPattern(wrong,metrics));
    assert(!matchPattern(mix,metrics,p.min-.01));
    const draft=shape(start(mix).draft,.4);
    const t=C.shapeOf(draft.craft,metrics), stock={...world().materials};
    assert(!world().forge.discoveredPatterns.length);
    const first=finish(draft);
    assert.equal(first.item.patternId,id);
    assert.equal(first.item.patternName,p.name);
    assert.equal(first.item.technique.durability,t.durability+p.durability);
    assert.equal(first.item.sharpness,+(t.finalSharpness+(p.sharpness||0)).toFixed(1));
    assert.equal(first.item.technique.repairCost,t.repairCost+(p.repair||0));
    assert(!world().notebook.known.includes('swallow_return_blank'));
    assert.notEqual(swordLook(first.item).family,'standard');
    assert.equal(world().forge.discoveredPatterns[0].craftRange.summary,p.summary);
    assert.equal(computeWielderCombatProfile('smith',first.item).maxDurability,t.durability+p.durability);
    for(const [k,n] of Object.entries(metrics.counts)) assert.equal(stock[k]-world().materials[k],n);
    assert(!finish(draft).ok);
    loadWorldState();
    assert.equal(world().forge.discoveredPatterns[0].firstItemId,first.itemId);
    const next=finish(shape(start(recipeOf(first.item)).draft));
    assert.equal(next.item.patternId,id);
    assert.equal(next.discovered,null);
    assert.notEqual(first.item.weight,next.item.weight);
    assert.equal(world().forge.discoveredPatterns.length,1);
  });
}
test('named personal recipes live on after sale, cannot overwrite another title or recreate a sword for free',()=>{
  const {mix}=stockedPattern(0);
  const {itemId,item}=finish(shape(start(mix).draft));
  const second=finish(shape(start(recommend()).draft));
  const before=structuredClone(world().materials);
  assert(!saveRecipe(itemId,'<svg>',WEAPON_NAME_SUFFIXES[0]).ok);
  const save=(id,i)=>saveRecipe(id,WEAPON_NAME_PREFIXES[i],WEAPON_NAME_SUFFIXES[0]);
  assert(save(itemId,1).ok);
  assert(save(itemId,2).ok);
  assert.equal(library(world()).length,1);
  assert.equal(save(second.itemId,2).reason,'title_taken');
  assert.deepEqual(world().materials,before);
  assert(consign(itemId).ok);
  loadWorldState();
  const saved=library(world())[0];
  assert.deepEqual(saved.mix,recipeOf(item));
  assert.equal(saved.title,WEAPON_NAME_PREFIXES[2]+'·'+WEAPON_NAME_SUFFIXES[0]);
  assert.equal(saved.source.owner,'consigned:guild');
  assert(!fit(itemId,'silver').ok);
  const {draft}=start(saved.mix);
  assert.deepEqual(world().materials,before);
  const result=finish(shape(draft));
  assert.notEqual(result.itemId,itemId);
  assert.equal(before.redCopperSteel-world().materials.redCopperSteel,4);
});
for(const kind of ['silver','copper']){
  test(kind+' is one paid fitting per warehouse sword, with a real effect, no passive repair or sale premium',()=>{
    const {mix}=stockedPattern(0);
    const {itemId:id,item}=finish(shape(start(mix).draft));
    assert(!canRefit({...item,commissionOrderId:'commission'}));
    assert(!canRefit({...item,isPureGold:true}));
    assert(equip(id).ok);
    assert(!fit(id,kind).ok);
    assert(equip(id).ok);
    mutateWorld(w=>{w.items[id].currentDurability=15;w.gold=440;});
    const before=structuredClone(world());
    assert(fit(id,kind).ok);
    assert(!fit(id,kind).ok);
    assert(!fit(id,kind==='silver'?'copper':'silver').ok);
    loadWorldState();
    const after=world().items[id], tag=computeWielderCombatProfile('smith',after);
    assert.equal(after.currentDurability,15);
    assert.equal(quote(after),quote(item));
    assert.equal(after.weight,item.weight);
    assert.equal(after.firstWielder,before.items[id].firstWielder);
    assert.equal(after.maxDurability,tag.maxDurability);
    assert.equal(before.materials[kind]-world().materials[kind],1);
    assert.equal(before.materials[kind==='silver'?'steel':'iron']-world().materials[kind==='silver'?'steel':'iron'],1);
    assert.equal(fitted(item,kind).sharpness,after.sharpness);
    assert(swordCells(swordLook(after)).join()!==swordCells(swordLook({...after,inlay:null})).join());
    assert(mend(id).ok);
    assert(!mend(id).ok);
    assert.equal(before.gold-world().gold,after.technique.repairCost);
    assert.equal(world().items[id].currentDurability,tag.maxDurability);
    assert.equal(world().ledger.at(-1).refId,id);
  });
}
test('failure to save, depleted second ingredient, concurrent draft and foreign records never debit inlay materials',()=>{
  const {itemId:id}=finish(shape(start(recommend()).draft));
  mutateWorld(w=>{w.warehouseMaterials.iron=0;w.bag.slots.fill(null);w.bag.safeSlot=null;w.workshop.recipes=[null,{id,prefix:'x<script>',suffix:'x'}];});
  const before=structuredClone(world().materials);
  assert(!library(world()).length);
  assert(!fit(id,'copper').ok);
  assert.deepEqual(world().materials,before);
  mutateWorld(w=>{w.warehouseMaterials.iron=18;});
  const {draft}=start(recommend());
  assert(!fit(id,'copper').ok);
  assert(persist(draft,true).ok);
  const old=structuredClone(world());
  window.localStorage.setItem=()=>{throw new Error('full');};
  assert(!fit(id,'copper').ok);
  assert(!saveRecipe(id,'归燕','回钟').ok);
  assert.deepEqual(world(),old);
});
