// Only the billet is local to this bench. Finished work, metal and receipts
// belong to the same world as the two opening commissions.
import { finishPattern } from './research.js';
import { refillCost } from '../road/progress.js';
import { commitAtomicWorldTx, getWorldState, hasExternalStorageMutation } from '../../../docs/collab/gemini/world/src/state.js';
import { MATERIALS_TABLE, PLAYABLE_MATERIAL_IDS, TEN_SLOT_SAMPLES, expandRecipeToSlots, ALLOY_RESEARCH_TABLE, WEAPON_NAME_PREFIXES, WEAPON_NAME_SUFFIXES } from '../../../docs/collab/gemini/world/src/forge-data.js';
import { addMaterialToWarehouseMut, consumeMaterialUnifiedMut } from '../../../docs/collab/gemini/world/src/inventory.js';
import { checkForgeMaterialAvailability, computeBilletMetrics, evaluateCraftOrder, smeltAlloyPure } from '../../../docs/collab/gemini/world/src/forge-rules.js';
import { discoveredMaterials } from '../../../docs/collab/gemini/world/src/recipe-book.js';
import { EDGE_CELLS, MAX_LOSS, formOf, newCraft, validCraft, shapeOf, historyOf, lookOf } from '../../../docs/collab/gemini/world/src/craft-rules.js';
import { applyItemDestination, commitForgedSword } from '../../../docs/collab/gemini/world/src/forge-tx.js';

export const alloys = ALLOY_RESEARCH_TABLE.filter(r => r.craftable);
export const sample = id => TEN_SLOT_SAMPLES.find(r => r.id === id);
export const countsText = counts => Object.entries(counts || {}).filter(([id,n]) => MATERIALS_TABLE[id] && n > 0)
  .map(([id,n]) => MATERIALS_TABLE[id].name + '×' + n).join(' ');
export const label = blade => blade.customName || (blade.isPureGold ? '纯金仪剑' : blade.patternName || blade.label);
export const madeHere = blade => blade?.kind === 'sword' && blade.formed && blade.itemId?.startsWith('sw-forged-');
export const rack = world => Object.values(world.items).filter(madeHere).sort((a, b) => b.forgeSeq - a.forgeSeq);
export function research(world) {
  const experience = rack(world).filter(b => !b.commissionOrderId).length;
  const discovered = discoveredMaterials(world).materials;
  const stage = experience >= 2 || discovered.includes('mithril') ? 3 : experience ? 2 : 1;
  const metals = PLAYABLE_MATERIAL_IDS.filter(id =>
    world.materials[id] > 0 || discovered.includes(id) || (MATERIALS_TABLE[id].isAlloy
      ? world.forge.alloyUnlocked.includes(id)
      : MATERIALS_TABLE[id].stage <= stage));
  return { stage, metals, pattern: world.forge.discoveredPatterns.find(d => d.patternId === 'swallow_return') };
}
export function plan(recipe, order) {
  return {
    slots: expandRecipeToSlots(recipe.counts),
    profileId: (order?.grip === 'two' || recipe.id === 'heavy_steel_sword') ? 'armorPiercer' : 'light',
    handle: order?.preferredHandle || 'wood',
    ridge: recipe.hiddenHintOnly === true,
    guard: recipe.hiddenHintOnly ? 'inward' : 'standard',
  };
}
export const recommend = order => plan(sample(order?.recommendedRecipeId) || sample('standard_steel_sword'), order);

