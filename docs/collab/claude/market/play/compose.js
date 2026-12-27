// 开场时在内存里拼一次：老街最东一段 + 市场底图 + 可搬动的件；老遮挡图集 + 新遮挡；老路人 + 市场的人。
// 仓库里因此没有第二份旧图。拼好的图以 data URL 交给第六轮的程序，它照旧当普通图片用。
import f5 from '../../royal/play/art/front5.png?inline'; import occOld from '../../royal/play/art/occ.png?inline'; import sceneOld from '../../royal/play/art/scene.json'; import folkOld from '../../royal/play/art/folk.png?inline'; import folkMetaOld from '../../royal/play/art/folk.json';
import street from './art/street.png?inline'; import propsPng from './art/props.png?inline'; import P from './art/props.json'; import townPng from './art/town.png?inline'; import town from './art/town.json';
import M from '../market.json'; import { MORE } from './scene.js';
const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }), canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
const t0 = performance.now(), broken = new URLSearchParams(location.search).get('broken'), [a, b, c, d, e, f] = await Promise.all([f5, broken === 'street' ? 'data:,' : street, occOld, propsPng, folkOld, townPng].map(load));
const X0 = 1760, Y0 = -352, [F, g] = canvas(M.bounds.right - X0, 1152); g.drawImage(a, 0, 0);
if (b) { g.drawImage(b, M.patch.x - X0, M.patch.y - Y0); } else { g.fillStyle = '#4b4a62'; g.fillRect(352, 0, F.width, 1152); g.fillStyle = '#7f7c90'; g.beginPath(); M.lane.forEach(([x, y]) => g.lineTo(x - X0, y - Y0)); g.fill(); g.fillStyle = '#4b4a62'; }   // 底图坏了：留一块素地面，照样能走回去
const S = [...MORE.props].sort((p, q) => p.base[0][1] - q.base[0][1]);
for (const p of S) { g.save(); g.fillStyle = 'rgba(22,14,44,.34)'; g.beginPath(); const [cx, cy] = p.at; p.solid.forEach(([x, y]) => g.lineTo(x - X0 + 5 + (cx - x) * 0.2, y - Y0 + 2 + (cy - y) * 0.2)); g.fill(); g.restore(); }
for (const p of S) { const q = P[p.kit]; if (d) g.drawImage(d, q.x, q.y, q.w, q.h, Math.round(p.at[0]) - q.ax - X0, Math.round(p.at[1]) - q.ay - Y0, q.w, q.h); }
export const front5 = F.toDataURL();
// 遮挡：每种件一张小图，多处共用；矮墙直接从底图上剪
const kinds = Object.keys(P), H0 = c.height, W0 = c.width; let x = 0, y = H0 + 1, rh = 0; const at = {}, cut = [];
for (const k of kinds.sort((m, n) => P[n].h - P[m].h)) { const q = P[k]; if (x + q.w > W0) { x = 0; y += rh + 1; rh = 0; } at[k] = [x, y]; x += q.w + 1; rh = Math.max(rh, q.h); }
y += rh + 1; for (const w of M.walls) { const xs = w.clip.map((p) => p[0]), ys = w.clip.map((p) => p[1]), wx = Math.floor(Math.min(...xs)) - 6, wy = Math.floor(Math.min(...ys)) - 24, ww = Math.ceil(Math.max(...xs)) - wx + 6, wh = Math.ceil(Math.max(...ys)) - wy + 4; cut.push({ w, wx, wy, ww, wh, sy: y }); y += wh + 1; }
const [O, o] = canvas(W0, y); o.drawImage(c, 0, 0); if (d) for (const k of kinds) { const q = P[k]; o.drawImage(d, q.x, q.y, q.w, q.h, ...at[k], q.w, q.h); }
if (b) for (const q of cut) { o.save(); o.beginPath(); q.w.clip.forEach(([u, v]) => o.lineTo(u - q.wx, v - q.wy + q.sy)); o.closePath(); for (const [u, v, r, h] of q.w.balls || []) o.rect(u - r / 2 - q.wx, v - h + 6 - q.wy + q.sy, r, h); o.clip(); o.drawImage(b, q.wx - M.patch.x, q.wy - M.patch.y, q.ww, q.wh, 0, q.sy, q.ww, q.wh); o.restore(); }
export const occ = O.toDataURL();
const SEE = { fruit: 1, pots: 1 };   // 大件：掌柜走到后面时透出一点人影。第六轮只认 house-west 这个名字，所以借用它
export const scene = { ...sceneOld, occ: [...sceneOld.occ, ...S.map((p) => { const q = P[p.kit]; return { key: SEE[p.kit] ? 'house-west' : p.id, state: 'both', x: Math.round(p.at[0]) - q.ax, y: Math.round(p.at[1]) - q.ay, w: q.w, h: q.h, base: p.base, sx: at[p.kit][0], sy: at[p.kit][1] }; }), ...cut.map((q) => ({ key: q.w.key, state: 'both', x: q.wx, y: q.wy, w: q.ww, h: q.wh, base: q.w.base, sx: 0, sy: q.sy }))] };
const [T, t] = canvas(Math.max(e.width, f.width), e.height + 1 + f.height); t.drawImage(e, 0, 0); t.drawImage(f, 0, e.height + 1); export const folk = T.toDataURL();
export const folkMeta = { ...folkMetaOld, ...Object.fromEntries(Object.entries(town).map(([k, q]) => [k, { ...q, y: q.y + e.height + 1 }])), eileen: { x: 0, y: 0, w: 1, h: 1, ax: 0, ay: 114, waist: 1, face: 1 } };
export const cost = { ms: Math.round(performance.now() - t0), front: F.width * F.height * 4, occ: O.width * O.height * 4 }; for (const q of [F, O, T]) q.width = q.height = 1;   // 画布用完就放掉
