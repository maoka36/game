// Pure Forge Calculation, Craft Technique, Alloy Conservation & Hidden-Pattern Discovery Rules (F03–F24).
// ZERO DOM or localStorage dependencies — 100% unit-testable in Node and browser!

import { MATERIALS_TABLE, CHARACTER_COMFORT, ALLOY_RESEARCH_TABLE } from './forge-data.js';
import { evaluateFeatherOrder } from './pricing.js';

// Derive alloy fractions from a whole batch. Display fields in the table are
// rounded unit values. Rounding each slot would create or lose value.
const billetMaterials = { ...MATERIALS_TABLE };
for (const recipe of ALLOY_RESEARCH_TABLE) {
  if (!recipe.craftable) continue;
  const material = { ...MATERIALS_TABLE[recipe.id] };
  for (const key of ['weight', 'sharpness', 'toughness', 'unitCost']) {
    const batch = Object.entries(recipe.inputs).reduce((sum, [id, n]) => sum + MATERIALS_TABLE[id][key] * n, 0);
    material[key] = batch / recipe.outputQty;
  }
  billetMaterials[recipe.id] = material;
}

/**
 * Pure 10-slot billet stat calculator (F03, F04, F13, F17).
 * Computes exact total weight, sharpness, toughness, pure steel count, alloy steel-equivalent,
 * material cost valuation, composite bonuses (copper+iron sleeve), and pure-gold combat weakness!
 */
export function computeBilletMetrics(slots) {
  const safeSlots = Array.isArray(slots) ? slots.slice(0, 10) : [];
  let weight = 0;
  let sharpness = 0;
  let toughness = 0;
  let pureSteel = 0;
  let steelTwelfths = 0;
  let materialCost = 0;
  const counts = {};
  const traits = new Set();

  for (const id of safeSlots) {
    const m = billetMaterials[id];
    if (!m) continue;
    counts[id] = (counts[id] || 0) + 1;
    weight += m.weight;
    sharpness += m.sharpness;
    toughness += m.toughness;
    if (id === 'steel') pureSteel += 1;
    // R03: Exact rational twelfths (steel=12/12, redCopperSteel=9/12, featherSteel=8/12, goldGleamSteel=9/12)
    // Pure steel and alloys are mutually exclusive slots, so summing twelfths NEVER double-counts pureSteel!
    steelTwelfths += typeof m.steelTwelfths === 'number'
      ? m.steelTwelfths
      : Math.round((m.steelEquiv || 0) * 12);
    materialCost += m.unitCost;
    traits.add(`${m.name}：${m.trait}`);
  }

  // Round cleanly to 2 decimals to prevent IEEE float drift (e.g., 11.0000000001; 3 * 8/12 = 24/12 = 2 exact!)
  weight = Math.round(weight * 100) / 100;
  sharpness = Math.round(sharpness * 100) / 100;
  toughness = Math.round(toughness * 100) / 100;
  const steelEquiv = Math.round((steelTwelfths / 12) * 100) / 100;
  materialCost = Math.round(materialCost * 100) / 100;

  // F17: Copper + Iron composite structure (iron core + replaceable copper sleeve/guard!)
  const hasCopperIronComposite = (counts.iron || 0) >= 4 && (counts.copper || 0) >= 2;
  const compositeBonus = hasCopperIronComposite
    ? { label: '铁芯铜套复合结构（易修换、维修费 -25%，韧性 +2）', toughnessBonus: 2, repairDiscount: 0.25 }
    : null;
  if (compositeBonus) toughness += compositeBonus.toughnessBonus;

  // F17: Pure Gold sword explicitly flags combat weakness while remaining valid for collector orders!
  const isPureGold = safeSlots.length === 10 && (counts.gold || 0) === 10;
  const isPureMithril = safeSlots.length === 10 && (counts.mithril || 0) === 10;
  const combatWeaknesses = [];
  if (isPureGold) combatWeaknesses.push('纯金软重：重量 30 导致挥速大幅下降，刃口极软（耐久损耗 ×2.2），仅宜收藏与仪典');
  if (isPureMithril) combatWeaknesses.push('纯秘银易脆：韧性仅 10，连续格挡或硬碰会快速掉耐久且维护昂贵');
  if (toughness < 16 && !isPureGold && !isPureMithril) combatWeaknesses.push('剑身韧性偏低，长途护送需多备修剑费');

  return {
    slotCount: safeSlots.length,
    counts,
    weight,
    sharpness,
    toughness,
    pureSteel,
    steelTwelfths,
    steelEquiv,
    materialCost,
    traits: [...traits],
    compositeBonus,
    isPureGold,
    isPureMithril,
    combatWeaknesses,
    distinctMaterials: Object.keys(counts).length,
  };
}

