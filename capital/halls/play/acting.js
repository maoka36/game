// 两位会长的表演：只决定「现在该用哪一帧、道具在哪」，不碰订单、存档。时间单位秒。
// 每个状态是 [帧名, 停留秒数] 的列表；loop 从 loopAt 开始循环
export const ACTS = {
  greven: {
    write: { loopAt: 0, seq: [['write0', 0.34], ['write1', 0.3], ['write0', 0.28], ['write1', 0.34], ['write0', 0.3], ['write1', 0.26], ['write0', 1.5], ['write1', 0.3], ['write0', 0.32], ['write1', 0.36], ['write0', 2.1]] },   // 写几笔，停下来想
    glance: { next: 'write', seq: [['write0', 0.4], ['look', 1.2], ['write0', 0.3]] },                 // 偶尔抬眼看一下队伍
    notice: { next: 'hold', seq: [['write1', 0.3], ['write0', 0.62], ['look', 0.1]] },                 // 有人站到桌前：先把这一笔写完，再抬头
    hold: { loopAt: 0, seq: [['look', 9]] },
    press: { next: 'hold', seq: [['look', 0.35], ['press', 2.6], ['look', 0.3]] },                     // 手按住纸
    stow: { loopAt: 1, seq: [['press', 0.5], ['stow', 9]] },                                           // 收起铅笔，等你先说
    pencil: { next: 'stow', seq: [['look', 0.5], ['write0', 0.45], ['write1', 0.26], ['write0', 0.26], ['write1', 0.26], ['write0', 0.26], ['write1', 0.3], ['write0', 0.6]] }
  },
  maeve: {
    busy: { loopAt: 0, seq: [['pin0', 1.9], ['pin1', 0.9], ['pin0', 1.3], ['pin1', 1.6]] },             // 对着灯转着看旧轴销
    notice: { next: 'clear', seq: [['pin0', 0.25], ['greet', 0.8]] },
    clear: { next: 'invite', seq: [['sweep0', 0.22], ['sweep1', 0.5], ['sweep0', 0.18]] },              // 把桌上的东西往边上拢
    invite: { next: 'wait', seq: [['invite', 1.9]] },
    wait: { loopAt: 0, seq: [['greet', 9]] },
    show: { next: 'wait', seq: [['pin0', 1.4], ['pin1', 1.2], ['pin0', 0.6]] }
  }
};
export function createActor(set, first) {
  let state = first, i = 0, left = set[first].seq[0][1], since = 0;
  const go = (n) => { state = n; i = 0; left = set[n].seq[0][1]; since = 0; };
  return {
    get state() { return state; }, get frame() { return set[state].seq[i][0]; }, get since() { return since; }, go,
    step(dt) { since += dt; left -= dt; while (left <= 0) { const S = set[state]; if (++i >= S.seq.length) { if (S.next) { const over = left; go(S.next); left += over; continue; } i = S.loopAt || 0; } left += S.seq[i][1]; } }
  };
}
