// 全部数值都在这个文件，和 docs/玩法设计.md 保持一致。调平衡只改这里。

export type Elem = 'ice' | 'fire';
export type Route = 'metal' | 'gem' | 'beast';
export type Kind = 'sword' | 'chest' | 'helmet';
export type Step = 'heat' | 'hammer' | 'quench' | 'grind' | 'carve' | 'light' | 'fit' | 'bind' | 'assemble';

export const ELEMS: Record<Elem, { name: string; color: string }> = {
  ice: { name: '冰', color: '#7fd8ff' },
  fire: { name: '火', color: '#ff7a3c' },
};

// ---------- 材料 ----------
export interface Material {
  id: string; name: string; route: Route | 'wonder'; star: number; color: string; desc: string;
  open: boolean; // 本 demo 是否开放
  power: number; // 金属按每格算；宝石、兽材按每件装备整份算
  weight: number;
  need: number; // 宝石、兽材做一件要几份；金属看装备种类
  price: number; // 集市买价，0 表示买不到
  heat?: [number, number]; heatRate?: number; beat?: number; quench?: number; charge?: boolean;
  elem?: Elem; crit?: number;
}
const m = (x: Partial<Material> & Pick<Material, 'id' | 'name' | 'route' | 'star' | 'color' | 'desc'>): Material =>
  ({ open: true, power: 0, weight: 0, need: 1, price: 0, ...x });
const later = (id: string, name: string, route: Material['route'], star: number, color: string, desc: string) =>
  m({ id, name, route, star, color, desc, open: false });

export const MATERIALS: Material[] = [
  m({ id: 'iron', name: '轻铁', route: 'metal', star: 1, color: '#b9c0c8', desc: '轻，最好上手', power: 40, weight: 1, price: 6, heat: [60, 85], heatRate: 34, beat: 1.1, quench: 2.5 }),
  m({ id: 'steel', name: '精钢', route: 'metal', star: 1, color: '#7f93ad', desc: '猛，但是沉', power: 100, weight: 2, price: 22, heat: [70, 85], heatRate: 34, beat: 1.3, quench: 3 }),
  m({ id: 'mithril', name: '秘银', route: 'metal', star: 2, color: '#bfeaf2', desc: '又轻又利，小火快打', power: 70, weight: 1, heat: [63, 75], heatRate: 26, beat: 0.8, quench: 2 }),
  m({ id: 'obsidian', name: '黑曜钢', route: 'metal', star: 2, color: '#5b4a78', desc: '极猛极沉，大火重锤', power: 150, weight: 2, heat: [79, 92], heatRate: 40, beat: 1.8, quench: 4, charge: true }),
  m({ id: 'icecrystal', name: '冰水晶', route: 'gem', star: 2, color: '#8fdcff', desc: '不用烧，敲形打磨就成剑', power: 480, weight: 10, elem: 'ice' }),
  m({ id: 'firecrystal', name: '火水晶', route: 'gem', star: 2, color: '#ff9a62', desc: '不用烧，敲形打磨就成剑', power: 480, weight: 10, elem: 'fire' }),
  m({ id: 'bone', name: '兽骨', route: 'beast', star: 2, color: '#eadfc4', desc: '6 块拼一件，极轻，暴击率 +10%', power: 500, weight: 7, need: 6, crit: 0.1 }),
  later('gold', '赤金', 'metal', 3, '#ffcf4a', '三阶珍贵重金属，火力与锋锐兼备'),
  later('ruby', '红宝石', 'gem', 3, '#ff4d6d', '三阶火系宝钻，自带烈焰克制'),
  later('scale', '龙鳞', 'beast', 3, '#58b368', '6 片拼一件，坚韧异常，暴击 +12%'),
  later('starsilver', '星银', 'metal', 4, '#cfd8ff', '四阶极轻神铁，快剑首选'),
  later('moonstone', '月光石', 'gem', 4, '#e6e0ff', '四阶寒月晶石，自带寒冰克制'),
  later('phoenix', '凤羽', 'beast', 4, '#ff8f4a', '6 羽编织，轻若无物，暴击 +15%'),
  later('meteor', '陨铁', 'metal', 4, '#8a7bd8', '四阶天外重铁，大火重锤威力惊人'),
  later('dragonheart', '龙心钢', 'metal', 5, '#ff473b', '五阶传说神材，王牌铁匠的巅峰试炼'),
].map((item): Material => {
  const extra: Record<string, Partial<Material>> = {
    mithril: { price: 48 },
    obsidian: { price: 65 },
    bone: { price: 32 },
    icecrystal: { price: 190 },
    firecrystal: { price: 190 },
    gold: { open: true, power: 230, weight: 2, price: 135, heat: [74, 87], heatRate: 36, beat: 1.15, quench: 3.2 },
    ruby: { open: true, power: 880, weight: 10, price: 360, elem: 'fire' },
    scale: { open: true, power: 920, weight: 9, need: 6, price: 85, crit: 0.12 },
    starsilver: { open: true, power: 165, weight: 1, price: 210, heat: [66, 78], heatRate: 30, beat: 0.85, quench: 2.4 },
    moonstone: { open: true, power: 1280, weight: 9, price: 540, elem: 'ice', crit: 0.08 },
    phoenix: { open: true, power: 1320, weight: 7, need: 6, price: 140, crit: 0.15 },
    meteor: { open: true, power: 260, weight: 2, price: 280, heat: [80, 92], heatRate: 42, beat: 1.7, quench: 3.8, charge: true },
    dragonheart: { open: true, power: 340, weight: 2, price: 520, heat: [81, 92], heatRate: 44, beat: 1.6, quench: 3.8, charge: true },
  };
  return extra[item.id] ? { ...item, ...extra[item.id] } : item;
});
export const MAT: Record<string, Material> = Object.fromEntries(MATERIALS.map(x => [x.id, x]));

/** 成色：同一种材料再分五档 */
export const QUALITY = [
  { name: '粗糙', mult: 0.9, color: '#a59a8c' },
  { name: '普通', mult: 1, color: '#7fbf6a' },
  { name: '上等', mult: 1.06, color: '#5aa9f0' },
  { name: '极品', mult: 1.12, color: '#b57bf0' },
  { name: '无瑕', mult: 1.2, color: '#ffc13d' },
];