/**
 * Generates an actionable material-swap suggestion when weight violates an order's maxWeight or minWeight (F04).
 * Example: 4 steel + 6 iron (w=14) for Lea (maxWeight=12) -> suggests swapping 2 steel down to 2 iron!
 */
export function suggestOrderAdjustment(slots, order) {
  const m = computeBilletMetrics(slots);
  const hints = [];
  if (!order) return hints;

  if (order.requirePureMaterial) {
    const reqName = MATERIALS_TABLE[order.requirePureMaterial]?.name || order.requirePureMaterial;
    if ((m.counts[order.requirePureMaterial] || 0) < 10) {
      hints.push(`此仪典收藏单要求十格全部使用「${reqName}」（当前 ${m.counts[order.requirePureMaterial] || 0}/10）`);
    }
    return hints;
  }

  if (order.maxWeight && m.weight > order.maxWeight) {
    const excess = Math.round((m.weight - order.maxWeight) * 100) / 100;
    const steelAvailableToSwap = Math.max(0, (m.counts.steel || 0) - (order.minSteel || 0));
    if (steelAvailableToSwap >= Math.ceil(excess)) {
      const swapN = Math.ceil(excess);
      hints.push(`超重 ${excess}：可将 ${swapN} 份精钢换回轻铁（重降为 ${Math.round((m.weight - swapN) * 100) / 100}，仍满足精钢下限）`);
    } else {
      hints.push(`超重 ${excess}：可换入更轻的轻铁（重 1）或秘银（重 0.5）/ 羽钢（重 1.5）减重`);
    }
  }

  if (order.minWeight && m.weight < order.minWeight) {
    const lack = Math.round((order.minWeight - m.weight) * 100) / 100;
    hints.push(`太轻了（差 ${lack} 冲量）：此单需要重量 ≥ ${order.minWeight}，可增加精钢（重 2）替代轻铁/秘银`);
  }

  const effectiveSteel = order.acceptAlloySteelEquiv ? m.steelEquiv : m.pureSteel;
  if (order.minSteel && effectiveSteel < order.minSteel) {
    const lack = Math.ceil(order.minSteel - effectiveSteel);
    hints.push(`${order.acceptAlloySteelEquiv ? '精钢（含当量）' : '纯精钢'}不足：至少还需补 ${lack} 份精钢`);
  }

  return hints;
}

/**
 * Evaluates character comfort independently from order hard requirements (F04, §11).
 */
export function evaluateCharacterComfort(wielderId, weight) {
  const ch = CHARACTER_COMFORT[wielderId] || CHARACTER_COMFORT.smith;
  if (weight > ch.comfortMax) {
    const over = Math.round((weight - ch.comfortMax) * 100) / 100;
    return {
      status: 'heavy',
      label: `${ch.name}略沉（超舒适上限 ${ch.comfortMax}，多 ${over}，攻速下降）`,
      speedPenalty: Math.min(0.45, 0.1 + over * 0.05),
    };
  }
  if (weight < ch.comfortMin) {
    return {
      status: 'light',
      label: `${ch.name}极轻快（低于常用区间 ${ch.comfortMin}–${ch.comfortMax}，冲量略轻）`,
      speedPenalty: 0,
    };
  }
  return {
    status: 'fit',
    label: `${ch.name}合手（舒适区间 ${ch.comfortMin}–${ch.comfortMax}）`,
    speedPenalty: 0,
  };
}

/**
 * R02: Pure material-stock availability check before any real forge commit.
 * NEVER clamps negative values — returns exact shortfall + real sourceHint for every missing material!
 */
export function checkForgeMaterialAvailability(materialsStock, counts) {
  const missing = [];
  const stock = materialsStock || {};
  for (const [matId, needRaw] of Object.entries(counts || {})) {
    const need = Number(needRaw) || 0;
    if (need <= 0) continue;
    const have = Math.max(0, Number(stock[matId]) || 0);
    if (have < need) {
      const m = MATERIALS_TABLE[matId];
      missing.push({
        matId,
        name: m?.name || matId,
        need,
        have,
        lack: need - have,
        sourceHint: m?.sourceHint || '野外探索 / 商驿采购',
      });
    }
  }
  return { ok: missing.length === 0, missing };
}

