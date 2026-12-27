// 屋里的地面判断和滑步，纯函数：游戏、离线检查、录屏共用
export const inside = (Q, x, y) => { let r = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [a, b] = Q[i], [c, d] = Q[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) r = !r; } return r; };
export const onRoom = (room, x, y) => room.floor.some((q) => inside(q, x, y)) && !room.block.some((q) => inside(q, x, y));
export function slideRoom(room, x, y, dx, dy) {
  if (!onRoom(room, x, y)) return nearest(room, x, y);
  if (onRoom(room, x + dx, y + dy)) return [x + dx, y + dy];
  for (const a of [0.45, -0.45, 0.9, -0.9, 1.3, -1.3]) { const c = Math.cos(a), s = Math.sin(a), nx = x + (dx * c - dy * s) * c, ny = y + (dx * s + dy * c) * c; if (onRoom(room, nx, ny)) return [nx, ny]; }
  return [x, y];
}
export function nearest(room, x, y) { for (let r = 2; r < 120; r += 2) for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r; if (onRoom(room, nx, ny)) return [nx, ny]; } return [...room.points.entry.at]; }
// 地面上的「真实」步长：画面里往上下走，一个像素顶 1/0.86 个，和步态、手感用同一把尺
export const metric = (dx, dy) => Math.hypot(dx, dy / 0.86);
export const DOOR_REACH = 34;
// 过门的路线：从 a 出发依次经过 pts。出门时可以沿 stretch 方向多走一点，让落地那一刻正好是并脚的一帧
export function doorPath(a, pts, stretch, phase, stride = 64) {
  const L = [a, ...pts].filter((p, i, q) => !i || metric(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) > 0.5); let len = 0; for (let i = 1; i < L.length; i++) len += metric(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
  if (stretch && phase != null) { const e = L[L.length - 1], q = ((phase + len / stride - 0.25) % 0.5 + 0.5) % 0.5, more = q < 1e-4 ? 0 : (0.5 - q) * stride, d = metric(stretch[0] - e[0], stretch[1] - e[1]); L.push([e[0] + (stretch[0] - e[0]) * more / d, e[1] + (stretch[1] - e[1]) * more / d]); len += more; }
  return { len, at(d) { let r = Math.max(0, Math.min(len, d)); for (let i = 1; i < L.length; i++) { const [p, q] = [L[i - 1], L[i]], m = metric(q[0] - p[0], q[1] - p[1]); if (r <= m || i === L.length - 1) { const u = m ? Math.min(1, r / m) : 1; return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; } r -= m; } return [...L[0]]; } };
}