// ---------- 装备 ----------
export const KINDS: Record<Kind, { name: string; cells: number; defense: boolean; desc: string }> = {
  sword: { name: '剑', cells: 10, defense: false, desc: '太重出手慢' },
  chest: { name: '胸甲', cells: 10, defense: true, desc: '太重走路慢' },
  helmet: { name: '头盔', cells: 5, defense: true, desc: '挡视线，暴击率 -5%' },
};
export const HELMET_CRIT_LOSS = 0.05;

export const ROUTES: Record<Route, { name: string; steps: Step[] }> = {
  metal: { name: '金属', steps: ['heat', 'hammer', 'quench', 'grind', 'assemble'] },
  gem: { name: '宝石', steps: ['carve', 'grind', 'light', 'assemble'] },
  beast: { name: '兽材', steps: ['fit', 'bind', 'grind', 'assemble'] },
};
export const STEPS: Record<Step, { name: string; tip: string }> = {
  heat: { name: '烧火', tip: '按住升温，松手降温' },
  hammer: { name: '锻打', tip: '光圈重合时敲' },
  quench: { name: '淬火', tip: '按住别松，快裂时松手' },
  grind: { name: '开刃', tip: '拿磨刀石来回磨' },
  carve: { name: '敲形', tip: '敲发光的纹路' },
  light: { name: '点亮', tip: '按住，把光对准晶核' },
  fit: { name: '拼接', tip: '把骨头拖到形状相同的位置' },
  bind: { name: '绑紧', tip: '手指转圈缠绳子' },
  assemble: { name: '组装', tip: '装上，转圈拧紧，砸' },
};

export const GRADES = [
  { name: '凡品', min: 0, mult: 1, color: '#a9a196' },
  { name: '良品', min: 60, mult: 1.2, color: '#6fcf6a' },
  { name: '精品', min: 75, mult: 1.5, color: '#4fa8ff' },
  { name: '神器', min: 90, mult: 2, color: '#ffc93c' },
  { name: '传说', min: 97, mult: 2.5, color: '#ff4b3e' },
];
/** 概率锻造参数：手艺、成色、工序与保底共同决定炸炉率与各档出货概率 */
export const FORGE_ODDS = {
  centers: [48, 66, 81, 94, 106],
  sigma: 8.5,
  stepOffset: { 3: -28, 4: -12, 5: 0 } as Record<number, number>,
  qualityStep: 3.5,
  failZeroAt: 90,
  failMidAt: 75,
  failMidRate: 0.1,
  failSlopeLow: 0.011,
  failMax: 0.5,
  crackFail: 0.15,
  qualityFail: [0.04, 0, -0.02, -0.04, -0.06],
  failStreakMult: 0.4,
  failStreakSafe: 2,
  pityFail: 10,
  pityCommon: 5,
  pityMax: 25,
  scrapGain: 3,
  rareQuality: 2.5,
};
export const JUDGES = [
  { name: '完美', min: 95, color: '#ffc93c' },
  { name: '优秀', min: 85, color: '#4fa8ff' },
  { name: '合格', min: 70, color: '#6fcf6a' },
  { name: '勉强', min: 50, color: '#f3ead6' },
  { name: '失手', min: 0, color: '#a9a196' },
];

/** 组装：装上就有 45 分，拧紧 +25，最后一锤 +25，最高 95 */
export const ASSEMBLE = { base: 45, twist: 25, slam: 25 };
export const TIGHT = [
  { name: '严丝合缝', min: 90, power: 1.05, dur: 1.1 },
  { name: '结实', min: 75, power: 1.02, dur: 1.05 },
  { name: '有点松', min: 0, power: 1, dur: 1 },
];

export const BASE_DUR = 200;
export const NO_TOUGH = 0.6; // 还没解锁淬火时的耐久发挥
export const BASE_CRIT = 0.05, CRIT_GAIN = 0.35, BASE_CRIT_DMG = 2;
export const BLOCK: Record<'chest' | 'helmet', [number, number]> = { chest: [0.05, 0.25], helmet: [0.02, 0.1] };
export const INLAY_MULT = 1.5, CRYSTAL_MULT = 2;
export const OVER_PENALTY = 0.12, OVER_MAX = 0.7;

/** 字母评级的下限：D C B A S SS SSS */
export const LETTERS = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
export const RANKS = {
  power: [0, 300, 600, 1000, 1500, 2200, 3000],
  dur: [0, 100, 180, 260, 340, 420],
  crit: [0, 0.1, 0.18, 0.26, 0.34, 0.39],
  critDmg: [0, 1.7, 1.9, 2.1, 2.3, 2.45],
  speed: [0, 0.6, 0.9, 1.2, 1.5, 1.8],
  block: [0, 0.08, 0.14, 0.2, 0.26, 0.29],
};

export const HANDLES = [
  { id: 'wood', name: '木柄', desc: '朴素，免费', price: 0, stage: 0, color: '#9a6b3f' },
  { id: 'leather', name: '皮缠柄', desc: '攻速 +10%', price: 80, stage: 2, color: '#6b3f2a' },
  { id: 'copper', name: '铜头柄', desc: '暴击伤害 +20%', price: 120, stage: 4, color: '#c77b3a' },
  { id: 'bone', name: '兽骨柄', desc: '耐久 +20%', price: 150, stage: 5, color: '#eadfc4' },
];

export const ADDITIVES = [
  { id: 'fang', name: '狼牙', desc: '暴击率 +5%', color: '#f4efe0' },
  { id: 'slimegel', name: '史莱姆胶', desc: '耐久 +15%，剑变得 Q 弹', color: '#7be07b' },
  { id: 'firefly', name: '萤火虫', desc: '暴击伤害 +10%，装备会发光', color: '#e8ff7a' },
  { id: 'shell', name: '石甲碎片', desc: '攻击（防御）+5%，长出石纹', color: '#a08f7a' },
  { id: 'chili', name: '辣椒', desc: '挥剑喷小火苗，用的人会打喷嚏', color: '#ff4b2e' },
];
export const INLAYS = [
  { id: 'icegem', elem: 'ice' as Elem, name: '冰晶石', desc: '克制时伤害 ×1.5' },
  { id: 'firegem', elem: 'fire' as Elem, name: '火晶石', desc: '克制时伤害 ×1.5' },
];

