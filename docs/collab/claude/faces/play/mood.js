// 谁现在是什么表情。平常脸不笑；有事才换，过几秒回到平常。只管脸，不碰存档和数值。
const now = {}, CALM = 'calm';
export const mood = {
  old: false,                       // 样片用：切回原来一直笑着的脸作对比
  get: (who) => (mood.old ? null : now[who]?.face || CALM),
  set(who, face, sec = 3.2) { if (face === CALM) delete now[who]; else now[who] = { face, left: sec }; },
  // 面板开着时不计时，关掉面板回到铺里才开始数，免得表情在看不见的时候过完
  tick(dt) { for (const k in now) if ((now[k].left -= dt) <= 0) delete now[k]; }
};
const HEAVY = 18;                   // 布兰的承重上限，取自游戏的 CHARACTER_COMFORT.bran.comfortMax；样片启动时由 main.js 传入
// 从存档前后两眼的差别里认出「刚发生了什么」，不改原来的任何界面代码
export function watchMoods(limit = HEAVY) {
  let was = null, strain = 0;
  const look = (s) => ({ items: new Set(Object.keys(s.items)), repaired: s.bran.repaired, sword: s.bran.assignedWeaponId, sent: s.lea.deliveredItemId });
  const heavy = (s) => (s.items[s.bran.assignedWeaponId]?.weight || 0) > limit;
  return (s, dt, open) => {
    const n = look(s); if (!was) { was = n; return; }
    for (const id of n.items) if (!was.items.has(id)) { const q = s.items[id]; if (q.kind !== 'sword' || !id.startsWith('sw-forged')) continue; if (q.formed === false) mood.set('ella', 'frown', 3.6); else if (q.grade >= 2) mood.set('ella', 'joy', 3.6); else if (q.grade === 1) mood.set('ella', 'smile', 3); }
    if (n.repaired && !was.repaired) { mood.set('bran', 'grin', 3.6); mood.set('ella', 'smile', 3); }
    if (n.sent && n.sent !== was.sent) mood.set('ella', 'smile', 3);
    if (n.sword && n.sword !== was.sword) { mood.set('bran', heavy(s) ? 'grit' : 'grin', 3.6); strain = 0; }
    was = n; if (open) return;
    // 剑超重又不肯说：跟着走的时候每隔一阵咬一次牙
    if (s.bran.following && heavy(s) && (strain += dt) > 9) { strain = 0; mood.set('bran', 'grit', 2.4); }
    mood.tick(dt);
  };
}
