// 停步检查：node pixel/test-stop.mjs [图集目录] [街区脚本]。1 侧面站定时两脚是并着的  2 同伴跟着慢走时脚跟得上路  3 停下后 0.35 秒内收好脚
import { readFileSync } from 'node:fs'; import { inflateSync } from 'node:zlib'; import { createGait } from './motion.js';
const here = new URL('.', import.meta.url).pathname, art = process.argv[2] || here + 'art', street = process.argv[3] || here + '../royal/play/pixel-district.js'; let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log(ok ? '通过' : '不通过', t); };
function alpha(file) {   // 只读这份 8 位索引图：0 号色是透明
  const b = readFileSync(file); let i = 8, w, h, d = []; while (i < b.length) { const n = b.readUInt32BE(i), k = b.toString('latin1', i + 4, i + 8), q = b.subarray(i + 8, i + 8 + n); if (k === 'IHDR') { w = q.readUInt32BE(0); h = q.readUInt32BE(4); if (q[8] !== 8 || q[9] !== 3) throw new Error('不是 8 位索引图'); } if (k === 'IDAT') d.push(q); i += n + 12; }
  const r = inflateSync(Buffer.concat(d)), o = new Uint8Array(w * h); for (let y = 0; y < h; y++) { const f = r[y * (w + 1)]; for (let x = 0; x < w; x++) { const a = x ? o[y * w + x - 1] : 0, u = y ? o[(y - 1) * w + x] : 0, c = x && y ? o[(y - 1) * w + x - 1] : 0, p = a + u - c, A = Math.abs(p - a), B = Math.abs(p - u), C = Math.abs(p - c); o[y * w + x] = r[y * (w + 1) + 1 + x] + [0, a, u, (a + u) >> 1, A <= B && A <= C ? a : B <= C ? u : c][f]; } }
  return (x, y) => o[y * w + x] > 0;
}
const M = JSON.parse(readFileSync(art + '/people.json')), on = alpha(art + '/people.png');
const feet = (f) => { let a = 999, b = 0; for (let y = f.y + f.ay - 6; y < Math.min(f.y + f.h, f.y + f.ay + 3); y++) for (let x = f.x; x < f.x + f.w; x++) if (on(x, y)) { a = Math.min(a, x); b = Math.max(b, x); } return b - a + 1; };
for (const n of Object.keys(M).filter((k) => /_side$/.test(k) && M[k + 0])) { const w = []; for (let i = 0; M[n + i]; i++) w.push(feet(M[n + i])); const s = feet(M[n]); say(s <= Math.min(...w) + 6, `${n} 站定脚宽 ${s}，迈步时 ${Math.min(...w)}–${Math.max(...w)}`); }
const src = readFileSync(street, 'utf8').match(/function createFollower[\s\S]*?\n}\n/)[0], createFollower = new Function('createGait', src + 'return createFollower')(createGait);
for (const [who, st, gap] of [['布兰', 62, 54], ['莉雅', 58, 96]]) for (const v of [168, 90, 40]) for (const fps of [30, 60, 120]) {
  const f = createFollower(st, gap), T = [[0, 0]], dt = 1 / fps; let x = 0, road = 0, step = 0, t = 0; f.start(-40, 0);
  for (let k = 0; k < fps * 7; k++) { x += v * dt; if (x - T.at(-1)[0] > 4) { T.push([x, 0]); if (T.length > 90) T.shift(); } const p = f.gait.pose.phase, a = f.x; f.step(dt, T); if (k > fps * 2) { road += (f.x - a) / st; let q = f.gait.pose.phase - p; if (q < -0.5) q += 1; step += q; } }
  while (f.gait.pose.walking && t < 3) { f.step(dt, T); t += dt; } say(Math.abs(step - road) < 0.7 && t < 0.35, `${who} 速度 ${v}、${fps} 帧：该走 ${road.toFixed(1)} 步，走了 ${step.toFixed(1)} 步，停下 ${t.toFixed(2)} 秒收脚`);
}
console.log(bad ? `${bad} 项不通过` : '全部通过'); process.exit(bad ? 1 : 0);