// ---------- 机器 ----------
export const MACHINES: { step: Step; name: string; price: [number, number] }[] = [
  { step: 'heat', name: '鼓风机', price: [120, 500] },
  { step: 'hammer', name: '自动锤', price: [180, 700] },
  { step: 'quench', name: '淬火槽', price: [150, 600] },
  { step: 'grind', name: '磨刀轮', price: [150, 600] },
];
export const MACHINE_SCORE = [0, 75, 85];
export const MACHINE_NEED = 3; // 某一步拿到几次“优秀”才能买
export const LINE = { price: 300, seconds: 15, assemble: 55, cap: 40, gold: [6, 10, 18, 30, 40] }; // gold 按评级
export const ADD_SLOT_PRICE = 100;

// ---------- 小队 ----------
export interface HeroDef {
  id: string; name: string; look: string; hp: number; power: number; armor: number; atkSpeed: number; move: number; stage: number;
}
export const HEROES: HeroDef[] = [
  { id: 'dashi', name: '大石', look: '膀大腰圆，重剑破甲先锋', hp: 1500, power: 18, armor: 30, atkSpeed: 1, move: 80, stage: 0 },
  { id: 'xiaoyan', name: '小燕', look: '疾风剑士，轻剑高频连斩', hp: 1000, power: 12, armor: 18, atkSpeed: 1.6, move: 115, stage: 1 },
  { id: 'ailin', name: '艾琳', look: '王都圣盾骑士，攻守兼备', hp: 2100, power: 16, armor: 34, atkSpeed: 1.2, move: 92, stage: 99 },
];
export const LEVEL = { hp: 0.05, power: 0.02, exp: 100, max: 10 };
export const UNARMED = 40;

// ---------- 怪物与关卡 ----------
export interface MonsterDef {
  id: string; name: string; hp: number; atk: number; interval: number; speed: number; range: number;
  shell: number; // 硬壳：每次受击固定减免
  weak?: Elem; size: number; boss?: boolean;
}
export const MONSTERS: Record<string, MonsterDef> = {
  slime: { id: 'slime', name: '史莱姆', hp: 520, atk: 40, interval: 1.4, speed: 45, range: 46, shell: 0, size: 46 },
  mushroom: { id: 'mushroom', name: '蘑菇怪', hp: 420, atk: 45, interval: 1.3, speed: 50, range: 46, shell: 0, weak: 'fire', size: 46 },
  wolf: { id: 'wolf', name: '野狼', hp: 800, atk: 75, interval: 1, speed: 110, range: 50, shell: 0, size: 56 },
  beetle: { id: 'beetle', name: '石甲虫', hp: 1700, atk: 90, interval: 1.5, speed: 40, range: 50, shell: 130, size: 60 },
  thrower: { id: 'thrower', name: '石妖', hp: 1700, atk: 120, interval: 1.7, speed: 30, range: 230, shell: 60, size: 60 },
  moth: { id: 'moth', name: '萤火蛾', hp: 1100, atk: 80, interval: 0.9, speed: 95, range: 50, shell: 0, weak: 'fire', size: 48 },
  lizard: { id: 'lizard', name: '火蜥蜴', hp: 3200, atk: 150, interval: 1.2, speed: 75, range: 52, shell: 60, weak: 'ice', size: 62 },
  magma: { id: 'magma', name: '熔岩怪', hp: 5000, atk: 210, interval: 1.8, speed: 35, range: 54, shell: 120, weak: 'ice', size: 72 },
  colossus: { id: 'colossus', name: '熔岩巨像', hp: 110000, atk: 330, interval: 2, speed: 25, range: 80, shell: 150, weak: 'ice', size: 150, boss: true },
};

