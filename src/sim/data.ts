// 所有数值都集中在这里，调平衡只改这个文件。

export type Flavor = 'xiang' | 'liang' | 'la' | 'chou' | 'tian';
export type StallId = 'grill' | 'ice' | 'hotpot' | 'tofu' | 'tea';
export type MonsterId = 'lantern' | 'umbrella' | 'frog' | 'lion' | 'fox' | 'dumpling' | 'mini' | 'boss';

export const FLAVORS: Record<Flavor, { name: string; color: number }> = {
  xiang: { name: '香', color: 0xf2933a },
  liang: { name: '凉', color: 0x5cc8ee },
  la: { name: '辣', color: 0xee4b3f },
  chou: { name: '臭', color: 0x86b04a },
  tian: { name: '甜', color: 0xf48fb8 },
};

export interface StallDef {
  id: StallId;
  name: string;
  flavor: Flavor;
  role: string;
  desc: string;
  cost: number;
  packPrice: number; // 每 PACK 份食材的价格
  dmg: number;
  interval: number;
  range: number;
}

export const STALLS: Record<StallId, StallDef> = {
  grill: { id: 'grill', name: '烧烤摊', flavor: 'xiang', role: '单体', desc: '出餐快，专喂一只', cost: 60, packPrice: 6, dmg: 13, interval: 0.7, range: 165 },
  ice: { id: 'ice', name: '冰粉摊', flavor: 'liang', role: '减速', desc: '吃了会慢下来', cost: 50, packPrice: 5, dmg: 7, interval: 0.9, range: 165 },
  hotpot: { id: 'hotpot', name: '麻辣烫', flavor: 'la', role: '范围', desc: '喂一片，还有后劲', cost: 85, packPrice: 9, dmg: 9, interval: 1.4, range: 155 },
  tofu: { id: 'tofu', name: '臭豆腐', flavor: 'chou', role: '击退', desc: '把妖怪熏退几步', cost: 70, packPrice: 7, dmg: 14, interval: 1.3, range: 160 },
  tea: { id: 'tea', name: '奶茶铺', flavor: 'tian', role: '加速', desc: '左右邻摊出餐更快', cost: 70, packPrice: 5, dmg: 8, interval: 1.0, range: 160 },
};
export const STALL_ORDER: StallId[] = ['grill', 'ice', 'hotpot', 'tofu', 'tea'];

export const PACK = 10;
export const START_MONEY = 170;
export const START_REP = 10;
export const FREE_PORTIONS = 10; // 新摆一个摊送的食材
export const NIGHT_PRICE_MULT = 1.5; // 营业中临时补货更贵
export const KEEP_RATIO = 0.5; // 过夜后剩余食材保留比例
export const MAX_LEVEL = 3;
export const LEVEL_DMG = [1, 1.75, 2.9];
export const LEVEL_COST = [0, 1.0, 1.8]; // 升到 2 / 3 级的花费 = 基础价 × 系数
export const SELL_RATIO = 0.6;
export const LIKE_MULT = 1.6;
export const HATE_MULT = 0.4;
export const TEA_AURA = 0.25;

export interface MonsterDef {
  id: MonsterId;
  name: string;
  hunger: number;
  speed: number;
  tip: number;
  damage: number; // 没喂饱时扣的口碑
  like: Flavor | null;
  hate: Flavor | null;
  note: string;
  radius: number;
}

export const MONSTERS: Record<MonsterId, MonsterDef> = {
  lantern: { id: 'lantern', name: '灯笼怪', hunger: 60, speed: 82, tip: 9, damage: 1, like: 'la', hate: 'liang', note: '普普通通的老顾客', radius: 28 },
  umbrella: { id: 'umbrella', name: '纸伞妖', hunger: 48, speed: 132, tip: 10, damage: 1, like: 'tian', hate: 'chou', note: '走得飞快', radius: 26 },
  frog: { id: 'frog', name: '青蛙精', hunger: 30, speed: 98, tip: 5, damage: 1, like: 'liang', hate: 'la', note: '总是成群结队', radius: 22 },
  lion: { id: 'lion', name: '石狮子', hunger: 260, speed: 52, tip: 28, damage: 2, like: 'xiang', hate: 'tian', note: '饭量大，熏不退', radius: 34 },
  fox: { id: 'fox', name: '小狐仙', hunger: 110, speed: 100, tip: 30, damage: 1, like: 'chou', hate: 'xiang', note: '小费多，偏爱臭豆腐', radius: 27 },
  dumpling: { id: 'dumpling', name: '团子精', hunger: 115, speed: 68, tip: 10, damage: 2, like: 'liang', hate: 'chou', note: '喂饱会分成两个', radius: 32 },
  mini: { id: 'mini', name: '小团子', hunger: 36, speed: 104, tip: 5, damage: 1, like: 'tian', hate: 'chou', note: '团子精分出来的', radius: 19 },
  boss: { id: 'boss', name: '饕餮', hunger: 8500, speed: 30, tip: 300, damage: 99, like: 'xiang', hate: null, note: '想吃的一直在变，还会偷吃库存', radius: 58 },
};