/**
 * Unified craft order evaluator covering White Feather (100% delegating to `evaluateFeatherOrder`!),
 * Heavy Armor-Piercer (`minWeight`), Pure-Gold Collector, and Small Guild orders (F04, F06, F17, F27, R03).
 */
export function evaluateCraftOrder(order, item) {
  if (!order || order.orderId === 'order-white-feather-01') {
    // Strictly reuse single entry for White Feather & all 8 feather.json cases!
    return evaluateFeatherOrder(order, item);
  }
  if (!item) return { eligible: false, reason: 'wrongKind', base: 0, tip: 0, total: 0 };

  const isOwnMaevePatrol = Boolean(
    !item.status
    && item.owner === 'reserved'
    && item.suppliedBy === 'maeve'
    && item.commissionOrderId === 'order-small-guild-01'
    && order.orderId === 'order-small-guild-01'
  );
  const status = isOwnMaevePatrol ? 'free' : (item.status ?? (
    item.owner === 'equipped:smith' || item.owner === 'equipped:bran' ? 'worn'
      : item.owner === 'reserved' || item.owner === 'consigned:guild' ? 'reserved'
      : item.owner && String(item.owner).startsWith('sold:') ? 'sold'
      : 'free'
  ));
  if (status === 'worn') return { eligible: false, reason: 'worn', base: 0, tip: 0, total: 0 };
  if (status === 'reserved') return { eligible: false, reason: 'reserved', base: 0, tip: 0, total: 0 };
  if (status === 'sold') return { eligible: false, reason: 'sold', base: 0, tip: 0, total: 0 };
  if (item.kind !== (order.kind || 'sword')) return { eligible: false, reason: 'wrongKind', base: 0, tip: 0, total: 0 };
  if (item.formed === false) return { eligible: false, reason: 'unformed', base: 0, tip: 0, total: 0 };
  // The grip is written once at the forge. Never infer it from weight, label or handle material.
  // Swords made before the field existed can only fill one-handed orders.
  if (order.grip === 'two' && item.grip !== 'two') return { eligible: false, reason: 'needTwoHand', base: 0, tip: 0, total: 0 };
  if (order.grip === 'one' && item.grip === 'two') return { eligible: false, reason: 'needOneHand', base: 0, tip: 0, total: 0 };

  if (order.requirePureMaterial) {
    const counts = item.materialCounts || {};
    if ((counts[order.requirePureMaterial] || 0) < 10) {
      return { eligible: false, reason: 'needPureGold', base: 0, tip: 0, total: 0 };
    }
  }
  if (order.maxWeight && item.weight > order.maxWeight) {
    return { eligible: false, reason: 'tooHeavy', base: 0, tip: 0, total: 0 };
  }
  if (order.minWeight && item.weight < order.minWeight) {
    return { eligible: false, reason: 'tooLight', base: 0, tip: 0, total: 0 };
  }
  const steelVal = order.acceptAlloySteelEquiv ? (item.steelEquiv ?? item.steel ?? 0) : (item.pureSteel ?? item.steel ?? 0);
  if (order.minSteel && steelVal < order.minSteel) {
    return { eligible: false, reason: 'needSteel', base: 0, tip: 0, total: 0 };
  }

  const base = order.baseGold || 100;
  const tip = order.preferredHandle && item.handle === order.preferredHandle ? (order.tipGold || 0) : 0;
  return { eligible: true, reason: 'ok', base, tip, total: base + tip };
}

// Both shop directions and the counter recommend the same player-made blade.
// Starter stock can still be picked explicitly. Never sell or reserve an item here.
export function latestMatchingBlade(order, items) {
  let choice;
  for (const id in items) {
    const blade = items[id];
    if (blade.owner !== 'warehouse' || !id.startsWith('sw-forged-')) continue;
    if (choice && (choice.forgeSeq ?? 0) > (blade.forgeSeq ?? 0)) continue;
    if (evaluateCraftOrder(order, blade).eligible) choice = blade;
  }
  return choice;
}

