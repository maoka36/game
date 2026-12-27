// 把 market.json 接到第六轮的街区数据上：老数组原地加长，老函数只在 x > 1870 的新地盘上改口。纯函数，网页和离线检查共用。
export function extend(base, M, { alt = false } = {}) {
  const { FLOOR, BLOCK, SPOTS, FOLK, LIGHTS, EDGE, SMOKE } = base, LANE = FLOOR.front.at(-1);
  const props = M.props.map((p) => ({ ...p, ...(alt && M.altProps[p.id]) }));
  LANE.splice(0, LANE.length, ...M.lane);                                   // 后巷那块地换成接着市场的一整块，front / back 共用同一个数组
  BLOCK.both.push(...props.map((p) => p.solid));
  SPOTS.push(...M.spots.map((q) => ({ ...q }))); FOLK.push(...M.folk.map((q) => ({ ...q }))); SMOKE.push(...M.smoke);
  LIGHTS.push(...M.lights, ...props.filter((p) => M.lampLight[p.kit]).map((p) => { const [x, y, r, c, a] = M.lampLight[p.kit]; return [p.at[0] + x, p.at[1] + y, r, c, a]; }));
  const old = EDGE.findIndex((q) => q.text === '巷子那头还没画'); if (old >= 0) EDGE.splice(old, 1);
  const east = (x, y) => (x - 950) * Math.cos(Math.PI / 10) + ((384 - y) / 0.5) * Math.sin(Math.PI / 10), south = EDGE.find((q) => q.text === '南边的街区还没画'), over = south.over; south.over = (s, x, y) => over(s, x, y) && !(x > 1560 && east(x, y) > 1286);
  for (const q of M.edges) EDGE.push({ dir: q.dir, text: q.text, over: (s, x, y) => x > 2112 && east(x, y) > q.east });
  const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t)), R = M.bounds.right;
  return {
    props, east,
    sideOf: (side, x, y) => (x > 1870 ? 'front' : base.sideOf(side, x, y)),
    camLimit(side, x, y, vw, vh) {
      const [cx0, cy0] = base.camLimit(side, x, y, vw, vh); if (x + vw / 2 <= 2112) return [cx0, cy0];   // 老地盘一个像素都不变
      const cx = Math.max(0, Math.min(R - vw, x - vw / 2)), top = mix(-200, -348, (cx + vw - 2112) / 260), low = mix(800, M.bounds.bottom, (cx + vw - 2112) / 60); return [cx, Math.max(top, Math.min(low - vh, y))];
    },
    zone: (side, x, y) => (x <= 2010 ? base.zone(side, x, y) : x < 2310 ? '面包房门前' : x > 2620 && y < 130 ? '铜壶酒馆门前' : '商业街')
  };
}
