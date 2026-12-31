// The prologue and the walkable street share one opening and one occlusion mask.
const DOORWAY = [[113,232],[179,220],[179,327],[113,341]];
const lerp = (a,b,t) => a+(b-a)*t;
// 两扇门往里开：里面是炉火映着的暗处，门板贴在两边只看得到边。k 是开到几成
const edge = u => [Math.round(lerp(DOORWAY[0][1], DOORWAY[1][1], u)), Math.round(lerp(DOORWAY[3][1], DOORWAY[2][1], u))];
export function doorway(g, k) {
  const x0 = DOORWAY[0][0], x1 = DOORWAY[1][0], n = x1 - x0, w = Math.max(4, Math.round(33 * (1 - k * 0.8)));
  if (!doorway.c) {        // 门里一眼看见的：炉口、铁砧、挂着的钳子和一条照亮的地板
    const c = doorway.c = document.createElement('canvas'); c.width = n; c.height = 124; const q = c.getContext('2d'), r = (k, x, y, w, h) => { q.fillStyle = k; q.fillRect(x, y, w, h); };
    r('#33202c', 0, 0, n, 124); q.translate(0, 7); r('#4a2f36', 0, 30, n, 3); r('#241621', 0, 33, n, 2); for (const x of [40, 47, 54]) { r('#5e5a68', x, 35, 2, 15); r('#7d7a88', x, 35, 1, 15); r('#5e5a68', x - 1, 50, 4, 3); }
    r('#4d3b40', 6, 38, 27, 46); r('#665056', 6, 38, 27, 3); for (const [x, y] of [[8, 47], [18, 45], [27, 48], [7, 62], [28, 64]]) r('#3a2a30', x, y, 5, 1); r('#1d0f14', 11, 53, 17, 27); r('#c4481e', 12, 60, 15, 20); r('#ff8a2c', 14, 64, 11, 16); r('#ffc858', 16, 69, 7, 11); r('#fff2b8', 18, 74, 3, 6);
    r('#54332c', 0, 84, n, 34); for (const y of [90, 98, 108]) r('#3d241f', 0, y, n, 1); r('#8a5230', 8, 85, 26, 5); r('#a3623a', 5, 91, 36, 7); r('#96582f', 3, 99, 46, 9); r('#7d4a30', 0, 109, 56, 9);
    r('#18101a', 40, 66, 20, 6); r('#18101a', 37, 67, 4, 3); r('#18101a', 45, 72, 10, 5); r('#2a1a1e', 43, 77, 14, 12); r('#8d8796', 41, 66, 17, 1); r('#c4703c', 40, 67, 1, 4); r('#6b3d28', 43, 78, 2, 11);
  }
  for (let i = 0; i < n; i++) { const [a, b] = edge(i / n); g.fillStyle = '#3a1f22'; g.fillRect(x0 + i, a, 1, b - a); if (doorway.c) g.drawImage(doorway.c, i, 0, 1, b - a, x0 + i, a, 1, b - a); }
  for (const s of [0, 1]) for (let i = 0; i < w; i++) { const x = s ? x1 - 1 - i : x0 + i, u = (x - x0) / n, v = i / w, [a, b] = edge(u), in_ = Math.round(v * 7 * k); g.fillStyle = v > 0.94 || i === 0 ? '#1f1018' : v < 0.2 ? '#7a4a36' : s ? '#4c2c26' : '#5a3428'; g.fillRect(x, a + in_, 1, b - a - in_ * 2); if (!s && k < 0.6 && v > 0.2 && v < 0.8) { g.fillStyle = '#d8763a'; g.fillRect(x, a + in_ + 12, 1, 44); } if (v > 0.72 && v < 0.9) { g.fillStyle = '#9aa4b2'; g.fillRect(x, a + 52, 1, 4); } }
}

// The open leaves still occupy seven columns at each edge. Keep the whole
// apron visible below the sloping step (not a rectangular clip at the ankles).
export function indoors(g) {
  g.beginPath();
  g.moveTo(120,231); g.lineTo(172,222);
  g.lineTo(172,329); g.lineTo(206,322);
  g.lineTo(206,420); g.lineTo(90,420);
  g.lineTo(90,346); g.lineTo(120,340); g.closePath();
}