export interface Drop { id: string; w: number }
export interface StageDef {
  id: number; name: string; kind: 'battle' | 'cannon' | 'boss'; x: number; y: number; hint: string; intro: string;
  waves: string[][]; heat?: number; gold: number; exp: number;
  rolls: [number, number]; drops: Drop[]; quality: number[];
  reward: string; // 首次通关奖励的文字
}
const wave = (...xs: [string, number][]) => xs.flatMap(([id, n]) => Array<string>(n).fill(id));
export const STAGES: StageDef[] = [
  { id: 1, name: '村口草地', kind: 'battle', x: 20, y: 88, hint: '史莱姆软软的，什么剑都行', intro: '大石带着你的第一把剑出门',
    waves: [wave(['slime', 2]), wave(['slime', 3]), wave(['slime', 4])], gold: 40, exp: 60,
    rolls: [9, 12], drops: [{ id: 'iron', w: 88 }, { id: 'slimegel', w: 12 }], quality: [30, 55, 13, 2, 0], reward: '水槽（解锁淬火）、小燕加入小队' },
  { id: 2, name: '蘑菇林', kind: 'battle', x: 56, y: 80, hint: '怪多但是脆，出手快的占便宜', intro: '小燕第一次出征',
    waves: [wave(['mushroom', 4]), wave(['mushroom', 3], ['wolf', 1]), wave(['wolf', 3], ['mushroom', 3])], gold: 60, exp: 80,
    rolls: [9, 13], drops: [{ id: 'iron', w: 58 }, { id: 'steel', w: 14 }, { id: 'bone', w: 14 }, { id: 'fang', w: 14 }], quality: [22, 54, 19, 5, 0], reward: '精钢 ×10' },
  { id: 3, name: '矿洞入口', kind: 'battle', x: 82, y: 67, hint: '石甲虫壳硬，每下都会减免 130 伤害，要用重剑', intro: '壳太硬，轻剑砍不动',
    waves: [wave(['beetle', 2]), wave(['beetle', 2], ['wolf', 2]), wave(['beetle', 4])], gold: 90, exp: 110,
    rolls: [10, 14], drops: [{ id: 'steel', w: 56 }, { id: 'iron', w: 26 }, { id: 'shell', w: 12 }, { id: 'obsidian', w: 6 }], quality: [16, 50, 25, 8, 1], reward: '磨刀石（解锁开刃）、精钢 ×8' },
  { id: 4, name: '断桥', kind: 'cannon', x: 48, y: 56, hint: '特殊关：把废品塞进大炮，轰！', intro: '怪群堵在桥对面',
    waves: [], gold: 140, exp: 90,
    rolls: [10, 14], drops: [{ id: 'steel', w: 50 }, { id: 'iron', w: 20 }, { id: 'chili', w: 12 }, { id: 'mithril', w: 10 }, { id: 'obsidian', w: 8 }], quality: [14, 48, 27, 9, 2], reward: '胸甲图纸' },
  { id: 5, name: '萤火矿道', kind: 'battle', x: 17, y: 43, hint: '石妖在远处扔石头，给小队穿上胸甲', intro: '顶着石头往前冲',
    waves: [wave(['thrower', 1], ['moth', 2]), wave(['thrower', 2], ['moth', 2]), wave(['thrower', 3], ['beetle', 1]), wave(['thrower', 3], ['moth', 4])], gold: 130, exp: 150,
    rolls: [11, 15], drops: [{ id: 'steel', w: 42 }, { id: 'iron', w: 12 }, { id: 'mithril', w: 14 }, { id: 'bone', w: 12 }, { id: 'firefly', w: 10 }, { id: 'icegem', w: 6 }, { id: 'firegem', w: 4 }], quality: [10, 44, 31, 12, 3], reward: '冰晶石 ×2（解锁镶嵌）' },
  { id: 6, name: '熔岩裂口', kind: 'battle', x: 50, y: 32, hint: '怕冰。高温让耐久消耗 ×2', intro: '热浪扑面，剑不结实可撑不住', heat: 2,
    waves: [wave(['lizard', 2]), wave(['lizard', 3]), wave(['magma', 1], ['lizard', 2]), wave(['magma', 2], ['lizard', 2]), wave(['magma', 3])], gold: 180, exp: 200,
    rolls: [12, 16], drops: [{ id: 'steel', w: 42 }, { id: 'obsidian', w: 18 }, { id: 'mithril', w: 8 }, { id: 'firegem', w: 10 }, { id: 'icegem', w: 10 }, { id: 'icecrystal', w: 5 }, { id: 'firecrystal', w: 7 }], quality: [6, 40, 34, 15, 5], reward: '一整块冰水晶（上等）' },
  { id: 7, name: '熔岩巨像', kind: 'boss', x: 80, y: 16, hint: '怕冰，壳硬，半血后发狂。带上最好的装备', intro: '整座山站了起来',
    waves: [wave(['colossus', 1])], gold: 400, exp: 400,
    rolls: [14, 18], drops: [{ id: 'steel', w: 24 }, { id: 'obsidian', w: 28 }, { id: 'mithril', w: 22 }, { id: 'icecrystal', w: 9 }, { id: 'firecrystal', w: 9 }, { id: 'bone', w: 8 }], quality: [0, 30, 38, 23, 9], reward: '头盔图纸、公会银牌、二级机器' },
];
/** 连续这么多件没出极品以上，下一件必出 */
export const PITY = 20;
export const BOSS_AID = 0.2; // Boss 连输两次后，金色区变大
/** 摸清套路：同一关每输一次，下次攻击和体力 +8%，最多 +40%，赢了清零。保证谁都不会卡死 */
export const LEARN = { each: 0.08, max: 0.4 };

// ============================================================================
// 无缝生态大地图 · 村落小据点 · 冒险者公会 · 随身行囊配置
// ============================================================================

export const WORLD = {
  width: 2200,
  height: 3800,
  gateY: 3050,          // y >= 3050 为晨曦王都安全区
  moveSpeed: 215,       // 玩家小队基础大地图移速
  engageRange: 64,      // 走近自动站撸挥砍范围
  leashRange: 210,      // 怪物追击脱战半径（拉远即脱战）
  pickupRange: 54,      // 战利品自动吸取半径
  stackMax: 5,          // 随身背包单格材料堆叠上限
  defeatKeepRatio: 0.4, // 野外力竭倒下时普通背包保留比例（安全格与装备 100% 保留）
};

/** 随身网格背包扩容阶梯（初始 8 格普通 + 1 格贴身安全格） */
export const BAG_TIERS = [
  { cap: 8, price: 0 },
  { cap: 12, price: 110 },
  { cap: 16, price: 260 },
  { cap: 20, price: 520 },
];
export const SAFE_TIERS = [
  { cap: 1, price: 0 },
  { cap: 2, price: 220 },
  { cap: 3, price: 560 },
];

/** 冒险者公会等级阶梯：靠完成村落任务 + 卖武器给其他冒险队涨声望 */
export interface GuildRankDef {
  rank: number;
  name: string;
  badge: string;
  needRep: number;
  bonusAtk: number; // 全小队攻击与气血百分比加成
  rewardGold: number;
  perk: string;
}
export const GUILD_RANKS: GuildRankDef[] = [
  { rank: 0, name: '铜牌冒险团', badge: '铜牌', needRep: 0, bonusAtk: 0, rewardGold: 0, perk: '解锁晨曦王都与翠风草甸探索' },
  { rank: 1, name: '银牌冒险团', badge: '银牌', needRep: 100, bonusAtk: 0.08, rewardGold: 150, perk: '全队攻血 +8%，可招募圣盾骑士【艾琳】' },
  { rank: 2, name: '金牌冒险团', badge: '金牌', needRep: 280, bonusAtk: 0.16, rewardGold: 320, perk: '全队攻血 +16%，开放高阶稀有求购单' },
  { rank: 3, name: '白金冒险团', badge: '白金', needRep: 560, bonusAtk: 0.25, rewardGold: 600, perk: '全队攻血 +25%，开放二级自动化设备升级' },
  { rank: 4, name: '王牌传说团', badge: '王牌', needRep: 950, bonusAtk: 0.36, rewardGold: 1200, perk: '全队攻血 +36%，王都最强传奇铁匠小队' },
];

