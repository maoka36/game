// 谁现在是什么表情。平常脸不笑；有事才换，过几秒回到平常。只管脸，不碰存档和数值。
// 掌柜不分莱恩、艾拉，都记在 smith 名下。
const now = {}, CALM = 'calm';
export const mood = {
  old: false,                       // 样片用：切回原来一直笑着的脸作对比
  get: (who) => (mood.old ? null : now[who]?.face || CALM),
  set(who, face, sec = 3.2) { if (face === CALM) delete now[who]; else now[who] = { face, left: sec }; },
  clear() { for (const k in now) delete now[k]; },
  // 面板开着时不计时，关掉面板回到铺里才开始数，免得表情在看不见的时候过完
  tick(dt) { for (const k in now) if ((now[k].left -= dt) <= 0) delete now[k]; }
};
// 一件事，铺里的人各有各的反应。样片按钮和真实事件走同一张表。
const EVENTS = {
  good: { smith: 'joy', finn: 'grin', lea: 'smile' },        // 打出好剑
  fair: { smith: 'smile' },                                   // 剑一般好
  bad: { smith: 'frown', finn: 'oh', lea: 'frown' },          // 没打成形
  mended: { bran: 'grin', smith: 'smile' },                   // 断剑修好
  delivered: { lea: 'joy', smith: 'smile' },                  // 莉雅收到剑
  job: { finn: 'grin' },                                      // 给芬恩派活
  praise: { bran: 'grin' }, heavy: { bran: 'grit' }           // 布兰拿到合手的剑、太重的剑
};
export const react = (what, sec = 3.6) => { for (const [who, face] of Object.entries(EVENTS[what])) mood.set(who, face, sec); };
// 从存档前后两眼的差别里认出「刚发生了什么」，不改原来的任何界面代码
export function watchMoods(limit) {
  let was = null, strain = 0;
  const look = (s) => ({ items: new Set(Object.keys(s.items)), repaired: s.bran.repaired, sword: s.bran.assignedWeaponId, sent: s.lea.deliveredItemId, job: !!s.apprentice?.activeOrder });
  const heavy = (s) => (s.items[s.bran.assignedWeaponId]?.weight || 0) > limit;
  return (s, dt, open) => {
    const n = look(s); if (!was) { was = n; return; }
    for (const id of n.items) if (!was.items.has(id) && id.startsWith('sw-forged')) { const q = s.items[id]; if (q.formed === false) react('bad'); else if (q.grade >= 2) react('good'); else if (q.grade === 1) react('fair'); }
    if (n.repaired && !was.repaired) react('mended');
    if (n.sent && n.sent !== was.sent) react('delivered');
    if (n.job && !was.job) react('job');
    if (n.sword && n.sword !== was.sword) { react(heavy(s) ? 'heavy' : 'praise'); strain = 0; }
    was = n; if (open) return;
    // 剑超重又不肯说：跟着走的时候每隔一阵咬一次牙
    if (s.bran.following && heavy(s) && (strain += dt) > 9) { strain = 0; mood.set('bran', 'grit', 2.4); }
    mood.tick(dt);
  };
}
// 街上和屋里的人：开口说话时才笑，话说完就收。按台词认人，不用改说话框
export function watchTalk(groups) {
  const by = new Map(); for (const list of groups) for (const q of list) for (const t of q.say || []) by.set(t, q.key);
  return ({ line, maeve, nora }) => {
    if (line && by.has(line)) mood.set(by.get(line), 'smile', 0.5);
    if (maeve && (/^(notice|clear|invite)/.test(maeve) || (line && !by.has(line)))) mood.set('maeve', 'smile', 0.5);   // 梅芙：抬头招呼、请人坐、说话时
    if (nora) mood.set('nora', 'smile', 3);
  };
}
