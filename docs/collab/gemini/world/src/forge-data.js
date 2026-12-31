// Forge Research Core Data Tables (F03, F04, F13, F17, F20, F23, F31).
// Pure data module aligned strictly to `docs/collab/FORGE_REFERENCE.md` §10–§11 (simulation / prototype values).
// Stage 1-3 materials (`iron`, `copper`, `steel`, `silver`, `gold`, `mithril`) are immediately playable;
// Stage 4-6 high-tier materials & unresolved alloys (e.g. `starChimeSteel`) are staged without fabricating final plot ratios.

export const MATERIALS_TABLE = {
  iron: {
    id: 'iron', name: '轻铁', weight: 1, sharpness: 2, toughness: 2, unitCost: 6, stage: 1, playable: true,
    steelEquiv: 0, color: '#8f9aa6', trait: '好修便宜，可做缓冲剑芯与终局钟舌',
    sourceHint: '王都补给 / 草甸侧路 / 萤火矿营露头',
  },
  copper: {
    id: 'copper', name: '铜', weight: 1.5, sharpness: 1, toughness: 3, unitCost: 10, stage: 2, playable: true,
    steelEquiv: 0, color: '#cf7c46', trait: '软、易整形，适合轴套、导能与可更换复合件',
    sourceHint: '风车溪村米拉（修水槽授铜套）',
  },
  steel: {
    id: 'steel', name: '精钢', weight: 2, sharpness: 4, toughness: 3, unitCost: 18, stage: 1, playable: true,
    steelEquiv: 1, steelTwelfths: 12, color: '#5b88a8', trait: '受力稳定，刃部与护卫单基准料',
    sourceHint: '风车溪村试料 / 东木桥矿营 / 河湾商驿商队',
  },
  silver: {
    id: 'silver', name: '银', weight: 1.5, sharpness: 2, toughness: 1, unitCost: 26, stage: 2, playable: true,
    steelEquiv: 0, color: '#d7e3ee', trait: '克制灵体，适合局部包覆',
    sourceHint: '河湾商驿罗兰（通车商驿特货）',
  },
  gold: {
    id: 'gold', name: '黄金', weight: 3, sharpness: 1, toughness: 1, unitCost: 45, stage: 2, playable: true,
    steelEquiv: 0, color: '#e6b83c', trait: '柔软而重，仪式、收藏与导祝福（实战脆弱）',
    sourceHint: '河湾商驿罗兰（商驿金锭）',
  },
  mithril: {
    id: 'mithril', name: '秘银', weight: 0.5, sharpness: 3, toughness: 1, unitCost: 38, stage: 3, playable: true,
    steelEquiv: 0, color: '#6fd8e6', trait: '极轻减重，单独承冲寿命偏低',
    sourceHint: '萤火矿营青石矿洞右巷深层富矿',
  },
  // High-tier materials staged in table only (NOT exposed in beginner UI, F01 & F13)
  obsidian: {
    id: 'obsidian', name: '黑曜钢', weight: 2.5, sharpness: 5, toughness: 2, unitCost: 54, stage: 4, playable: false,
    steelEquiv: 1, color: '#393342', trait: '破甲极强，需护刃防崩口',
    sourceHint: '高阶矿脉（预留表）',
  },
  crimsonCrystal: {
    id: 'crimsonCrystal', name: '赤晶钢', weight: 2, sharpness: 4, toughness: 2, unitCost: 56, stage: 4, playable: false,
    steelEquiv: 1, color: '#c44b3b', trait: '火焰亲和，耐热工艺（与星鸣原矿赤晶分开）',
    sourceHint: '灰烬前哨候选高阶料（预留表）',
  },
  frostIron: {
    id: 'frostIron', name: '寒霜铁', weight: 2, sharpness: 3, toughness: 4, unitCost: 58, stage: 4, playable: false,
    steelEquiv: 0, color: '#79b8e6', trait: '抗热、寒冰亲和',
    sourceHint: '雪山支路候选高阶料（预留表）',
  },
  starSilver: {
    id: 'starSilver', name: '星银', weight: 1, sharpness: 4, toughness: 3, unitCost: 85, stage: 5, playable: false,
    steelEquiv: 0, color: '#b4c6ff', trait: '传导魔力与声振，贵重难补料',
    sourceHint: '烬火裂谷候选高阶料（预留表）',
  },
  meteorIron: {
    id: 'meteorIron', name: '陨铁', weight: 3, sharpness: 6, toughness: 5, unitCost: 92, stage: 5, playable: false,
    steelEquiv: 1, color: '#564d5c', trait: '重型武器与承重结构',
    sourceHint: '烬火裂谷候选高阶料（预留表）',
  },
  dragonHeart: {
    id: 'dragonHeart', name: '龙心钢', weight: 2, sharpness: 6, toughness: 5, unitCost: 130, stage: 6, playable: false,
    steelEquiv: 1, color: '#b33228', trait: '后期传世材料，需普通材料衬套与维修',
    sourceHint: '古代遗迹/龙巢候选（预留表）',
  },
  // 3 Reproducible Craftable Alloys (F17 & R03: exact rational steelTwelfths conservation & raw lineage!)
  redCopperSteel: {
    id: 'redCopperSteel', name: '赤铜钢', weight: 1.875, sharpness: 3.25, toughness: 3, unitCost: 16, stage: 2, playable: true, isAlloy: true,
    steelEquiv: 0.75, steelTwelfths: 9, color: '#b66a4b', trait: '导能部件、机关复合（3精钢+1铜=4份）',
    sourceHint: '铁砧合金炼制：3 精钢 + 1 铜 → 4 份赤铜钢',
  },
  featherSteel: {
    id: 'featherSteel', name: '羽钢', weight: 1.5, sharpness: 3.67, toughness: 2.33, unitCost: 24.67, stage: 3, playable: true, isAlloy: true,
    steelEquiv: 2 / 3, steelTwelfths: 8, color: '#6cb8d4', trait: '轻量工艺与剑身减重（2精钢+1秘银=3份）',
    sourceHint: '铁砧合金炼制：2 精钢 + 1 秘银 → 3 份羽钢',
  },
  goldGleamSteel: {
    id: 'goldGleamSteel', name: '金辉钢', weight: 2.25, sharpness: 3.25, toughness: 2.5, unitCost: 24.75, stage: 3, playable: true, isAlloy: true,
    steelEquiv: 0.75, steelTwelfths: 9, color: '#d4ab46', trait: '祝福载体、仪式短剑（3精钢+1黄金=4份）',
    sourceHint: '铁砧合金炼制：3 精钢 + 1 黄金 → 4 份金辉钢',
  },
};