/**
 * Target silhouette specs for distinct forging profiles (F07):
 * - light: thin agile tip (`[14, 12, 6]`), targetLen 226
 * - armorPiercer: thick central spine (`[18, 17, 9]`), targetLen 212
 */
export const FORGE_PROFILES = {
  light: {
    id: 'light',
    grip: 'one',
    name: '单手轻剑',
    initW: [24, 24, 22],
    targetW: [14, 12, 6],
    initLen: 158,
    targetLen: 226,
  },
  armorPiercer: {
    id: 'armorPiercer',
    grip: 'two',
    name: '双手重剑',
    initW: [26, 26, 24],
    targetW: [18, 17, 9],
    initLen: 152,
    targetLen: 212,
  },
};

/**
 * Pure forging technique evaluator (F09, F10, F12, F20):
 * Translates exact root/belly/tip widths, length, quench score, honing precision, ridge & guard fold
 * into explainable Balance, Thickness, Edge Angle, Crit Rate, Crit Multiplier, Durability, Repair Cost,
 * ONE actionable next-hammer tip, and NEVER shrinks billet weight losslessly!
 */
export function evaluateTechniqueOutcome({
  metrics,
  profileId = 'light',
  w = [14, 12, 6],
  len = 220,
  quenchScore = 0, // 0..100 (0 when quench not yet unlocked/performed)
  honeScore = 0,   // 0..100 (0 when hone not yet unlocked/performed)
  quenchUnlocked = true, // R12: never prompt locked steps!
  honeUnlocked = true,
  keepRidge = false,
  guardFold = 'standard', // 'standard' | 'inward'
  handle = 'wood',
  trimmedScrap = 0, // Only explicit scrap removal alters weight (NEVER lossless!)
  craft = null, // Marks left by the hands-on forge: { fit, sharp, tough, cap }, see craft-rules.js
}) {
  const prof = FORGE_PROFILES[profileId] || FORGE_PROFILES.light;
  let err = 0;
  for (let i = 0; i < 3; i++) err += Math.abs(w[i] - prof.targetW[i]);
  const lenErr = Math.abs(len - prof.targetLen) / 14;
  const fit = craft?.fit ?? Math.round(Math.max(25, Math.min(100, 100 - err * 3.4 - lenErr * 2.5)));
  const formed = fit >= 65;

  // Explainable physical geometry (F09):
  // 1) Center of Balance (root vs tip ratio): root heavier -> handle-balanced (faster/higher crit control); tip heavier -> forward-weighted (higher raw impact)
  const balanceRatio = Number(((w[0] - w[2]) / Math.max(1, w[0] + w[2])).toFixed(2));
  const balanceTag = balanceRatio >= 0.36 ? '重心靠柄（快抽精准）'
    : balanceRatio <= 0.16 ? '重心靠前（重劈破甲）'
    : '重心居中（攻守均衡）';

  // 2) Cross-section thickness (belly thickness): thicker -> more durability, thinner -> sharper edge angle
  const bellyThick = Number(w[1].toFixed(1));
  const thicknessTag = bellyThick >= 15.5 ? '厚脊耐冲（耐久↑）'
    : bellyThick <= 10.5 ? '薄刃轻锐（锋利↑，耐久↓）'
    : '标准截面（均衡）';

  // 3) Edge Angle (derived from tip taper + honing): narrower angle -> higher crit chance & crit damage, higher maintenance
  const tipThinBonus = Math.max(0, 12 - w[2]) * 0.45;
  const edgeAngleDeg = Math.round(Math.max(14, Math.min(34, 28 - tipThinBonus - (honeScore / 100) * 8.2)));
  const edgeTag = edgeAngleDeg <= 18 ? `薄锋锐角 ${edgeAngleDeg}°（高暴击）`
    : edgeAngleDeg >= 25 ? `厚实钝角 ${edgeAngleDeg}°（耐崩口）`
    : `标准刃角 ${edgeAngleDeg}°`;

  // Craftsmanship drives Crit Rate & Crit Multiplier (F10 — materials drive base stats!):
  // Calibrated directly to FORGE_REFERENCE.md §11 table:
  //   Early basic (~3% / 1.50x / +1.5%), Mid honed (~12% / 1.65x / +7.8%), Late honed+balanced (~24% / 1.80x / +19.2%)
  const balanceCritBonus = balanceRatio >= 0.34 ? 0.025 : 0;
  const honeCritBonus = (honeScore / 100) * 0.145;
  const ridgePrecisionBonus = keepRidge && guardFold === 'inward' ? 0.04 : 0;
  const craftCritRate = Number(Math.min(0.24, 0.03 + honeCritBonus + balanceCritBonus + ridgePrecisionBonus).toFixed(4));

  const handleCritDmg = handle === 'leather' ? 0.06 : 0;
  const edgeCritDmg = Math.max(0, (24 - edgeAngleDeg) * 0.014);
  const honeCritDmg = (honeScore / 100) * 0.12;
  const craftCritMult = Number(Math.min(1.80, 1.50 + handleCritDmg + edgeCritDmg + honeCritDmg).toFixed(2));

  // Quenching & thickness drive Durability & Repair Cost (F10, F12)
  const quenchMult = quenchScore > 0 ? (0.85 + (quenchScore / 100) * 0.4) : 1.0;
  const thickDurBonus = Math.round((bellyThick - 12) * 3.5);
  const goldPenalty = metrics.isPureGold ? 0.45 : 1;
  const durability = Math.max(12, Math.round((metrics.toughness * 3.4 + thickDurBonus + (craft?.tough || 0) * 2) * quenchMult * goldPenalty));

  const compositeDiscount = metrics.compositeBonus ? (1 - metrics.compositeBonus.repairDiscount) : 1;
  const thinMaintPenalty = edgeAngleDeg <= 18 ? 1.25 : 1.0;
  const rawRepairCost = (4 + metrics.materialCost * 0.09) * thinMaintPenalty * compositeDiscount;
  const repairCost = Math.max(3, Math.round(rawRepairCost));

  // STRICT F09 INVARIANT: Weight NEVER shrinks losslessly via hammering!
  // Only explicit scrap trimming removes weight (and incurs toughness loss & tracks scrapTrimmed).
  const safeTrim = Math.max(0, Math.min(2, Number(trimmedScrap) || 0));
  const finalWeight = Math.round(Math.max(1, metrics.weight - safeTrim) * 100) / 100;
  const finalToughness = Math.max(5, Math.round((metrics.toughness - safeTrim * 2.5 + (craft?.tough || 0)) * 100) / 100);
  const sharpnessMod = Number((metrics.sharpness + (bellyThick <= 10.5 ? 2 : 0) + (balanceRatio <= 0.16 ? 1.5 : 0) + (craft?.sharp || 0)).toFixed(1));

  // ONE actionable next-hammer tip (F10, R12 & §09 — NEVER prompts locked steps!)
  let nextHammerTip = '当前轮廓与火候达标，可直接收锤压印。';
  if (w[2] < prof.targetW[2] - 1.8) {
    nextHammerTip = '剑尖已过薄，再敲会损失韧性——建议点「纠偏」补厚！';
  } else if (w[2] > prof.targetW[2] + 3) {
    nextHammerTip = '剑尖偏厚，轻点「剑尖」收薄尖端可提升贴合与刃角锐度。';
  } else if (w[1] > prof.targetW[1] + 3.5) {
    nextHammerTip = profileId === 'armorPiercer'
      ? '剑腹略厚，轻修剑腹保留中脊厚度即可。'
      : '剑腹偏宽，蓄力轻展剑腹可让重心更顺手。';
  } else if (len < prof.targetLen - 18) {
    nextHammerTip = '剑身偏短，按住蓄力重锤延展剑根或剑腹可拉长成形。';
  } else if (quenchUnlocked && quenchScore === 0 && formed) {
    nextHammerTip = '轮廓已成！完成淬火控温可大幅延长实战耐久。';
  } else if (honeUnlocked && honeScore === 0 && formed) {
    nextHammerTip = '刃形已稳！精磨开刃将直接决定暴击率与暴击倍率。';
  }

  const shapeGrade = !formed ? 0 : (fit >= 94 && (honeScore >= 75 || quenchScore >= 75) ? 3 : fit >= 90 ? 2 : fit >= 76 ? 1 : 0);
  const grade = Math.min(shapeGrade, craft?.cap ?? 4); // a crack left in the blade shows in its grade

  return {
    fit,
    formed,
    grade,
    finalWeight,
    finalSharpness: sharpnessMod,
    finalToughness,
    trimmedScrap: safeTrim,
    balanceRatio,
    balanceTag,
    bellyThick,
    thicknessTag,
    edgeAngleDeg,
    edgeTag,
    craftCritRate,
    craftCritMult,
    durability,
    repairCost,
    quenchScore,
    honeScore,
    keepRidge: !!keepRidge,
    guardFold,
    nextHammerTip,
  };
}