/** 招募队友费用与声望门槛 */
export const RECRUITS: { heroId: string; price: number; needRank: number; desc: string }[] = [
  { heroId: 'xiaoyan', price: 80, needRank: 0, desc: '疾风轻剑手，每秒 1.6 刀高频暴击，清小怪极快' },
  { heroId: 'ailin', price: 280, needRank: 1, desc: '银牌公会特批圣盾骑士，高血耐揍，并肩抗首领' },
];

/** 其他冒险小队（在主城与村落走动，并在公会发布求购订单消化玩家多余材料打出的装备） */
export const RIVAL_SQUADS = [
  { id: 'wolfpack', name: '苍狼猎团', leader: '雷恩', motto: '缺趁手的精钢快刀！', color: '#4a7ab5' },
  { id: 'feather', name: '白羽游侠队', leader: '莉雅', motto: '收轻便好剑，价钱好商量', color: '#4da87a' },
  { id: 'ironwall', name: '铁壁重装团', leader: '巴顿', motto: '急需结实的胸甲和重剑！', color: '#b5633f' },
  { id: 'crimson', name: '绯红讨伐队', leader: '薇拉', motto: '高价收高品级附魔神兵！', color: '#b84258' },
];

/** 五大无缝连通生态圈（由南 y=3800 向北 y=0 推进，物品等级 ★1 → ★5 严格递进） */
export interface WorldZoneDef {
  id: string;
  tier: number;
  name: string;
  sub: string;
  stars: string;
  rect: { x1: number; y1: number; x2: number; y2: number };
  theme: string;
  quality: [number, number, number, number, number]; // 粗糙/普通/上等/极品/无瑕 权重
  drops: Drop[];
  gearDropRate: number; // 人形/精英/首领额外直接掉落成品装备的基础倍率
  gearMatPool: string[]; // 野生掉落成品装备使用的材料池
}
export const WORLD_ZONES: WorldZoneDef[] = [
  {
    id: 'capital', tier: 0, name: '晨曦王都', sub: '安全主城 · 铁匠铺与冒险者公会', stars: '安全据点',
    rect: { x1: 0, y1: 3050, x2: 2200, y2: 3800 }, theme: '#c9b38c',
    quality: [20, 60, 20, 0, 0], drops: [{ id: 'iron', w: 100 }], gearDropRate: 0, gearMatPool: ['iron'],
  },
  {
    id: 'meadow', tier: 1, name: '翠风草甸', sub: '1阶生态 · 风车溪村 · ★1普通材料', stars: '★1 普通',
    rect: { x1: 0, y1: 2220, x2: 2200, y2: 3050 }, theme: '#78b056',
    quality: [24, 54, 18, 4, 0],
    drops: [{ id: 'iron', w: 62 }, { id: 'steel', w: 14 }, { id: 'slimegel', w: 12 }, { id: 'fang', w: 12 }],
    gearDropRate: 0.25, gearMatPool: ['iron', 'steel'],
  },
  {
    id: 'bridge', tier: 2, name: '断桥古道', sub: '2阶西路 · 河湾商驿 · ★1~★2战刀与赏金', stars: '★1~★2 进阶',
    rect: { x1: 0, y1: 1280, x2: 1100, y2: 2220 }, theme: '#8c9c5e',
    quality: [12, 48, 28, 10, 2],
    drops: [{ id: 'steel', w: 50 }, { id: 'iron', w: 16 }, { id: 'mithril', w: 14 }, { id: 'chili', w: 12 }, { id: 'bone', w: 8 }],
    gearDropRate: 0.48, gearMatPool: ['steel', 'mithril'],
  },
  {
    id: 'mine', tier: 3, name: '青石矿脉', sub: '3阶东路 · 萤火矿工营 · ★2~★3稀有富矿', stars: '★2~★3 稀有',
    rect: { x1: 1100, y1: 1280, x2: 2200, y2: 2220 }, theme: '#567890',
    quality: [8, 40, 34, 14, 4],
    drops: [{ id: 'steel', w: 28 }, { id: 'mithril', w: 22 }, { id: 'obsidian', w: 20 }, { id: 'bone', w: 10 }, { id: 'shell', w: 8 }, { id: 'icegem', w: 5 }, { id: 'firegem', w: 4 }, { id: 'gold', w: 3 }],
    gearDropRate: 0.38, gearMatPool: ['mithril', 'obsidian', 'bone'],
  },
  {
    id: 'volcano', tier: 4, name: '烬火裂谷', sub: '4阶深渊 · 灰烬前哨堡 · ★3~★5史诗传说', stars: '★3~★5 传说',
    rect: { x1: 0, y1: 0, x2: 2200, y2: 1280 }, theme: '#8f3f2e',
    quality: [0, 26, 38, 25, 11],
    drops: [{ id: 'gold', w: 24 }, { id: 'obsidian', w: 16 }, { id: 'scale', w: 15 }, { id: 'starsilver', w: 13 }, { id: 'ruby', w: 8 }, { id: 'icecrystal', w: 7 }, { id: 'firecrystal', w: 6 }, { id: 'phoenix', w: 5 }, { id: 'moonstone', w: 3 }, { id: 'meteor', w: 3 }],
    gearDropRate: 0.6, gearMatPool: ['gold', 'scale', 'starsilver', 'meteor'],
  },
];