export const BASE_12_MATERIAL_IDS = [
  'iron', 'copper', 'steel', 'silver', 'gold', 'mithril',
  'obsidian', 'crimsonCrystal', 'frostIron', 'starSilver', 'meteorIron', 'dragonHeart',
];

export const PLAYABLE_MATERIAL_IDS = [
  'iron', 'steel', 'copper', 'silver', 'gold', 'mithril',
  'redCopperSteel', 'featherSteel', 'goldGleamSteel',
];

// 11 Ten-Slot Base Sample Recipes from `FORGE_REFERENCE.md` §10
export const TEN_SLOT_SAMPLES = [
  { id: 'basic_iron_sword', name: '普通铁剑', counts: { iron: 10 }, weight: 10, sharpness: 20, toughness: 20, who: '出门自用、学徒练习', stage: 1 },
  { id: 'standard_steel_sword', name: '标准钢剑', counts: { iron: 8, steel: 2 }, weight: 12, sharpness: 24, toughness: 22, who: '莉雅首单（白羽推荐方）', stage: 1 },
  { id: 'reinforced_steel_sword', name: '强化钢剑', counts: { iron: 6, steel: 4 }, weight: 14, sharpness: 28, toughness: 24, who: '城卫单手/破甲过渡', stage: 2 },
  { id: 'heavy_steel_sword', name: '重型钢剑', counts: { iron: 4, steel: 6 }, weight: 16, sharpness: 32, toughness: 26, who: '布兰破壳重剑', stage: 2 },
  { id: 'copper_etched_sword', name: '铜纹剑', counts: { iron: 8, copper: 2 }, weight: 11, sharpness: 18, toughness: 22, who: '机关练习与导能试样', stage: 2 },
  { id: 'copper_steel_sword', name: '铜钢剑', counts: { iron: 6, copper: 2, steel: 2 }, weight: 13, sharpness: 22, toughness: 24, who: '复合护手、工艺试验', stage: 2 },
  { id: 'mithril_light_sword', name: '秘银轻剑', counts: { iron: 6, steel: 2, mithril: 2 }, weight: 11, sharpness: 26, toughness: 20, who: '提升轻快感，接受较低寿命', stage: 3 },
  { id: 'swallow_return_blank', name: '燕返试坯', counts: { iron: 3, steel: 3, mithril: 4 }, weight: 11, sharpness: 30, toughness: 19, who: '同重+4锋利，寿命与成本有代价', stage: 3, hiddenHintOnly: true },
  { id: 'pure_mithril_sword', name: '纯秘银剑', counts: { mithril: 10 }, weight: 5, sharpness: 30, toughness: 10, who: '极轻，碰撞与维护是弱点', stage: 3 },
  { id: 'pure_gold_sword', name: '纯金剑', counts: { gold: 10 }, weight: 30, sharpness: 10, toughness: 10, who: '贵族收藏、神殿仪式（实战脆弱）', stage: 3 },
  { id: 'pure_steel_sword', name: '纯钢剑', counts: { steel: 10 }, weight: 20, sharpness: 40, toughness: 30, who: '力量型角色、专门重武器', stage: 3 },
];