export function measure(mix, stock, order) {
  const metrics = computeBilletMetrics(mix.slots);
  const missing = checkForgeMaterialAvailability(stock, metrics.counts).missing;
  const full = metrics.slotCount === 10 && mix.slots.length === 10 && mix.slots.every(id => PLAYABLE_MATERIAL_IDS.includes(id));
  const verdict = order && full ? evaluateCraftOrder(order, {
    kind:'sword', owner:'warehouse', formed:true, grip:mix.profileId === 'light' ? 'one' : 'two',
    weight:metrics.weight, materialCounts:metrics.counts, pureSteel:metrics.pureSteel,
    steelEquiv:metrics.steelEquiv, handle:mix.handle,
  }) : null;
  return { metrics, missing, verdict, full, ready:full && !missing.length };
}
// A diagram compares the current blank with a pattern. A heavy blank may
// still pass after trimming. Only commitForgedSword can unlock the diagram.
export function diagram(mix, m=computeBilletMetrics(mix.slots)) {
  return [
    [m.slotCount===10 && m.distinctMaterials>=2,'十份，用两种以上金属',m.distinctMaterials+' 种'],
    [m.sharpness>=28,'剑坯锋利度至少 28',m.sharpness],
    [m.toughness>=16,'剑坯韧性至少 16',m.toughness],
    [m.weight<=11.5 && m.slotCount===10,'成剑重量最多 11.5','坯重 '+m.weight],
    [mix.ridge,'剑脊留厚',mix.ridge?'已留脊':'普通'],
    [mix.guard==='inward','护手向内折',mix.guard==='inward'?'内折':'平直'],
  ];
}
const fail = reason => ({ ok:false, reason });
const expired = () => hasExternalStorageMutation() ? fail('external_change') : null;

// The final rivet commits through commitForgedSword. The op and forge sequence
// invalidate the previous draft in that same write, even after an abrupt reload.
export function pending(world) {
  const d = world.workshop?.draft;
  if (!d || d.seq !== world.forge.forgeCount || typeof d.opId !== 'string' ||
      world.forge.committedOps.includes(d.opId) || !Array.isArray(d.mix?.slots) ||
      d.mix.slots.length !== 10 || !measure(d.mix, world.materials).full || !validCraft(d.craft)) return null;
  const c = d.craft;
  if (!['light','armorPiercer'].includes(c.profileId) || c.profileId !== d.mix.profileId || c.form !== formOf(c.profileId) ||
      c.base !== computeBilletMetrics(d.mix.slots).weight ||
      !Number.isFinite(c.loss) || c.loss < 0 || c.loss > MAX_LOSS ||
      c.off.length !== 3 || !c.off.every(Number.isFinite) ||
      ![...c.spots,...c.cracks].every(s=>Number.isFinite(s?.t)&&Number.isFinite(s?.u)) ||
      (['fit','grind'].includes(c.stage) && (!Array.isArray(c.edge) ||
        c.edge.length !== EDGE_CELLS || !c.edge.every(Number.isFinite))) ||
      !['wood','leather'].includes(c.handle) || !Number.isInteger(c.part) || c.part < 0 || c.part > 3) return null;
  return structuredClone(d);
}

export function start(mix) {
  const world = getWorldState();
  if (pending(world)) return fail('occupied');
  const { metrics, ready } = measure(mix, world.materials);
  if (!ready) return fail('insufficient_materials');
  const seed = Date.now(), opId = 'ws-' + seed.toString(36) + '-' + Math.random().toString(36).slice(2,8);
  const craft = newCraft({ metrics, profileId:mix.profileId, handle:mix.handle, seed });
  Object.assign(craft, { ridge:mix.ridge, guard:mix.guard });
  const d = { opId, seq:world.forge.forgeCount, craft, mix:structuredClone(mix) };
  const result = persist(d);
  return result.ok ? { ok:true, draft:d } : result;
}
export function persist(draft, remove = false) {
  return expired() || commitAtomicWorldTx(st => {
    if (st.forge.forgeCount !== draft.seq || st.forge.committedOps.includes(draft.opId)) return fail('duplicate_op');
    const prev = pending(st);
    if (prev && prev.opId !== draft.opId) return fail('occupied');
    if (!st.workshop || typeof st.workshop !== 'object' || Array.isArray(st.workshop)) st.workshop={};
    st.workshop.draft = remove ? null : structuredClone(draft);
    return { ok:true };
  });
}
export function finish(draft) {
  const current = pending(getWorldState()), c = draft.craft;
  if (!current || current.opId !== draft.opId) return fail('duplicate_op');
  if (c.stage !== 'fit' || c.part !== 3 || c.profileId !== current.mix.profileId || !validCraft(c)) return fail('unformed');
  const metrics = computeBilletMetrics(current.mix.slots);
  const resolved = finishPattern({ ...current.mix, handle:c.handle, ridge:c.ridge, guard:c.guard }, metrics, shapeOf(c, metrics));
  return expired() || commitForgedSword({
    opId:current.opId, metrics, profileId:c.profileId, handleChoice:c.handle,
    keepRidge:c.ridge, guardFold:c.guard, ...resolved,
    look:lookOf(c), history:historyOf(c),
  });
}
export function smelt(id) {
  return expired() || commitAtomicWorldTx(st => {
    if (pending(st)) return fail('occupied');
    const result = smeltAlloyPure(st.materials, id);
    if (!result.ok) return result;
    for (const [mat, count] of Object.entries(result.consumed)) {
      const use = consumeMaterialUnifiedMut(st, mat, count, { reason:'smelt:' + id });
      if (!use.ok) return fail('insufficient_materials');
    }
    addMaterialToWarehouseMut(st, id, result.produced, {
      source:'alloy_smelt', detail:result.lineage + ' → ' + result.alloyName + '×' + result.produced,
    });
    if (!st.forge.alloyUnlocked.includes(id)) st.forge.alloyUnlocked.push(id);
    return result;
  });
}