/** 聚落据点（主城 + 4 个生态村落小据点：回血篝火、快驿马车传送、当地商贩、村落任务） */
export interface ShopGoods {
  kind: 'mat' | 'gem' | 'handle';
  id: string;
  q?: number;
  count: number;
  price: number;
}
export interface OutpostDef {
  id: string;
  zoneId: string;
  name: string;
  title: string;
  x: number;
  y: number;
  safeRadius: number;
  npcName: string;
  npcRole: string;
  greeting: string;
  goods: ShopGoods[];
}
export const OUTPOSTS: OutpostDef[] = [
  {
    id: 'capital', zoneId: 'capital', name: '晨曦王都', title: '主城大本营', x: 1100, y: 3430, safeRadius: 420,
    npcName: '霍克会长', npcRole: '王都总商会 & 冒险公会', greeting: '多打好剑卖给各路小队，你的公会勋章很快就能往上升！',
    goods: [
      { kind: 'mat', id: 'iron', q: 1, count: 5, price: 28 },
      { kind: 'mat', id: 'steel', q: 1, count: 5, price: 95 },
      { kind: 'handle', id: 'leather', count: 1, price: 80 },
    ],
  },
  {
    id: 'windmill', zoneId: 'meadow', name: '风车溪村', title: '1阶村落据点', x: 1520, y: 2660, safeRadius: 155,
    npcName: '米勒村长', npcRole: '溪村长老 & 杂货商', greeting: '篝火旁歇歇脚！帮村里清掉狼骑，水槽和上等精钢都归你。',
    goods: [
      { kind: 'mat', id: 'iron', q: 2, count: 5, price: 46 },
      { kind: 'mat', id: 'steel', q: 1, count: 5, price: 90 },
      { kind: 'handle', id: 'leather', count: 1, price: 75 },
    ],
  },
  {
    id: 'riverpost', zoneId: 'bridge', name: '河湾商驿', title: '2阶商队据点', x: 430, y: 1960, safeRadius: 155,
    npcName: '罗兰驿长', npcRole: '流亡军需商', greeting: '断桥被独眼流寇霸占了，你有重剑的话帮我们抢回商道！',
    goods: [
      { kind: 'mat', id: 'steel', q: 2, count: 5, price: 135 },
      { kind: 'mat', id: 'mithril', q: 1, count: 4, price: 185 },
      { kind: 'handle', id: 'copper', count: 1, price: 120 },
    ],
  },
  {
    id: 'minecamp', zoneId: 'mine', name: '萤火矿工营', title: '3阶矿脉据点', x: 1690, y: 1960, safeRadius: 155,
    npcName: '巴克老矿头', npcRole: '深层矿石商人', greeting: '石甲虫壳硬得很，轻刀刮不动，带大石拿重剑来敲最痛快！',
    goods: [
      { kind: 'mat', id: 'mithril', q: 2, count: 4, price: 220 },
      { kind: 'mat', id: 'obsidian', q: 2, count: 4, price: 290 },
      { kind: 'gem', id: 'icegem', count: 1, price: 160 },
      { kind: 'gem', id: 'firegem', count: 1, price: 160 },
      { kind: 'handle', id: 'bone', count: 1, price: 150 },
    ],
  },
  {
    id: 'ashfort', zoneId: 'volcano', name: '灰烬前哨堡', title: '4阶终局壁垒', x: 1100, y: 1130, safeRadius: 165,
    npcName: '凯恩骑士长', npcRole: '王牌远征军需官', greeting: '再往北就是灾厄熔岩巨像的领地，备好寒冰神兵再上去！',
    goods: [
      { kind: 'mat', id: 'gold', q: 2, count: 4, price: 490 },
      { kind: 'mat', id: 'starsilver', q: 2, count: 4, price: 680 },
      { kind: 'mat', id: 'scale', q: 2, count: 6, price: 480 },
      { kind: 'mat', id: 'ruby', q: 2, count: 1, price: 420 },
      { kind: 'mat', id: 'moonstone', q: 3, count: 1, price: 680 },
    ],
  },
];

