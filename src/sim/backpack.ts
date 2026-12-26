import { ADDITIVES, INLAYS, MAT, QUALITY, WORLD } from './data';
import type { Gear } from './craft';

export type BagItemType = 'mat' | 'add' | 'gem' | 'gear';

export interface BagItem {
  uid: number;
  type: BagItemType;
  id: string;
  q: number; // 材料成色 0~4；装备存放 grade 0~4
  count: number;
  gear?: Gear;
}

export type SlotAddr = { zone: 'bag' | 'safe'; index: number };

export function itemStackable(it: Pick<BagItem, 'type' | 'id'>): boolean {
  if (it.type === 'gear') return false;
  if (it.type === 'mat' && MAT[it.id]?.route === 'gem') return false; // 整块宝石独占一格
  return true;
}

export function bagItemTitle(it: BagItem): string {
  if (it.type === 'gear' && it.gear) return it.gear.name;
  if (it.type === 'mat') return `${QUALITY[it.q]?.name ?? ''}${MAT[it.id]?.name ?? it.id}`;
  if (it.type === 'add') return ADDITIVES.find(a => a.id === it.id)?.name ?? it.id;
  return INLAYS.find(g => g.id === it.id)?.name ?? it.id;
}

export function bagItemValue(it: BagItem): number {
  if (it.type === 'gear' && it.gear) return Math.round(6 + (it.gear.power / 36) * (1 + it.gear.grade * 0.4));
  if (it.type === 'mat') {
    const base = MAT[it.id]?.price || (MAT[it.id]?.star ?? 1) * 28;
    return Math.max(2, Math.round(base * 0.55 * (QUALITY[it.q]?.mult ?? 1))) * it.count;
  }
  if (it.type === 'add') return 14 * it.count;
  return 45 * it.count;
}

/** 往随身网格背包放入战利品（优先同类同成色堆叠，满格返回 false） */
export function putInBag(
  bag: (BagItem | null)[],
  cap: number,
  incoming: Omit<BagItem, 'uid'>,
  nextUid: () => number,
): boolean {
  while (bag.length < cap) bag.push(null);
  let left = incoming.count;
  if (itemStackable(incoming)) {
    for (let i = 0; i < cap && left > 0; i++) {
      const cur = bag[i];
      if (cur && cur.type === incoming.type && cur.id === incoming.id && cur.q === incoming.q && cur.count < WORLD.stackMax) {
        const add = Math.min(left, WORLD.stackMax - cur.count);
        cur.count += add;
        left -= add;
      }
    }
  }
  while (left > 0) {
    const empty = bag.findIndex((s, i) => i < cap && s === null);
    if (empty < 0) return left < incoming.count; // 部分塞入也算拾取了那部分，完全塞不下返回 false
    const put = itemStackable(incoming) ? Math.min(left, WORLD.stackMax) : 1;
    bag[empty] = { ...incoming, count: put, uid: nextUid() };
    left -= put;
    if (!itemStackable(incoming)) break;
  }
  return true;
}

/** 单手拖拽交换或合并两个格子（支持 普通格 ⇄ 普通格、普通格 ⇄ 贴身安全格） */
export function moveBagSlot(
  bag: (BagItem | null)[],
  bagCap: number,
  safe: (BagItem | null)[],
  safeCap: number,
  from: SlotAddr,
  to: SlotAddr,
): boolean {
  while (bag.length < bagCap) bag.push(null);
  while (safe.length < safeCap) safe.push(null);
  if (from.zone === to.zone && from.index === to.index) return false;
  const srcArr = from.zone === 'bag' ? bag : safe;
  const dstArr = to.zone === 'bag' ? bag : safe;
  const srcCap = from.zone === 'bag' ? bagCap : safeCap;
  const dstCap = to.zone === 'bag' ? bagCap : safeCap;
  if (from.index < 0 || from.index >= srcCap || to.index < 0 || to.index >= dstCap) return false;
  const a = srcArr[from.index];
  if (!a) return false;
  const b = dstArr[to.index];
  if (b && itemStackable(a) && a.type === b.type && a.id === b.id && a.q === b.q && b.count < WORLD.stackMax) {
    const add = Math.min(a.count, WORLD.stackMax - b.count);
    b.count += add;
    a.count -= add;
    if (a.count <= 0) srcArr[from.index] = null;
    return true;
  }
  dstArr[to.index] = a;
  srcArr[from.index] = b ?? null;
  return true;
}

/** 野外力竭倒下结算：贴身安全格 100% 保留，普通格遗失约 60% 并折算废铁 */
export function applyDefeatBagLoss(
  bag: (BagItem | null)[],
  bagCap: number,
  rand: () => number,
): { lostCount: number; scrapGain: number } {
  let lostCount = 0;
  for (let i = 0; i < Math.min(bag.length, bagCap); i++) {
    const it = bag[i];
    if (!it) continue;
    if (rand() >= WORLD.defeatKeepRatio) {
      lostCount += it.count;
      bag[i] = null;
    }
  }
  const scrapGain = lostCount > 0 ? Math.min(8, Math.max(2, Math.round(lostCount * 0.75))) : 0;
  return { lostCount, scrapGain };
}
