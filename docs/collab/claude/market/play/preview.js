// 只读的展示视图：订单 → 画什么。样例数据只活在内存里，不读写正式存档，也不发奖励。
// 规则（ROOMS.md）：有完整交货凭据才算 delivered；缺字段、认错人、没见过的状态，一律退回普通执勤 + 空剑架。
export const SAMPLE = { itemId: 'sw-sample-patrol-01', itemName: '手打2钢8铁 · 精品木柄剑', makerMark: '艾拉·燕羽炉印', receiptNo: 'OD-4012', state: 'delivered', buyerId: 'hark', wielderId: 'eileen' };
const PLAIN = Object.freeze({ delivered: false, rack: 'empty', weapon: null });
export function swordView(o) {
  if (!o || o.state !== 'delivered' || o.buyerId !== 'hark' || o.wielderId !== 'eileen' || !['itemId', 'receiptNo', 'itemName', 'makerMark'].every((k) => typeof o[k] === 'string' && o[k])) return PLAIN;
  return { delivered: true, rack: 'delivered', weapon: { itemId: o.itemId, itemName: o.itemName, makerMark: o.makerMark, receiptNo: o.receiptNo, glow: false } };
}
let view = PLAIN; export const sword = { get view() { return view; }, set(order) { view = swordView(order); return view; }, forDraw: () => ({ weapon: view.weapon, hasDeliveredSword: view.delivered }) };