export interface Group { type: MonsterId; count: number; start: number; gap: number }
export const NIGHTS: { hungerMult: number; bonus: number; groups: Group[] }[] = [
  { hungerMult: 1, bonus: 50, groups: [
    { type: 'lantern', count: 8, start: 0.5, gap: 2.6 },
  ] },
  { hungerMult: 1.35, bonus: 55, groups: [
    { type: 'lantern', count: 7, start: 0.5, gap: 2.8 },
    { type: 'frog', count: 10, start: 8, gap: 1.0 },
  ] },
  { hungerMult: 1.8, bonus: 60, groups: [
    { type: 'umbrella', count: 8, start: 0.5, gap: 2.2 },
    { type: 'lantern', count: 8, start: 4, gap: 2.2 },
    { type: 'lion', count: 1, start: 14, gap: 1 },
  ] },
  { hungerMult: 2.4, bonus: 65, groups: [
    { type: 'dumpling', count: 5, start: 0.5, gap: 4 },
    { type: 'frog', count: 14, start: 6, gap: 0.9 },
    { type: 'fox', count: 3, start: 12, gap: 4 },
  ] },
  { hungerMult: 3.4, bonus: 70, groups: [
    { type: 'lion', count: 4, start: 0.5, gap: 6 },
    { type: 'umbrella', count: 12, start: 5, gap: 1.6 },
    { type: 'fox', count: 4, start: 10, gap: 4 },
  ] },
  { hungerMult: 4.7, bonus: 80, groups: [
    { type: 'lantern', count: 12, start: 0.5, gap: 1.4 },
    { type: 'dumpling', count: 6, start: 4, gap: 3.4 },
    { type: 'fox', count: 5, start: 8, gap: 3.4 },
    { type: 'lion', count: 3, start: 12, gap: 5 },
  ] },
  { hungerMult: 5, bonus: 0, groups: [
    { type: 'boss', count: 1, start: 5, gap: 1 },
    { type: 'lantern', count: 10, start: 0.5, gap: 3 },
    { type: 'umbrella', count: 8, start: 12, gap: 3 },
    { type: 'dumpling', count: 5, start: 18, gap: 5 },
  ] },
];

export const BOSS_CRAVE_EVERY = 6;
export const BOSS_STEAL_EVERY = 8;
export const BOSS_LIKE = 2;
export const BOSS_OTHER = 0.75;

export const SHOUT = { cooldown: 24, duration: 5, mult: 2 };
export const FEAST = { cooldown: 18, radius: 105, dmg: 60, slow: 0.6, duration: 2.5 };

/** 相邻两摊触发的搭配 */
export const COMBOS: { a: StallId; b: StallId; name: string; desc: string }[] = [
  { a: 'grill', b: 'ice', name: '冰火两重天', desc: '两摊喂食量 +30%' },
  { a: 'hotpot', b: 'tea', name: '辣完来一杯', desc: '两摊 35% 几率不耗食材' },
  { a: 'hotpot', b: 'tofu', name: '重口味套餐', desc: '两摊范围 +20%' },
  { a: 'grill', b: 'tea', name: '宵夜标配', desc: '两摊喂饱的小费 +40%' },
];

export interface Mods {
  dmg: number; speed: number; range: number; keep: number; price: number; tip: number;
  stallDmg: Record<StallId, number>;
  slowBonus: number; dot: number; knock: number; aura: number; shout: number; feast: number;
}
export const baseMods = (): Mods => ({
  dmg: 1, speed: 1, range: 1, keep: KEEP_RATIO, price: 1, tip: 1,
  stallDmg: { grill: 1, ice: 1, hotpot: 1, tofu: 1, tea: 1 },
  slowBonus: 0, dot: 1, knock: 1, aura: 1, shout: 0, feast: 1,
});

export interface Perk {
  id: string; name: string; desc: string; max: number;
  needs?: StallId; // 只有摆了这种摊才会出现
  apply?: (m: Mods) => void;
  money?: number; rep?: number;
}
export const PERKS: Perk[] = [
  { id: 'sauce', name: '秘制酱料', desc: '所有摊位喂食量 +15%', max: 3, apply: m => { m.dmg += 0.15; } },
  { id: 'wok', name: '猛火快炒', desc: '所有摊位出餐速度 +12%', max: 3, apply: m => { m.speed += 0.12; } },
  { id: 'sign', name: '霓虹招牌', desc: '所有摊位范围 +12%', max: 2, apply: m => { m.range += 0.12; } },
  { id: 'fridge', name: '大冰柜', desc: '剩余食材过夜不再变质', max: 1, apply: m => { m.keep = 1; } },
  { id: 'bulk', name: '批发渠道', desc: '食材价格 -25%', max: 2, apply: m => { m.price *= 0.75; } },
  { id: 'tips', name: '招财猫', desc: '小费 +20%', max: 3, apply: m => { m.tip += 0.2; } },
  { id: 'rep', name: '老主顾', desc: '立刻恢复 3 点口碑', max: 3, rep: 3 },
  { id: 'cash', name: '天降红包', desc: '立刻获得 120 金币', max: 3, money: 120 },
  { id: 'charcoal', name: '果木炭', desc: '烧烤摊喂食量 +40%', max: 2, needs: 'grill', apply: m => { m.stallDmg.grill += 0.4; } },
  { id: 'crushed', name: '双倍碎冰', desc: '冰粉减速更强，喂食量 +25%', max: 2, needs: 'ice', apply: m => { m.slowBonus += 0.1; m.stallDmg.ice += 0.25; } },
  { id: 'hell', name: '地狱辣', desc: '麻辣烫后劲翻倍', max: 2, needs: 'hotpot', apply: m => { m.dot += 1; } },
  { id: 'brine', name: '陈年老卤', desc: '臭豆腐喂食量 +30%，熏得更远', max: 2, needs: 'tofu', apply: m => { m.stallDmg.tofu += 0.3; m.knock += 0.5; } },
  { id: 'boba', name: '加料奶茶', desc: '奶茶铺的加速效果 +60%', max: 2, needs: 'tea', apply: m => { m.aura += 0.6; } },
  { id: 'horn', name: '大喇叭', desc: '吆喝冷却 -6 秒，多持续 2 秒', max: 2, apply: m => { m.shout += 1; } },
  { id: 'pot', name: '超大锅', desc: '试吃大锅的喂食量和范围提升', max: 2, apply: m => { m.feast += 0.6; } },
];