// 8 Alloy Research Entries from `FORGE_REFERENCE.md` §10 (3 craftable now + 5 staged; starChimeSteel leaves ratio open!)
export const ALLOY_RESEARCH_TABLE = [
  { id: 'redCopperSteel', name: '赤铜钢', craftable: true, inputs: { steel: 3, copper: 1 }, outputQty: 4, ratioText: '3 精钢 + 1 铜 → 4 份', purpose: '导能部件、机关复合', note: '原料一次扣清，保留 75% 精钢当量履历' },
  { id: 'silverSteel', name: '白银钢', craftable: false, inputs: { steel: 3, silver: 1 }, outputQty: 4, ratioText: '3 精钢 + 1 银（研究项）', purpose: '对灵体的克制', note: '待灵体遭遇版本实装' },
  { id: 'featherSteel', name: '羽钢', craftable: true, inputs: { steel: 2, mithril: 1 }, outputQty: 3, ratioText: '2 精钢 + 1 秘银 → 3 份', purpose: '轻量工艺与剑身减重', note: '原料一次扣清，适合轻快高锋利剑坯' },
  { id: 'goldGleamSteel', name: '金辉钢', craftable: true, inputs: { steel: 3, gold: 1 }, outputQty: 4, ratioText: '3 精钢 + 1 黄金 → 4 份', purpose: '祝福载体、仪式短剑', note: '原料一次扣清，兼顾仪式感与实用钢芯' },
  { id: 'blackEdgeSteel', name: '黑锋钢', craftable: false, inputs: { obsidian: 2, steel: 1 }, outputQty: 3, ratioText: '2 黑曜钢 + 1 精钢（研究项）', purpose: '破甲刃，防崩口', note: '高阶矿脉未开放前仅列研究页' },
  { id: 'frostPatternSteel', name: '霜纹钢', craftable: false, inputs: { frostIron: 2, mithril: 1 }, outputQty: 3, ratioText: '2 寒霜铁 + 1 秘银（研究项）', purpose: '寒冰亲和', note: '高阶雪山支路预留' },
  { id: 'starMeteorAlloy', name: '星陨合金', craftable: false, inputs: { meteorIron: 2, starSilver: 1 }, outputQty: 3, ratioText: '2 陨铁 + 1 星银（研究项）', purpose: '重武器操控与传声试验', note: '烬火裂谷候选预留' },
  { id: 'starChimeSteel', name: '星鸣钢', craftable: false, inputs: null, outputQty: null, ratioText: '陨铁、星银、赤晶（比例留给剧情研究）', purpose: '警钟共振与终局传声', note: '未定唯一配方，不在原型擅自写死比例' },
];