/** 大地图怪物、人形流寇、矿脉与首领定义（分层递进：普通 → 精英 → 首领） */
export interface WorldMobDef {
  id: string;
  name: string;
  rank: 'normal' | 'elite' | 'boss' | 'ore' | 'dummy';
  art: string;
  level: number;
  hp: number;
  atk: number;
  interval: number;
  shell: number;
  weak?: Elem;
  gold: [number, number];
  exp: number;
  rolls: number;
  radius: number;
  respawn: number;
  guaranteedMat?: { id: string; q: number; n: number };
}
export const WORLD_MOBS: Record<string, WorldMobDef> = {
  // 主城试刀桩
  wood_dummy: { id: 'wood_dummy', name: '软木桩', rank: 'dummy', art: 'dummy', level: 1, hp: 999999, atk: 0, interval: 9, shell: 0, gold: [0, 0], exp: 0, rolls: 0, radius: 22, respawn: 1 },
  iron_dummy: { id: 'iron_dummy', name: '重甲桩(壳130)', rank: 'dummy', art: 'irondummy', level: 5, hp: 999999, atk: 0, interval: 9, shell: 130, gold: [0, 0], exp: 0, rolls: 0, radius: 24, respawn: 1 },
  // 1阶 翠风草甸
  iron_vein: { id: 'iron_vein', name: '露头轻铁矿', rank: 'ore', art: 'vein_iron', level: 1, hp: 520, atk: 0, interval: 9, shell: 0, gold: [4, 8], exp: 10, rolls: 3, radius: 22, respawn: 16, guaranteedMat: { id: 'iron', q: 1, n: 2 } },
  meadow_slime: { id: 'meadow_slime', name: '草地史莱姆', rank: 'normal', art: 'slime', level: 1, hp: 560, atk: 38, interval: 1.4, shell: 0, gold: [10, 18], exp: 22, rolls: 2, radius: 20, respawn: 14 },
  grey_wolf: { id: 'grey_wolf', name: '灰毛野狼', rank: 'normal', art: 'wolf', level: 2, hp: 880, atk: 68, interval: 1.1, shell: 0, gold: [16, 26], exp: 32, rolls: 3, radius: 22, respawn: 16 },
  scout_thief: { id: 'scout_thief', name: '巡林小毛贼', rank: 'normal', art: 'bandit', level: 3, hp: 1150, atk: 82, interval: 1.15, shell: 15, gold: [28, 45], exp: 42, rolls: 3, radius: 22, respawn: 18 },
  wolf_rider: { id: 'wolf_rider', name: '劫道狼骑头领', rank: 'boss', art: 'wolfrider', level: 4, hp: 2900, atk: 125, interval: 1.2, shell: 30, gold: [85, 120], exp: 95, rolls: 5, radius: 30, respawn: 32, guaranteedMat: { id: 'steel', q: 2, n: 3 } },
  // 2阶 断桥古道（人形敌人爆大量赏金与现成战刀）
  bridge_bandit: { id: 'bridge_bandit', name: '断桥刀匪', rank: 'normal', art: 'bandit', level: 5, hp: 1750, atk: 118, interval: 1.05, shell: 25, gold: [42, 68], exp: 58, rolls: 3, radius: 22, respawn: 18 },
  shield_brute: { id: 'shield_brute', name: '持盾重步兵', rank: 'elite', art: 'shielder', level: 7, hp: 2800, atk: 148, interval: 1.35, shell: 110, gold: [65, 95], exp: 80, rolls: 4, radius: 25, respawn: 22 },
  bandit_chief: { id: 'bandit_chief', name: '独眼流寇统领', rank: 'boss', art: 'chief', level: 9, hp: 6800, atk: 215, interval: 1.25, shell: 85, gold: [180, 240], exp: 160, rolls: 6, radius: 32, respawn: 38, guaranteedMat: { id: 'mithril', q: 2, n: 3 } },
  // 3阶 青石矿脉（硬壳怪与富集矿脉）
  mithril_vein: { id: 'mithril_vein', name: '秘银富矿脉', rank: 'ore', art: 'vein_mithril', level: 7, hp: 1600, atk: 0, interval: 9, shell: 60, gold: [15, 25], exp: 35, rolls: 4, radius: 25, respawn: 24, guaranteedMat: { id: 'mithril', q: 1, n: 2 } },
  obsidian_vein: { id: 'obsidian_vein', name: '黑曜深层矿', rank: 'ore', art: 'vein_obsidian', level: 9, hp: 2400, atk: 0, interval: 9, shell: 100, gold: [20, 35], exp: 48, rolls: 4, radius: 26, respawn: 28, guaranteedMat: { id: 'obsidian', q: 2, n: 2 } },
  rock_beetle: { id: 'rock_beetle', name: '青石硬壳甲虫', rank: 'normal', art: 'beetle', level: 7, hp: 2400, atk: 132, interval: 1.45, shell: 130, gold: [36, 55], exp: 72, rolls: 3, radius: 24, respawn: 18 },
  glow_moth: { id: 'glow_moth', name: '萤火毒蛾', rank: 'normal', art: 'moth', level: 8, hp: 1900, atk: 145, interval: 0.95, shell: 0, weak: 'fire', gold: [38, 58], exp: 75, rolls: 3, radius: 22, respawn: 18 },
  stone_thrower: { id: 'stone_thrower', name: '晶簇投石妖', rank: 'elite', art: 'thrower', level: 10, hp: 3900, atk: 190, interval: 1.5, shell: 80, gold: [70, 105], exp: 110, rolls: 4, radius: 26, respawn: 24 },
  crystal_wyrm: { id: 'crystal_wyrm', name: '晶甲矿洞巨虫', rank: 'boss', art: 'wyrm', level: 12, hp: 13500, atk: 275, interval: 1.4, shell: 135, weak: 'fire', gold: [260, 340], exp: 240, rolls: 7, radius: 36, respawn: 42, guaranteedMat: { id: 'icecrystal', q: 2, n: 1 } },
  // 4阶 烬火裂谷（终局 ★3~★5 生态）
  gold_vein: { id: 'gold_vein', name: '赤金星银晶簇', rank: 'ore', art: 'vein_gold', level: 13, hp: 3800, atk: 0, interval: 9, shell: 120, gold: [45, 75], exp: 80, rolls: 4, radius: 27, respawn: 32, guaranteedMat: { id: 'gold', q: 2, n: 2 } },
  fire_lizard: { id: 'fire_lizard', name: '熔岩火蜥', rank: 'normal', art: 'lizard', level: 13, hp: 5600, atk: 240, interval: 1.15, shell: 80, weak: 'ice', gold: [85, 125], exp: 145, rolls: 4, radius: 25, respawn: 20 },
  magma_guard: { id: 'magma_guard', name: '龙血熔岩卫士', rank: 'elite', art: 'magma', level: 15, hp: 9800, atk: 320, interval: 1.45, shell: 145, weak: 'ice', gold: [150, 210], exp: 210, rolls: 5, radius: 29, respawn: 26, guaranteedMat: { id: 'scale', q: 2, n: 2 } },
  calamity_colossus: { id: 'calamity_colossus', name: '灾厄熔岩巨像', rank: 'boss', art: 'colossus', level: 18, hp: 46000, atk: 460, interval: 1.7, shell: 165, weak: 'ice', gold: [680, 900], exp: 600, rolls: 9, radius: 46, respawn: 55, guaranteedMat: { id: 'dragonheart', q: 3, n: 3 } },
};

