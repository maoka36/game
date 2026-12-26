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
  later('gold', '赤金', 'metal', 3, '#ffcf4a', '后续地区开放'),
  later('ruby', '红宝石', 'gem', 3, '#ff4d6d', '后续地区开放'),
  later('scale', '龙鳞', 'beast', 3, '#58b368', '后续地区开放'),
  later('starsilver', '星银', 'metal', 4, '#cfd8ff', '后续地区开放'),
  later('moonstone', '月光石', 'gem', 4, '#e6e0ff', '后续地区开放'),
  later('phoenix', '凤羽', 'beast', 4, '#ff8f4a', '后续地区开放'),
  later('meteor', '陨铁', 'wonder', 4, '#8a7bd8', '后续地区开放'),
  later('dragonheart', '龙心', 'wonder', 5, '#ff3b3b', '后续地区开放'),
];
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
  { id: 'dashi', name: '大石', look: '膀大腰圆，拿得动重剑', hp: 1500, power: 18, armor: 30, atkSpeed: 1, move: 80, stage: 0 },
  { id: 'xiaoyan', name: '小燕', look: '瘦而灵活，适合轻剑连砍', hp: 1000, power: 12, armor: 18, atkSpeed: 1.6, move: 115, stage: 1 },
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