// Character comfort limits & weapon class weight bands (FORGE_REFERENCE.md §11)
export const CHARACTER_COMFORT = {
  lea: { id: 'lea', name: '莉雅', weaponClass: '游侠单手剑', comfortMin: 8, comfortMax: 12, baseAtk: 100, baseSpd: 1.25, role: '单手拔剑护运' },
  bran: { id: 'bran', name: '布兰', weaponClass: '双手重剑', comfortMin: 14, comfortMax: 18, baseAtk: 118, baseSpd: 0.95, role: '重装破壳护车' },
  smith: { id: 'smith', name: '掌柜', weaponClass: '全能手艺剑', comfortMin: 10, comfortMax: 16, baseAtk: 108, baseSpd: 1.12, role: '亲自试刀带队' },
  lin: { id: 'lin', name: '琳', weaponClass: '轻快短剑', comfortMin: 6, comfortMax: 10, baseAtk: 96, baseSpd: 1.38, role: '斥候绕道（草案上限 10）' },
  eileen: { id: 'eileen', name: '艾琳', weaponClass: '骑士配盾剑', comfortMin: 11, comfortMax: 15, baseAtk: 110, baseSpd: 1.08, role: '城防配盾护卫' },
};

// Craftable Order Slips Catalog (F02, F04, F17, F27, R03, R04)
// Every order explicitly separates buyerId, buyerName, buyerOrg, wielderId, wielderName!
export const ORDER_SLIPS = {
  whiteFeather: {
    slipKey: 'whiteFeather',
    orderId: 'order-white-feather-01',
    title: '白羽游侠单 · 西桥护运',
    squad: '白羽游侠队',
    buyerOrg: '白羽游侠队',
    buyerId: 'lea',
    buyerName: '莉雅',
    customer: '莉雅',
    wielderId: 'lea',
    wielderName: '莉雅',
    purpose: '西桥护运 · 单手拔剑',
    kind: 'sword',
    grip: 'one',
    maxWeight: 12,
    minWeight: 0,
    minSteel: 2,
    acceptAlloySteelEquiv: true, // Clearly states alloy steel-equivalent counts toward steel >= 2!
    preferredHandle: 'leather',
    baseGold: 126,
    tipGold: 12,
    signature: '莉雅',
    recommendedRecipeId: 'standard_steel_sword',
    note: '左手拉缰、右手单手抽剑；重量 ≤ 12、精钢 ≥ 2（认可精钢当量≥2），偏好皮缠柄 +12 金。',
  },
  heavyBreaker: {
    slipKey: 'heavyBreaker',
    orderId: 'order-heavy-breaker-01',
    title: '破壳重剑单 · 护车冲量',
    squad: '晨曦驮队',
    buyerOrg: '晨曦驮队',
    buyerId: 'bran',
    buyerName: '布兰',
    customer: '布兰',
    wielderId: 'bran',
    wielderName: '布兰',
    purpose: '破石甲冲量 · 双手重剑',
    kind: 'sword',
    grip: 'two',
    maxWeight: 18,
    minWeight: 14, // Hard minimum weight for momentum (F04!)
    minSteel: 4,
    acceptAlloySteelEquiv: false, // Pure steel required!
    preferredHandle: 'leather',
    baseGold: 168,
    tipGold: 16,
    signature: '布兰',
    recommendedRecipeId: 'heavy_steel_sword',
    note: '双手重剑，重量 14–18，纯精钢 ≥ 4。太轻砸不开石甲壳。',
  },
  goldCollector: {
    slipKey: 'goldCollector',
    orderId: 'order-gold-collector-01',
    title: '神殿仪剑单 · 纯金收藏',
    squad: '晨曦仪典司',
    buyerOrg: '晨曦仪典司',
    buyerId: 'savin',
    buyerName: '典仪官·塞文',
    customer: '典仪官·塞文',
    wielderId: 'savin',
    wielderName: '晨曦仪典司（仪典陈列）',
    purpose: '典礼陈列与祝福导引',
    kind: 'sword',
    maxWeight: 32,
    minWeight: 24,
    minSteel: 0,
    requirePureMaterial: 'gold', // Pure 10-gold collector order (F17!)
    preferredHandle: 'leather',
    baseGold: 540,
    tipGold: 40,
    signature: '塞文',
    recommendedRecipeId: 'pure_gold_sword',
    note: '仅收十格纯黄金打造的典礼仪剑；实战极重且脆弱，但收藏与祝福仪典高价收储。',
  },
  smallGuildBatch: {
    slipKey: 'smallGuildBatch',
    orderId: 'order-small-guild-01',
    title: '小公会巡防单 · 耐用铁钢剑',
    squad: '铁炉互助会',
    buyerOrg: '铁炉互助会',
    buyerId: 'hark',
    buyerName: '巡防队长·哈克',
    customer: '巡防队长·哈克',
    wielderId: 'eileen',
    wielderName: '艾琳（城防巡防）',
    purpose: '城墙日常巡防',
    kind: 'sword',
    grip: 'one',
    maxWeight: 15,
    minWeight: 9,
    minSteel: 1,
    acceptAlloySteelEquiv: true,
    preferredHandle: 'wood',
    baseGold: 98,
    tipGold: 10,
    signature: '哈克',
    recommendedRecipeId: 'standard_steel_sword',
    note: '小公会首批试水单：签收后先开通互助会「订金预付续单」，实际履约订金单后再引荐大公会合作。',
  },
  // R18 Stage 1 -> Stage 2 playable deposit-backed order (unlocked ONLY after order-small-guild-01!)
  smallGuildDeposit: {
    slipKey: 'smallGuildDeposit',
    orderId: 'order-small-guild-deposit-01',
    title: '互助会订金续单 · 精钢护卫剑',
    squad: '铁炉互助会',
    buyerOrg: '铁炉互助会',
    buyerId: 'hark',
    buyerName: '巡防队长·哈克',
    customer: '巡防队长·哈克',
    wielderId: 'eileen',
    wielderName: '艾琳（城防巡防）',
    purpose: '订金预付 · 城防钢剑补装',
    kind: 'sword',
    grip: 'one',
    maxWeight: 15,
    minWeight: 10,
    minSteel: 2,
    acceptAlloySteelEquiv: true,
    preferredHandle: 'leather',
    baseGold: 130,
    tipGold: 14,
    depositGold: 35,
    signature: '哈克',
    recommendedRecipeId: 'standard_steel_sword',
    note: '可先预收 35 金订金（独立流水，交剑时自动抵扣余款；若取消须退还 35 金订金）。履约后获推举大公会合作。',
  },
  // R18 Stage 2 -> Stage 3 real acceptable & refusable Big Guild Cooperation Commission!
  bigGuildCoop: {
    slipKey: 'bigGuildCoop',
    orderId: 'order-big-guild-coop-01',
    title: '大公会合作试单 · 护路钢刃',
    squad: '晨曦大公会商路处',
    buyerOrg: '晨曦大公会商路处',
    buyerId: 'aldric',
    buyerName: '司事·奥德里克',
    customer: '司事·奥德里克',
    wielderId: 'aldric',
    wielderName: '商路护卫队',
    purpose: '北境商路护卫试采（可接可推辞）',
    kind: 'sword',
    grip: 'one',
    maxWeight: 15,
    minWeight: 11,
    minSteel: 3,
    acceptAlloySteelEquiv: true,
    preferredHandle: 'leather',
    baseGold: 186,
    tipGold: 22,
    signature: '奥德里克',
    recommendedRecipeId: 'reinforced_steel_sword',
    note: '经铁炉互助会履约订金单后开启的大公会试采合作；可随时接单或推辞，与掌柜个人公会评级分开记录。',
  },
};