/**
 * Principled Hidden Sword Pattern Discovery (`F20`, `F21`) — NEVER checks only a hardcoded fixed array!
 * Unlocking "燕返" (Swallow Return) requires physical principles to hold simultaneously:
 *   1. Light & agile: weight <= 11.5
 *   2. High sharpness: sharpness >= 28
 *   3. Sufficient spine toughness: toughness >= 16 (excludes fragile pure mithril!)
 *   4. Multi-material composite: distinctMaterials >= 2
 *   5. Structural technique: keepRidge === true (受力处留脊) AND guardFold === 'inward' (护手向内折避缰绳) AND formed === true!
 * Valid solutions include:
 *   - Classic reference: `3 iron + 3 steel + 4 mithril` (w=11, sharp=30, tough=19)
 *   - Alloy principle solution: `3 iron + 3 featherSteel + 2 steel + 2 mithril` (w=12.5? no -> `3 iron + 4 featherSteel + 3 mithril` => w=3+6+1.5=10.5, sharp=6+14.68+9=29.68, tough=6+9.32+3=18.32!)
 *   - Mixed steel+featherSteel+mithril: `2 iron + 2 steel + 3 featherSteel + 3 mithril` => w=2+4+4.5+1.5=12 (too heavy), `4 iron + 2 featherSteel + 1 steel + 3 mithril` => w=4+3+2+1.5=10.5, sharp=8+7.34+4+9=28.34, tough=8+4.66+3+3=18.66!
 */