/** 大地图固定生态刷怪点与矿点分布 */
export const WORLD_SPAWNS: { id: string; mob: string; x: number; y: number }[] = [
  // 晨曦王都试刀院（紧邻铁匠铺北侧，同屏可见且间距宽裕不叠字）
  { id: 'sp_dummy1', mob: 'wood_dummy', x: 875, y: 3225 },
  { id: 'sp_dummy2', mob: 'iron_dummy', x: 1005, y: 3225 },
  // 1阶 翠风草甸
  { id: 'sp_m1', mob: 'meadow_slime', x: 960, y: 2860 },
  { id: 'sp_m2', mob: 'meadow_slime', x: 1210, y: 2820 },
  { id: 'sp_m3', mob: 'iron_vein', x: 760, y: 2790 },
  { id: 'sp_m4', mob: 'iron_vein', x: 1780, y: 2830 },
  { id: 'sp_m5', mob: 'grey_wolf', x: 850, y: 2580 },
  { id: 'sp_m6', mob: 'grey_wolf', x: 1160, y: 2520 },
  { id: 'sp_m7', mob: 'scout_thief', x: 640, y: 2640 },
  { id: 'sp_m8', mob: 'scout_thief', x: 1060, y: 2350 },
  { id: 'sp_m_boss', mob: 'wolf_rider', x: 520, y: 2380 },
  // 2阶西 断桥古道
  { id: 'sp_b1', mob: 'bridge_bandit', x: 740, y: 2060 },
  { id: 'sp_b2', mob: 'bridge_bandit', x: 860, y: 1840 },
  { id: 'sp_b3', mob: 'shield_brute', x: 660, y: 1720 },
  { id: 'sp_b4', mob: 'bridge_bandit', x: 360, y: 1660 },
  { id: 'sp_b5', mob: 'shield_brute', x: 780, y: 1540 },
  { id: 'sp_b_boss', mob: 'bandit_chief', x: 480, y: 1430 },
  // 3阶东 青石矿脉
  { id: 'sp_k1', mob: 'rock_beetle', x: 1360, y: 2060 },
  { id: 'sp_k2', mob: 'mithril_vein', x: 1480, y: 1890 },
  { id: 'sp_k3', mob: 'glow_moth', x: 1320, y: 1760 },
  { id: 'sp_k4', mob: 'stone_thrower', x: 1580, y: 1680 },
  { id: 'sp_k5', mob: 'obsidian_vein', x: 1900, y: 1660 },
  { id: 'sp_k6', mob: 'rock_beetle', x: 1420, y: 1540 },
  { id: 'sp_k_boss', mob: 'crystal_wyrm', x: 1720, y: 1420 },
  // 4阶北 烬火裂谷
  { id: 'sp_v1', mob: 'fire_lizard', x: 780, y: 960 },
  { id: 'sp_v2', mob: 'fire_lizard', x: 1420, y: 950 },
  { id: 'sp_v3', mob: 'gold_vein', x: 560, y: 820 },
  { id: 'sp_v4', mob: 'gold_vein', x: 1660, y: 800 },
  { id: 'sp_v5', mob: 'magma_guard', x: 880, y: 680 },
  { id: 'sp_v6', mob: 'magma_guard', x: 1340, y: 670 },
  { id: 'sp_v_boss', mob: 'calamity_colossus', x: 1100, y: 380 },
];

/** 各村落与王都的生态任务链（自然驱动探索、送新图纸解锁淬火/开刃/胸甲/镶嵌/头盔 + 涨公会声望） */
export interface VillageQuestDef {
  id: string;
  outpostId: string;
  title: string;
  desc: string;
  targetMob: string[];
  need: number;
  gold: number;
  rep: number;
  rewardMat?: { id: string; q: number; n: number };
  rewardGem?: { id: string; n: number };
  unlockStage?: number; // 对应解锁原关卡里程碑能力（1=淬火, 2=精钢购买, 3=开刃, 4=胸甲, 5=晶石镶嵌, 7=头盔）
  unlockNote: string;
}
export const VILLAGE_QUESTS: VillageQuestDef[] = [
  {
    id: 'q_slime', outpostId: 'windmill', title: '清理麦田史莱姆', desc: '在翠风草甸击败 3 只草地史莱姆或野狼',
    targetMob: ['meadow_slime', 'grey_wolf'], need: 3, gold: 65, rep: 30,
    rewardMat: { id: 'steel', q: 1, n: 6 }, unlockStage: 1, unlockNote: '解锁【淬火】工序 & 赠送精钢×6',
  },
  {
    id: 'q_wolfrider', outpostId: 'windmill', title: '悬赏：劫道狼骑', desc: '击败翠风草甸西北林地的【劫道狼骑头领】',
    targetMob: ['wolf_rider'], need: 1, gold: 130, rep: 50,
    rewardMat: { id: 'steel', q: 2, n: 8 }, unlockStage: 2, unlockNote: '开放集市精钢供应 & 上等精钢×8',
  },
  {
    id: 'q_bandits', outpostId: 'riverpost', title: '夺回断桥商道', desc: '在断桥古道击败 4 名流寇或持盾重步兵',
    targetMob: ['bridge_bandit', 'shield_brute'], need: 4, gold: 170, rep: 65,
    rewardMat: { id: 'mithril', q: 1, n: 5 }, unlockStage: 3, unlockNote: '解锁【开刃】磨刀石 & 秘银×5',
  },
  {
    id: 'q_chief', outpostId: 'riverpost', title: '讨伐独眼统领', desc: '击败断桥北寨的【独眼流寇统领】',
    targetMob: ['bandit_chief'], need: 1, gold: 260, rep: 90,
    rewardMat: { id: 'obsidian', q: 2, n: 5 }, unlockStage: 4, unlockNote: '解锁【胸甲】锻造图纸 & 上等黑曜钢×5',
  },
  {
    id: 'q_mine', outpostId: 'minecamp', title: '矿道清障采掘', desc: '在青石矿脉击碎富矿或击败硬壳甲虫共 4 次',
    targetMob: ['rock_beetle', 'glow_moth', 'mithril_vein', 'obsidian_vein', 'stone_thrower'], need: 4, gold: 230, rep: 85,
    rewardGem: { id: 'icegem', n: 2 }, unlockStage: 5, unlockNote: '解锁【晶石镶嵌】 & 冰晶石×2',
  },
  {
    id: 'q_wyrm', outpostId: 'minecamp', title: '深窟晶甲巨虫', desc: '击败青石矿脉深处的【晶甲矿洞巨虫】',
    targetMob: ['crystal_wyrm'], need: 1, gold: 360, rep: 120,
    rewardMat: { id: 'gold', q: 2, n: 5 }, unlockNote: '奖励三阶珍材【上等赤金×5】',
  },
  {
    id: 'q_ash', outpostId: 'ashfort', title: '灰烬前哨清剿', desc: '在烬火裂谷击败 3 头熔岩火蜥或龙血卫士',
    targetMob: ['fire_lizard', 'magma_guard'], need: 3, gold: 480, rep: 150,
    rewardMat: { id: 'starsilver', q: 3, n: 5 }, unlockStage: 7, unlockNote: '解锁【头盔】锻造图纸 & 极品星银×5',
  },
  {
    id: 'q_colossus', outpostId: 'ashfort', title: '终极讨伐：灾厄巨像', desc: '击败烬火裂谷最北端的【灾厄熔岩巨像】',
    targetMob: ['calamity_colossus'], need: 1, gold: 1000, rep: 300,
    rewardMat: { id: 'dragonheart', q: 4, n: 5 }, unlockNote: '奖励五阶传说【无瑕龙心钢×5】',
  },
];