// Bran's opening commission. The caravan brings the metal and pays for the work
// only, so it stays out of ORDER_SLIPS and can never be picked at the counter.
export const BRAN_FIRST_ORDER = {
  slipKey: 'branFirst',
  orderId: 'order-bran-first-01',
  title: '晨曦驮队 · 护车重剑',
  squad: '晨曦驮队',
  buyerOrg: '晨曦驮队',
  buyerId: 'bran',
  buyerName: '布兰',
  customer: '布兰',
  wielderId: 'bran',
  wielderName: '布兰',
  purpose: '押麦车，劈石甲',
  kind: 'sword',
  grip: 'two',
  profileId: 'armorPiercer',
  maxWeight: 18,
  minWeight: 14,
  minSteel: 4,
  acceptAlloySteelEquiv: false,
  preferredHandle: 'leather',
  baseGold: 15,
  tipGold: 0,
  suppliedCounts: { iron: 4, steel: 6 },
  signature: '布兰',
  recommendedRecipeId: 'heavy_steel_sword',
};

export const GRIP_LABELS = { one: '单手剑', two: '双手重剑' };
// The slip, the forge and the counter all describe the grip with these words.
export function gripText(order) {
  return GRIP_LABELS[order?.grip] || '剑，握法不限';
}

export function getOrderSpecById(orderIdOrKey) {
  if (!orderIdOrKey) return ORDER_SLIPS.whiteFeather;
  if (orderIdOrKey === BRAN_FIRST_ORDER.slipKey || orderIdOrKey === BRAN_FIRST_ORDER.orderId) return BRAN_FIRST_ORDER;
  if (ORDER_SLIPS[orderIdOrKey]) return ORDER_SLIPS[orderIdOrKey];
  const found = Object.values(ORDER_SLIPS).find((o) => o.orderId === orderIdOrKey);
  return found || ORDER_SLIPS.whiteFeather;
}

