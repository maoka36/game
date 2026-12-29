// Display exactly the same ten-slot blank as the forge. Do not unlock a hidden
// shape by matching a shopping list without its structural technique.
import { ALLOY_RESEARCH_TABLE, BASE_12_MATERIAL_IDS, TEN_SLOT_SAMPLES, expandRecipeToSlots } from './forge-data.js';
import { computeBilletMetrics, evaluateCraftOrder } from './forge-rules.js';

export function learnedRecipe(counts) {
  if (!counts || Object.values(counts).reduce((n,v)=>n+v,0)!==10) return null;
  return TEN_SLOT_SAMPLES.find(r => r.id !== 'swallow_return_blank' &&
    Object.entries(r.counts).every(([id,n]) => counts[id] === n))?.id ?? null;
}

export function describeRecipe(recipe, stock) {
  const slots = expandRecipeToSlots(recipe.counts);
  const metrics = computeBilletMetrics(slots);
  const missing = Object.entries(recipe.counts).flatMap(([id,qty]) =>
    (stock[id] || 0) < qty ? [{id, qty: qty - (stock[id] || 0)}] : []);
  return { ...recipe, ...metrics, slots, missing };
}

export function discoveredMaterials(s) {
  const ids = new Set(['iron','steel']);
  for (const [id, n] of Object.entries(s.materials)) if (n>0) ids.add(id);
  for (const record of s.materialSources) if (record?.matId) ids.add(record.matId);
  for (const r of TEN_SLOT_SAMPLES) {
    if (s.notebook.known.includes(r.id)) Object.keys(r.counts).forEach(id => ids.add(id));
  }
  const alloys = ALLOY_RESEARCH_TABLE.filter(a => a.craftable &&
    (ids.has(a.id) || Object.keys(a.inputs).every(id => ids.has(id))));
  return { materials: BASE_12_MATERIAL_IDS.filter(id => ids.has(id)), alloys };
}

// Never trust an id alone as evidence of discovery. The bookmark is only
// a sorting preference and does not change the active order or billet.
export function bookPlans(world, order = null) {
  const {known, pinnedRecipeId} = world.notebook;
  return TEN_SLOT_SAMPLES.filter(r => known.includes(r.id)).map(recipe => {
    const r = describeRecipe(recipe, world.materials);
    const verdict = order && evaluateCraftOrder(order, {
      kind:'sword', status:'free', formed:true, grip:order.grip, materialCounts:r.counts,
      weight:r.weight, steel:r.pureSteel, pureSteel:r.pureSteel, steelEquiv:r.steelEquiv,
    });
    return { ...r, pinned:recipe.id === pinnedRecipeId, suggested:recipe.id === order?.recommendedRecipeId,
             fits:verdict?.eligible ?? null };
  }).sort((a,b) => Number(b.pinned)-Number(a.pinned) || Number(b.suggested)-Number(a.suggested));
}