// A guild sale uses the existing settlement journal. No flat windfall from
// selling costly billets. A better finish raises the price of the work.
export const quote = item => Math.floor(item.materialCost + 4 + item.grade * 6 + (item.patternId === 'swallow_return' ? 9 : 0));
export function consign(id) {
  const blade = getWorldState().items[id];
  if (!madeHere(blade) || blade.owner !== 'warehouse') return fail('owner_locked');
  return expired() || applyItemDestination(id, 'consign:guild', { price:quote(blade) });
}
export function name(id, prefix, suffix) {
  if (!WEAPON_NAME_PREFIXES.includes(prefix) || !WEAPON_NAME_SUFFIXES.includes(suffix)) return fail('bad_name');
  return expired() || commitAtomicWorldTx(st => {
    const blade = st.items[id];
    if (!madeHere(blade) || blade.owner !== 'warehouse') return fail('owner_locked');
    blade.customName = prefix + '·' + suffix;
    if (st.forge.lastForgeSnapshot?.itemId === id) st.forge.lastForgeSnapshot.label = blade.customName;
    return { ok:true };
  });
}
export function equip(id) {
  const blade = getWorldState().items[id];
  if (!madeHere(blade)) return fail('owner_locked');
  if (blade.owner === 'warehouse') return expired() || applyItemDestination(id, 'equip:smith');
  return expired() || commitAtomicWorldTx(st => {
    if (st.smith.equippedWeaponId !== id || st.items[id]?.owner !== 'equipped:smith') return fail('owner_locked');
    st.items[id].owner = 'warehouse';
    st.smith.equippedWeaponId = null;
    return { ok:true };
  });
}

// This is an emergency job, never a pile of gold. Count both pockets and
// storeroom, and check affordability again at handover.
export function shortage(w) {
  const n = PLAYABLE_MATERIAL_IDS.reduce((sum,id) => sum + Math.floor(w.materials[id] || 0),0);
  return Math.max(0,10-n);
}
export function emergency(w) {
  const n = shortage(w);
  return w.gold < n * refillCost(w,'iron') ? n : 0;
}

// Only suggest a plan. In particular never spend the player's rare metals
// automatically, even if gold is the only thing left in the cupboard.
export function useStock(stock) {
  const slots = [];
  for (const id of [...PLAYABLE_MATERIAL_IDS].sort((a,b) => MATERIALS_TABLE[a].unitCost - MATERIALS_TABLE[b].unitCost)) {
    const n = Math.min(10-slots.length, Math.floor(stock[id] || 0));
    for (let i=0; i<n; i++) slots.push(id);
    if (slots.length===10) break;
  }
  return slots;
}

export const ironScraps = ['shoe','link','bolts','gear'];
export function salvage(scraps) {
  if (scraps.length !== ironScraps.length || !ironScraps.every(s => scraps.includes(s))) return fail('sorting');
  return expired() || commitAtomicWorldTx(st => {
    const n = emergency(st);
    if (!n) return fail('stock_sufficient');
    addMaterialToWarehouseMut(st, 'iron', n, { source:'workshop_salvage',detail:'替老铁匠分拣旧料，换到轻铁 ×'+n });
    return { ok:true, n };
  });
}