// Preset Weapon Naming Lexicon (F23 — completely independent of the 24+24 smith names!)
export const WEAPON_NAME_PREFIXES = ['白羽', '夜航', '归燕', '晨炉', '赤羽', '青岚', '寒芒', '星桥'];
export const WEAPON_NAME_SUFFIXES = ['短锋', '长风', '守誓', '破甲', '轻刃', '燕返', '巡风', '回钟'];

export function expandRecipeToSlots(counts) {
  const slots = [];
  for (const [matId, n] of Object.entries(counts || {})) {
    for (let i = 0; i < n && slots.length < 10; i++) slots.push(matId);
  }
  while (slots.length < 10) slots.push('iron');
  return slots;
}

// A commission is priced by the shop's signed contract, never by a number
// supplied by the UI. Completing the receipt advances the rotation.
const regulars = [
  ['smallGuildDeposit','街灯 · 夜巡换班','灯下巡防队','哈克','hark','右手单手，重 10–15，钢当量至少 2。'],
  ['heavyBreaker','北境 · 开路重剑','灰烬前哨','凯恩','kane','双手，重 14–18，纯精钢至少 4 份。'],
  ['bigGuildCoop','商驿 · 护车人','河湾商驿','罗兰','roland','单手，重 11–15，钢当量至少 3。'],
];
export function supplyLeader(s) {
  return !!(s.road?.newcomer && s.road?.bell && s.neighbors?.guild==='lamp' &&
    s.neighbors.finn && s.social.smallGuild.bigGuildCoopDone);
}
export function regularOrder(s) {
  if(!s.road?.bell || s.nextBlade!=='roam')return null;
  const n=s.road.repeats || 0;
  const [base,title,org,name,buyerId,spec]=regulars[n%regulars.length];
  const model=ORDER_SLIPS[base];
  const bonus=supplyLeader(s) ? 12 : 0;
  return {...model,slipKey:'regular',orderId:'order-route-'+(n+1),title, spec,
    customer:name,buyerName:name,buyerOrg:org,buyerId,signature:name,squad:org,wielderId:buyerId,wielderName:name,
    note:spec,purpose:title,baseGold:model.baseGold+bonus,bonus};
}