export function checkHiddenPatternDiscovery({ metrics, technique, keepRidge, guardFold }) {
  if (!metrics || !technique || !technique.formed) return null;
  const wOk = technique.finalWeight <= 11.5;
  const sharpOk = metrics.sharpness >= 28;
  const toughOk = metrics.toughness >= 16;
  const multiOk = metrics.distinctMaterials >= 2;
  const craftOk = Boolean(keepRidge) && guardFold === 'inward';

  if (wOk && sharpOk && toughOk && multiOk && craftOk) {
    return {
      patternId: 'swallow_return',
      name: '燕返',
      subtitle: '反向双翼内折护手 · 隐藏剑型',
      principlesMet: [
        `轻量上限达标（重 ${technique.finalWeight} ≤ 11.5）`,
        `高锋利达标（锋利 ${metrics.sharpness} ≥ 28）`,
        `留脊承重韧性达标（韧性 ${metrics.toughness} ≥ 16）`,
        '工艺结构：受力处留脊 + 靠缰一侧护手内折',
      ],
    };
  }
  return null;
}

/**
 * Pure alloy smelting conservation rule (F17):
 * Verifies exact input quantities, deducts once, produces exact outputQty, and preserves raw lineage!
 */
export function smeltAlloyPure(materialsStock, alloyId) {
  const spec = ALLOY_RESEARCH_TABLE.find((a) => a.id === alloyId);
  if (!spec || !spec.craftable || !spec.inputs) {
    return { ok: false, reason: 'not_craftable', missing: [] };
  }
  const missing = [];
  for (const [matId, need] of Object.entries(spec.inputs)) {
    const have = materialsStock[matId] || 0;
    if (have < need) {
      missing.push({ matId, name: MATERIALS_TABLE[matId]?.name || matId, need, have, lack: need - have });
    }
  }
  if (missing.length > 0) {
    return { ok: false, reason: 'insufficient_materials', missing };
  }
  const nextStock = { ...materialsStock };
  for (const [matId, need] of Object.entries(spec.inputs)) {
    nextStock[matId] = (nextStock[matId] || 0) - need;
  }
  nextStock[alloyId] = (nextStock[alloyId] || 0) + spec.outputQty;
  return {
    ok: true,
    alloyId,
    alloyName: spec.name,
    consumed: { ...spec.inputs },
    produced: spec.outputQty,
    lineage: Object.entries(spec.inputs).map(([k, v]) => `${MATERIALS_TABLE[k]?.name || k}×${v}`).join(' + '),
    nextStock,
  };
}
