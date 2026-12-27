// Display exactly the same ten-slot blank as the forge. Do not unlock a hidden
// shape by matching a shopping list without its structural technique.
import { ALLOY_RESEARCH_TABLE, BASE_12_MATERIAL_IDS, TEN_SLOT_SAMPLES, expandRecipeToSlots } from './forge-data.js';
import { computeBilletMetrics } from './forge-rules.js';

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
