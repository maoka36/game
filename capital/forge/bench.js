// The forge bench. Every sword in the game is made here, the first and the hundredth.
// craft-rules.js decides what a gesture does. This file draws it, sounds it and says one thing.
import * as C from '../../docs/collab/gemini/world/src/craft-rules.js';
import { createStage } from './stage.js';
import { snd } from './sound.js';
import { HANDLES, hiltOf, steelAt, GRADES, swordPicture, bladeScale } from './blade.js';
import { INK, clamp, ease, hash, heatColor, layer, lerp, rect } from './pixels.js';

const FOLD_AT = 30, DUNK_AT = 34;
const BRICK = ['#38222b', '#432a33', '#3e262f', '#50343c'];

export function openBench({ craft: c, metrics, order = null, client = null, first = false, lesson = '', identity = null, save, commit, done, exit = null }) {
  const st = createStage({ label: '锻造台', onExit: exit && (() => { st.close(); exit(); }) });
  const { ps } = st, prof = C.profileOf(c), grip = prof.grip;
  let mode = c.stage, age = 0, note = null, voice = null, geo, wall, melt, bar, blobs = [], seen = 0;
  let disp = { w: [...c.w], len: C.lengthOf(c), heat: c.heat }, hit = null, folding = 0, flare = 0, burn = null, last = null, item = null;
  let wind = 0, blowing = false, wiped = new Set(), sword = null, press = 0, rivets = [0, 0], side = 0, cam = 0, struck = 0, quenched = null;
  const tech = () => C.shapeOf(c, metrics);
  const keep = () => save?.(c);
  const spare = () => (order?.minWeight ? C.weightOf(c) - order.minWeight : 9);

  /* ---------- words: one prompt, sometimes a remark from the client ---------- */
  const MOOD = { calm: 'calm', watch: { brow: 'calm', eyes: 'down', mouth: 'press' }, worry: { brow: 'knit', eyes: 'wide', mouth: 'press' }, wince: { brow: 'grit', eyes: 'shut', mouth: 'grit' }, glad: { brow: 'up', eyes: 'calm', mouth: 'corner' }, joy: { brow: 'grin', eyes: 'calm', mouth: 'grin' } };
  const simple = m => (client?.who === 'bran' ? MOOD[m] : m === 'glad' || m === 'joy' ? 'smile' : 'calm');
  let mood = 'watch';
  const feel = (m, ticks = 80) => { mood = m; feelFor = ticks; };
  let feelFor = 0;
  const remark = (text, m = 'glad') => { if (!client?.lines) return; voice = { text, till: st.tick + 105 }; feel(m, 105); };
  const tell = (text, ticks = 90) => { note = { text, till: st.tick + ticks }; };
  const heatChip = () => `<span class="chip" style="background:${heatColor(c.heat)}"></span>${C.heatWord(c.heat)}`;
  const weightText = () => { const w = C.weightOf(c), low = order?.minWeight, high = order?.maxWeight, bad = (low && w < low) || (high && w > high); return `重 <i class="${bad ? 'bad' : ''}">${w.toFixed(1)}</i>${low ? `　要 ${low} 到 ${high}` : high ? `　要 ${high} 以内` : ''}`; };

  function prompt() {
    if (mode === 'smelt') {
      const black = c.up.filter(k => !k).length + c.deep.filter(k => !k).length;
      if (blowing && !c.deep.length) return '没渣了，再吹只烧铁';
      if (c.took < (first ? 2 : 1)) return '把浮渣拨出锅沿';
      if (c.up.length) return black ? '接着拨，拨不净会留黑点' : '灰渣里裹着好铁，留点也行';
      if (c.deep.length) return '按住风箱，吹出底下的渣';
      return '干净了，倒吧';
    }
    if (mode === 'pour') return '铁水入模';
    if (mode === 'hammer') return C.hammerHint(c, tech()).text;
    if (mode === 'clay') return C.clayDone(c) ? '抹满了。往下拖，入水' : '贴着剑脊往上抹。越宽越韧';
    if (mode === 'quench') return c.quench.boil ? '太烫，水炸开了' : '听这一声';
    if (mode === 'wipe') return '把焦泥擦掉';
    if (mode === 'hone') return c.hone ? '两边都磨亮。发蓝就是过了' : '按着磨石，沿刃口推';
    if (mode === 'grip') return c.grip === 'leather' ? '拉着皮条，左右绕过去' : c.grip === 'wood' ? '两颗铆钉，各敲一下' : client?.who === 'bran' && first ? '有皮子吗？下雨天，手滑' : '柄用什么';
    if (mode === 'name') return '这炉，记谁的名字';
    if (mode === 'stamp') return '按住钢印，压到底再松';
    return '';
  }
  function talk() {
    if (feelFor > 0) feelFor -= 1; else mood = mode === 'done' ? 'joy' : 'watch';
    const face = client && { who: client.who, face: simple(mood) };
    if (voice && st.tick < voice.till) return st.say(voice.text, client.name, face);
    voice = null;
    if (mode === 'done') return st.say(item?.customName || item?.patternName || '', '出炉', face);
    if (note && st.tick < note.till) return st.say(note.text, '', face);
    note = null;
    const asks = mode === 'grip' && !c.grip && client?.who === 'bran' && first;
    st.say(prompt(), asks ? client.name : '', face);
  }

  /* ---------- buttons ---------- */
  function ui() {
    const t = tech(), acts = [];
    if (mode === 'smelt') acts.push({ id: 'fb-pour', text: C.slagLeft(c) ? '倒出来，剩下的不管了' : '倒出来', kind: C.slagLeft(c) && c.took < 3 ? 'btn-wood' : 'btn-gold', run: pour });
    if (mode === 'hammer') {
      acts.push({ id: 'fb-reheat', text: c.heat > 0.9 ? '回炉' : `回炉　重 -${Math.min(0.2, C.MAX_LOSS - c.loss).toFixed(1)}`, off: c.heat > 0.9, kind: c.heat < 0.25 && !t.formed ? 'btn-gold' : 'btn-wood', run: reheat });
      if (c.cracks.length || c.folds) acts.push({ id: 'fb-fold', text: '对折', off: c.heat < 0.3, kind: c.cracks.length ? 'btn-gold' : 'btn-wood', run: fold });
      if (t.formed && c.canClay) acts.push({ id: 'fb-clay', text: '抹河泥', kind: 'btn-teal', run: () => go('clay') });
      if (t.formed) acts.push({ id: 'fb-dunk', text: '入水', kind: t.fit >= 88 && c.heat <= C.BOIL ? 'btn-gold' : 'btn-wood', run: dunk });
    }
    if (mode === 'clay') acts.push({ id: 'fb-clay-off', text: c.clay ? '擦掉重抹' : '不抹了', run: () => { if (c.clay) { c.clay = null; last = null; keep(); ui(); } else go('hammer'); } }, { id: 'fb-dunk', text: '入水', kind: 'btn-gold', off: !C.clayDone(c), run: dunk });
    if (mode === 'hone') acts.push({ id: 'fb-honed', text: c.hone ? '磨好了' : '不磨，直接装柄', kind: C.honeScore(c) > 85 ? 'btn-gold' : 'btn-wood', run: () => go('grip') });
    if (mode === 'grip' && !c.grip) for (const [k, text, kind] of [['leather', '缠皮条', 'btn-teal'], ['wood', '夹木柄', 'btn-wood']]) acts.push({ id: `fb-${k}`, text, kind, run: () => { c.grip = k; c.turns = 0; side = 0; keep(); remark(k === 'leather' ? '好，淋了雨也攥得住。' : '木头也行，干了就不滑。', k === 'leather' ? 'glad' : 'calm'); snd.wrap(); ui(); } });
    if (mode === 'grip' && c.grip && !c.turns) acts.push({ id: 'fb-regrip', text: '换一种', run: () => { c.grip = null; ui(); } });
    st.acts(acts);
    st.fact(mode === 'smelt' ? weightText() : mode === 'hammer' || mode === 'clay' ? `${weightText()}${heatChip()}` : '');
    talk();
  }

  /* ---------- geometry and backgrounds ---------- */
  function layout() {
    const f = st.free, w = f.x1 - f.x0, h = f.y1 - f.y0, CX = Math.round((f.x0 + f.x1) / 2);
    const trough = clamp(Math.round(h * 0.09), 16, 30), BY = f.y1 - trough - clamp(Math.round(h * 0.11), 22, 40), room = BY - f.y0 - 12;
    const z = Math.min(room / 236, 1.12), wz = Math.min(z * 1.12, (w * 0.36) / 27);
    geo = { ...f, w, h, CX, BY, z, wz, trough, PR: Math.floor(Math.min(w / 2 - 14, (h - 74) / 2, 84)) };
    geo.PY = f.y0 + geo.PR + 14; geo.bellows = geo.PY + geo.PR + 22;
    melt = layer(geo.PR * 2 + 20, geo.PR * 2 + 20); bar = layer(Math.ceil(30 * wz) * 2 + 24, room + 30);
    wall = document.createElement('canvas'); wall.width = st.W; wall.height = st.H; const g = wall.getContext('2d');
    rect(g, 0, 0, st.W, st.H, BRICK[0]);
    for (let y = 0; y < st.H; y += 14) for (let x = -((y / 14 % 2) * 14); x < st.W; x += 28) { rect(g, x + 1, y + 1, 26, 12, hash(x, y) > 0.5 ? BRICK[1] : BRICK[2]); rect(g, x + 1, y + 1, 26, 1, BRICK[3]); }
    sword = null;
    blobs = blobs.length === c.up.length ? blobs.map(b => ({ ...b, ...spot() })) : c.up.map(kind => blob(kind));
  }
  const spot = () => { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * geo.PR * 0.62; return { x: geo.CX + Math.cos(a) * r, y: geo.PY + Math.sin(a) * r * 0.9 }; };
  const blob = gray => ({ ...spot(), vx: 0, vy: 0, r: (gray ? 6 : 7 + Math.random() * 3.5) * clamp(geo.PR / 70, 0.8, 1.1), gray, id: Math.random() * 99, in: 0 });
  const go = to => { mode = c.stage = to; age = 0; st.ptr = null; last = null; sword = null; keep(); if (to === 'grip' && c.grip && c.turns >= C.TURNS[c.grip]) return gripped(); ui(); };

  /* ---------- crucible ---------- */
  function pour() { if (mode !== 'smelt') return; blowing = false; C.pour(c); mode = 'pour'; age = 0; seen = c.spots.length; keep(); snd.pour(); feel('worry', 40); ui(); }
  function stepSmelt() {
    if (blowing) {
      wind += 1; if (wind % 26 === 1) snd.bellows();
      if (wind % 22 === 16) { if (C.blow(c)) { blobs.push(blob(c.up.at(-1))); snd.bubble(); } keep(); ui(); }
    }
    for (let i = blobs.length - 1; i >= 0; i--) {
      const b = blobs[i]; b.in = Math.min(1, b.in + 0.08);
      const dx = b.x - geo.CX, dy = b.y - geo.PY; b.vx -= dy * 0.0003; b.vy += dx * 0.0003; b.x += b.vx; b.y += b.vy; b.vx *= 0.93; b.vy *= 0.93;
      if (Math.hypot(dx, dy) < geo.PR - 1) continue;
      blobs.splice(i, 1); const kind = C.skim(c, i); snd.scoop(b.gray); ps.burst(b.x, b.y, 12, b.gray ? ['#ffbd48', '#8b7468'] : ['#4a3230', '#f58a26'], 2.4);
      if (kind === 'gray' && c.gray === 1) tell('灰渣带走了一点料');
      keep(); ui();
    }
  }
  function drawSmelt(g) {
    const { CX, PY, PR } = geo, t = st.tick * 0.035, m = PR + 9, hot = blowing ? 1 : 0;
    rect(g, geo.x0, PY + PR - 6, geo.w, st.H, '#271820');
    for (let x = geo.x0; x < geo.x1; x += 6) rect(g, x, PY + PR - 5 + hash(x, 3) * 4, 5, 7, hash(x, st.tick >> 3) > 0.62 - hot * 0.4 ? '#d3521d' : '#5b2a22');
    melt.clear();
    for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) {
      const d = Math.hypot(x, y); if (d > m) continue;
      if (d > PR) { melt.dot(x + m, y + m, d > m - 2 ? INK : x + y < -20 ? '#8a8794' : x + y > 40 ? '#3b3642' : '#5e5a68'); continue; }
      const v = Math.sin(x * 0.07 + t) + Math.sin(y * 0.09 - t * 0.8) + Math.sin((x + y) * 0.05 + t * 0.6) + Math.sin(d * 0.12 - t * 1.5) * 0.6;
      melt.dot(x + m, y + m, heatColor(0.76 + hot * 0.1 + v * 0.055 - (d > PR - 4 ? 0.16 : 0)));
    }
    // Slag still at the bottom shows through as slow dark shapes.
    c.deep.slice(0, 7).forEach((_, i) => { const a = i * 2.4 + t * 0.12, r = PR * 0.5; for (let y = -4; y <= 4; y++) for (let x = -7; x <= 7; x++) if (x * x / 49 + y * y / 16 < 1 && (x + y) % 2) melt.dot(Math.round(m + Math.cos(a) * r + x), Math.round(m + Math.sin(a) * r + y), '#a5331f'); });
    for (const b of blobs) {
      const r = b.r * b.in, n = Math.ceil(r + 1);
      for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) {
        const a = Math.atan2(y, x), e = r * (0.84 + 0.16 * Math.sin(a * 3 + b.id) + 0.08 * Math.sin(a * 7 + b.id * 2)), d = Math.hypot(x, y); if (d >= e) continue;
        melt.dot(Math.round(b.x - CX + m + x), Math.round(b.y - PY + m + y), b.gray ? (d > e - 1.4 ? '#5d4a44' : hash(x + 20, y + (b.id | 0)) > 0.8 ? '#ffbd48' : x + y < 0 ? '#a3897a' : '#85695d') : (d > e - 1.4 ? '#140b0e' : x + y < -r * 0.4 ? '#5a3d3b' : '#2f1f23'));
      }
    }
    g.drawImage(melt.flush(), CX - m, PY - m);
    const p = st.ptr;
    if (p && !blowing) { rect(g, p.x + 2, p.y - 2, 26, 5, INK); rect(g, p.x + 3, p.y - 1, 25, 3, '#8c93a0'); rect(g, p.x - 7, p.y - 6, 11, 12, INK); rect(g, p.x - 6, p.y - 5, 9, 10, '#77808f'); rect(g, p.x - 6, p.y - 5, 9, 2, '#c3ccd6'); }
    const by = geo.bellows, sq = blowing ? Math.abs(Math.sin(wind * 0.13)) * 9 : 0, bw = 42;
    rect(g, CX - 4, PY + PR + 4, 8, by - PY - PR + sq, '#5e5a68');
    rect(g, CX - bw, by + sq, bw * 2, 6, INK); rect(g, CX - bw + 1, by + 1 + sq, bw * 2 - 2, 4, '#b5784b');
    for (let i = 0; i < 4; i++) { const h = (20 - sq) / 4; rect(g, CX - bw + 6 - i % 2 * 2, by + 6 + sq + i * h, bw * 2 - 12 + i % 2 * 4, Math.max(1, h), i % 2 ? '#74452e' : '#4c2a20'); }
    rect(g, CX - bw - 2, by + 26, bw * 2 + 4, 7, INK); rect(g, CX - bw - 1, by + 27, bw * 2 + 2, 5, '#9c6444');
    if (!c.up.length && c.deep.length && st.tick % 50 < 32 && !blowing) { rect(g, CX - 2, by + 10, 4, 8, '#ffd98a'); rect(g, CX - 5, by + 16, 10, 2, '#ffd98a'); rect(g, CX - 3, by + 18, 6, 2, '#ffd98a'); }
    // The very first gesture is shown by an arrow on the nearest slag, never by a paragraph.
    if (first && !c.took && !p && blobs[0] && st.tick % 60 < 40) { const b = blobs[0], dx = b.x - CX, dy = b.y - PY, n = Math.hypot(dx, dy) || 1, k = 10 + (st.tick % 60) * 0.35; for (let i = 0; i < 4; i++) rect(g, b.x + dx / n * (k + i * 5), b.y + dy / n * (k + i * 5), 3, 3, '#fff1cf'); }
  }

  /* ---------- mould ---------- */
  function drawPour(g) {
    const { CX, BY, z, wz } = geo, L = disp.len * z, f = clamp((age - 12) / 48, 0, 1), hw = Math.ceil(27 * wz) + 6;
    rect(g, CX - hw - 4, BY - L - 10, hw * 2 + 8, L + 24, '#4b3f3c'); rect(g, CX - hw - 4, BY - L - 10, hw * 2 + 8, 2, '#77665f'); rect(g, CX - hw, BY - L - 6, hw * 2, L + 16, '#6a5a52');
    for (let y = 0; y < L; y++) { const w = Math.round((c.w[0] - y / L * 2) * wz); rect(g, CX - w - 1, BY - y, w * 2 + 2, 1, '#2f2322'); if (y < L * f) rect(g, CX - w, BY - y, w * 2, 1, heatColor(0.95 - hash(y, 3) * 0.08)); }
    if (f > 0) for (const s of c.spots) { const p = at(s); if (BY - p.y < L * f) { rect(g, p.x - 3, p.y - 2, 7, 5, '#75282a'); rect(g, p.x - 2, p.y - 1, 5, 3, '#170c10'); } }
    if (age < 62) { for (let y = geo.y0; y < BY - L * f; y++) rect(g, CX - 4 + Math.sin(y * 0.1 + age * 0.3) * 1.5, y, 8, 1, heatColor(0.93 + Math.sin(y * 0.3 - age) * 0.06)); if (age % 2) ps.burst(CX, BY - L * f, 2); }
  }
  function poured() {
    snd.clang(true, 1); st.kick(3); go('hammer');
    if (seen) remark(seen > 2 ? '黑点可不少。' : '这两个黑的，是渣？', 'worry'); else remark('干净。我还没见过这么干净的坯。', 'glad');
    if (c.luck) tell('里头有个亮点，轻敲两下试试', 150);
  }

  /* ---------- anvil ---------- */
  const at = s => ({ x: geo.CX + s.u * C.widthAt(disp.w, s.t, grip) * geo.wz * 0.85, y: geo.BY - s.t * disp.len * geo.z });
  function drawAnvil(g) {
    const { CX, BY, x0, x1, y0, y1, trough } = geo, hw = Math.min(Math.ceil(30 * geo.wz) + 26, geo.w / 2 - 4), top = y0 + 4, h = BY - top + 12;
    rect(g, CX - hw - 2, top - 2, hw * 2 + 4, h + 4, INK); rect(g, CX - hw, top, hw * 2, h, '#4c5468'); rect(g, CX - hw, top, hw * 2, 3, '#8e99ad'); rect(g, CX - hw, top, 3, h, '#6d7890');
    for (let i = 0; i < 70; i++) rect(g, CX - hw + 5 + hash(i, 4) * (hw * 2 - 12), top + 8 + hash(i, 5) * (h - 14), 2 + hash(i, 6) * 3, 1, '#59627a');
    drawTrough(g, y1 - trough, x0, x1);
  }
  function drawTrough(g, y, x0, x1) {
    const w = Math.min(x1 - x0 - 8, 190), x = Math.round((x0 + x1 - w) / 2);
    rect(g, x - 2, y - 1, w + 4, st.H, INK); rect(g, x, y + 1, w, st.H, '#74452e'); for (let i = 0; i < w; i += 16) rect(g, x + i, y + 1, 1, st.H, '#432518');
    rect(g, x, y + 13, w, 3, '#8c93a0'); rect(g, x + 4, y + 1, w - 8, 8, '#2e6c80');
    for (let i = 6; i < w - 10; i += 11) rect(g, x + i + Math.sin(st.tick * 0.06 + i) * 2, y + 3 + (i % 2) * 3, 5, 1, '#8fc7d3');
  }
  // The billet: heat, outline, slag, cracks, bright spot and the dotted goal.
  function paintBar({ pull = 0, cool = null, goal = false, skin = null } = {}) {
    const { z, wz } = geo, L = Math.round(disp.len * z), cx = bar.w >> 1, by = bar.h - 16, q = disp.heat;
    bar.clear();
    for (let y = -1; y <= L; y++) {
      let row = y; const t = clamp(y / L, 0, 1), w = y < 0 || y >= L ? 0 : C.widthAt(disp.w, t, grip) * wz, h = Math.max(y >= 0 && y < L ? 1 : 0, Math.round(w));
      if (folding) { const k = ease(1 - folding / 18), mid = L * 0.5; if (y > mid) row = Math.round(mid + (y - mid) * Math.cos(k * Math.PI)); }
      for (let d = -h - 1; d <= h + 1; d++) {
        const out = Math.abs(d) > h, own = !out && skin?.(t, d, h);
        const v = cool ? cool(t, d) : q * 0.9 + 0.06;
        bar.dot(cx + d, by - row, out ? INK : own || heatColor(v - (Math.abs(d) > h - 2 ? 0.1 : 0) + (hash(d >> 1, (y >> 1) + c.light + c.heavy) - 0.5) * 0.1 - (d > h * 0.5 ? 0.05 : 0)));
      }
    }
    const place = s => { const y = s.t * L; return { x: cx + Math.round(s.u * C.widthAt(disp.w, s.t, grip) * wz * 0.85), y: Math.round(by - y) }; };
    if (!folding) {
      const aim = st.ptr && !st.ptr.far && mode === 'hammer';
      for (const s of c.spots) { const p = place(s), r = s.hp > 1 ? 4.6 : 3.2; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const d = Math.hypot(x, y * 1.15); if (d < r + hash(x + 9, y + (s.t * 50 | 0)) * 1.2) bar.dot(p.x + x, p.y + y, d > r - 1 ? (aim ? '#ffd98a' : '#4c2a30') : '#170c10'); } }
      for (const s of c.cracks) { const p = place(s); for (let x = -9; x <= 9; x++) for (const k of [0, 1, 2]) bar.dot(p.x + x, p.y + Math.round(Math.sin(x * 1.3) * 2.4) + k, k === 2 ? '#ffbd48' : '#120709'); }
      if (c.luck && !c.luck.out) { const p = place(c.luck), b = st.tick % 30 < 15 ? 1 : 0; for (let i = -3 - b; i <= 3 + b; i++) { bar.dot(p.x + i, p.y, '#d9fbff'); bar.dot(p.x, p.y + i, '#d9fbff'); } for (let i = 0; i < 9; i++) bar.dot(p.x - 1 + i % 3, p.y - 1 + (i / 3 | 0), '#ffffff'); }
      if (c.luck?.out) { const p = place(c.luck); for (let a = 0; a < 44; a++) for (const r of [5, 10]) { const X = Math.round(Math.cos(a / 7) * r), Y = Math.round(Math.sin(a / 7) * r); if (Math.abs(p.x + X - cx) < C.widthAt(disp.w, clamp((by - p.y - Y) / L, 0, 1), grip) * wz - 1) bar.dot(p.x + X, p.y + Y, '#d9fbff'); } }
    }
    if (goal) { const T = prof.targetW, TL = Math.round(prof.targetLen * (C.weightOf(c) / c.base) * z); for (let y = 0; y < TL; y++) if (y % 5 < 3) { const w = Math.round(C.widthAt(T, y / TL, grip) * wz); bar.dot(cx - w - 1, by - y, '#ffffff'); bar.dot(cx + w + 1, by - y, '#ffffff'); } }
    st.g.drawImage(bar.flush(), geo.CX - cx, geo.BY - by + Math.round(pull));
  }
  function tongs(g, pull) { const { CX, BY } = geo, y = BY + pull; for (const x of [-11, 6]) { rect(g, CX + x, y - 4, 5, 60, INK); rect(g, CX + x + 1, y - 4, 3, 60, '#8c93a0'); } rect(g, CX - 12, y + 8, 24, 5, '#5e5a68'); }
  function drawHammer(g) {
    const p = st.ptr, pull = p && p.far > 8 ? clamp(p.y - p.y0, -14, 50) * 0.8 : 0;
    drawAnvil(g); tongs(g, pull); paintBar({ pull, goal: !folding });
    if (flare > 0) { const { CX, BY } = geo, h = disp.len * geo.z + 20; for (let x = -34; x < 34; x += 3) { const n = h * (0.3 + 0.7 * hash(x, st.tick >> 2)) * Math.min(1, flare / 14); rect(g, CX + x, BY + 10 - n, 3, n, hash(x, st.tick >> 1) > 0.5 ? '#f58a26' : '#ffbd48'); } }
    if (pull > 6) { const y = geo.y1 - geo.trough + 1; rect(g, geo.CX - 60, y, 120, 8, pull > DUNK_AT * 0.8 ? '#8fc7d3' : '#2e6c80'); }
    if (p && p.far < 8 && onBar(p)) {
      // The strike gauge stays above the finger. White means the heavy blow is ready.
      const k = clamp((performance.now() - p.at) / C.HEAVY_MS, 0, 1); for (let a = 0; a < 40 * k; a++) rect(g, p.x0 + Math.cos(a / 6.4 - 1.57) * 17, p.y0 + Math.sin(a / 6.4 - 1.57) * 17, 2, 2, k >= 1 ? '#ffffff' : '#ffd98a');
      if (k >= 1 && !p.rang) { p.rang = true; snd.ready(); }
    }
    drawHit(g);
  }
  function drawHit(g) {
    if (!hit) return; const k = hit.a, L = k < 4 ? 0 : (k - 3) * 5, x = hit.x + 8 + L, y = hit.y - 9 - L, s = hit.heavy ? 1.35 : 1;
    if (k < 14) { rect(g, x + 4, y + 4, 46, 6, INK); rect(g, x + 4, y + 5, 46, 4, '#9a6238'); rect(g, x - 13 * s, y - 6 * s, 20 * s, 24 * s, INK); rect(g, x - 12 * s, y - 5 * s, 18 * s, 22 * s, '#77808f'); rect(g, x - 12 * s, y - 5 * s, 18 * s, 4, '#c3ccd6'); }
    if (k < 3) rect(g, hit.x - 14 * s, hit.y - 7, 28 * s, 14, '#ffffff');
  }
  const onBar = p => { const L = disp.len * geo.z, t = (geo.BY - p.y0) / L; return t > -0.06 && t < 1.08 && Math.abs(p.x0 - geo.CX) < C.widthAt(disp.w, clamp(t, 0, 1), grip) * geo.wz + 18; };
  const SAY = { crack: ['重锤砸在黑点上，裂了', '听着不对。', 'wince'], 'spot-soft': ['松动了，再轻点一下'], 'spot-out': ['黑点挤出来了', '出来了！', 'glad'], 'luck-soft': ['亮点软了，再轻点一下'], 'luck-out': ['亮点化开，剑上会有花纹', '这亮的是什么？', 'glad'], 'luck-lost': ['重锤把亮点砸散了'], thin: ['砸薄了，对折能补厚'] };
  function smash(p, heavy) {
    const L = disp.len * geo.z, t = clamp((geo.BY - p.y0) / L, 0.02, 0.98), u = clamp((p.x0 - geo.CX) / (C.widthAt(disp.w, t, grip) * geo.wz || 1), -1, 1);
    const was = tech().fit, r = C.strike(c, t, u, heavy);
    hit = { x: p.x0, y: p.y0, heavy, a: 0 }; snd.clang(heavy, c.heat); st.kick(heavy ? 5 : 2); ps.burst(p.x0, p.y0, Math.round((heavy ? 26 : 11) * (0.4 + c.heat)));
    if (r === 'crack') snd.crack(); if (r === 'spot-out') ps.burst(p.x0, p.y0, 20, ['#170c10', '#4c2a30', '#f58a26']); if (r === 'luck-out') { snd.ding(); ps.burst(p.x0, p.y0, 30, ['#d9fbff', '#ffffff', '#8fd8ea']); }
    const s = SAY[r]; if (s) { tell(s[0], 110); if (s[1] && client?.who === 'bran') feel(s[2], 90); }
    if (!s && was < 88 && tech().fit >= 88) { snd.ding(); remark('有样子了。', 'glad'); }
    keep(); ui();
  }
  function fold() {
    const had = c.cracks.length, r = C.fold(c); if (r === 'cold') { tell('太冷，折不动。先回炉'); snd.no(); return ui(); }
    folding = 18; snd.swing(true); tell(had ? '裂口焊上了，料少了一点' : r === 'mended' ? '黑点折掉大半，铁也厚了' : '折了一道，更韧，铁也厚了', 120); if (had) remark('哎，合上了！', 'joy'); keep(); ui();
  }
  function reheat() { if (!C.reheat(c)) return; flare = 34; snd.fire(); snd.bellows(); tell('烧亮了，接着敲'); keep(); ui(); }
  function dunk() {
    if (!tech().formed) { snd.no(); tell('还没成形，再收几锤'); feel('worry'); return ui(); }
    if (c.clay && !C.clayDone(c)) return;
    if (mode === 'hammer') c.clay = null;
    C.quenchBlade(c); quenched = c.heat; mode = 'quench'; age = 0; st.ptr = null; keep(); ui();
  }

  /* ---------- water ---------- */
  function drawQuench(g) {
    drawAnvil(g); const drop = ease(age / 14) * 18; tongs(g, drop);
    const lv = lerp(geo.y1 - geo.trough, geo.y0 + 6, ease((age - 4) / 26)), hold = c.clay ? 1 : 0;
    paintBar({ pull: drop, skin: c.clay ? (t, d, h) => (Math.abs(d) <= clayAt(t) * h ? (age < 26 ? '#a35a35' : age < 60 ? '#7f4028' : '#5a4032') : null) : null, cool: (t, d) => { const y = geo.BY - t * disp.len * geo.z, k = clamp((age - 8 - (geo.y1 - y) / geo.h * 16) / (c.clay && Math.abs(d) < clayAt(t) * 20 ? 60 : 38), 0, 1); return (quenched * 0.9 + 0.06) * (1 - k * (0.94 - hold * 0.04)); } });
    g.fillStyle = 'rgba(46,108,128,.45)'; g.fillRect(geo.x0, lv, geo.w, st.H); rect(g, geo.x0, lv, geo.w, 2, '#bfe6ea');
    if (age > 8 && age < 74) { for (let i = 0; i < 2; i++) ps.add({ x: geo.CX - 40 + Math.random() * 80, y: lv + Math.random() * (geo.y1 - lv), vx: (Math.random() - 0.5) * 0.5, vy: -1.2, life: 34, s: 3 + Math.random() * 3 | 0 }); if (age % 15 === 9) snd.hiss(0.22 * (1 - age / 90)); }
    if (c.quench.boil && age === 26) { st.kick(9); snd.crack(); ps.burst(geo.CX, geo.BY - 80, 60, ['#ffffff', '#bfe6ea']); feel('wince', 80); }
  }
  const clayAt = t => { if (!c.clay) return 0; const x = t * (C.CLAY_CELLS - 1), i = Math.floor(x), a = c.clay[i] ?? 0, b = c.clay[i + 1] ?? a; return a + (b - a) * (x - i); };
  function drawClay(g) {
    drawAnvil(g); const p = st.ptr, pull = p?.dunk ? clamp(p.y - p.y0, 0, 50) * 0.8 : 0; tongs(g, pull);
    paintBar({ pull, skin: (t, d, h) => { const i = Math.min(C.CLAY_CELLS - 1, Math.floor(t * C.CLAY_CELLS)); if (c.clay?.[i] == null) return null; const e = clayAt(t) * h; return Math.abs(d) <= e ? (Math.abs(d) > e - 1 ? '#6e4a30' : hash(d, Math.round(t * 200)) > 0.8 ? '#b98a5c' : hash(d, Math.round(t * 200)) > 0.25 ? '#8d6240' : '#7a5238') : null; } });
    // The brush rides above and beside the finger, so the line being drawn stays in view.
    const y = p && !p.dunk ? p.y - 20 : geo.BY - disp.len * geo.z * (0.2 + 0.6 * ((st.tick % 90) / 90)), t = (geo.BY - y) / (disp.len * geo.z);
    if (p ? !p.dunk : !c.clay) { const w = p ? brush(p) * C.widthAt(disp.w, clamp(t, 0, 1), grip) * geo.wz : 9, x = geo.CX + w; rect(g, x - 1, y - 2, 7, 5, INK); rect(g, x, y - 1, 5, 3, '#d9b27a'); rect(g, x + 5, y - 2, 24, 5, INK); rect(g, x + 6, y - 1, 22, 3, '#9a6238'); }
  }
  const brush = p => clamp(Math.abs(p.x - geo.CX) / (C.widthAt(disp.w, clamp((geo.BY - p.y + 20) / (disp.len * geo.z), 0, 1), grip) * geo.wz + 6), 0.16, 0.92);
  function layClay(p, y0) { const L = disp.len * geo.z, a = (geo.BY - y0 + 20) / L, b = (geo.BY - p.y + 20) / L, n = Math.max(1, Math.ceil(Math.abs(b - a) * C.CLAY_CELLS * 1.5)); for (let i = 0; i <= n; i++) { const t = lerp(a, b, i / n); if (t > -0.03 && t < 1.05) C.paintClay(c, clamp(t, 0, 0.999), brush(p)); } if (st.tick % 4 === 0) snd.mud(); }

  /* ---------- steel: wipe, hone, hilt, mark ---------- */
  const bladeLook = () => C.lookOf(c);
  const steelK = () => bladeScale(grip, disp.len * geo.z, { len: disp.len });
  function drawWipe(g) {
    drawAnvil(g); tongs(g, 0); const L = disp.len * geo.z, f = steelAt(bladeLook(), GRADES[Math.min(3, tech().grade)].b, grip, L, geo.wz);
    paintBar({ skin: (t, d, h) => (Math.abs(d) <= clayAt(t) * h + 1 && !wiped.has(cell(t, d)) ? (hash(d, Math.round(t * L)) > 0.7 ? '#7b5a43' : '#5a4032') : f(t, d, h)) });
    if (!st.ptr && !wiped.size && st.tick % 60 < 40) { const y = geo.BY - L * 0.5 + Math.sin(st.tick * 0.2) * 24; rect(g, geo.CX - 8, y - 5, 16, 10, '#d9c8a4'); }
    if (st.ptr) { const p = st.ptr; rect(g, p.x - 9, p.y - 26, 18, 12, INK); rect(g, p.x - 8, p.y - 25, 16, 10, '#d9c8a4'); }
  }
  const cell = (t, d) => Math.round(t * 60) * 100 + Math.round(d / 3) + 50;
  function rub(p) {
    const L = disp.len * geo.z; for (let y = -12; y <= 12; y += 2) for (let x = -12; x <= 12; x += 3) if (x * x + y * y < 150) { const t = (geo.BY - p.y + 18 - y) / L; if (t >= 0 && t <= 1) wiped.add(cell(t, p.x + x - geo.CX)); }
    if (st.tick % 5 === 0) { snd.wipe(); ps.burst(p.x, p.y - 18, 2, ['#7b5a43', '#5a4032'], 1.4); }
    let n = 0, k = 0; for (let t = 0.03; t < 1; t += 0.04) for (let d = -9; d <= 9; d += 3) if (Math.abs(d) < clayAt(t) * C.widthAt(disp.w, t, grip) * geo.wz) { n++; if (wiped.has(cell(t, d))) k++; }
    if (k / (n || 1) > 0.8) { snd.ding(); remark('这道弯是你画的？', 'joy'); go(c.canHone ? 'hone' : 'grip'); if (!client) tell('你画的线，留在刃上了', 120); }
  }
  function drawHone(g) {
    drawAnvil(g); tongs(g, 0); const L = disp.len * geo.z, f = steelAt(bladeLook(), GRADES[Math.min(3, tech().grade)].b, grip, L, geo.wz);
    paintBar({ skin: (t, d, h) => { const v = c.hone?.[d < 0 ? 0 : 1][Math.min(C.HONE_CELLS - 1, Math.floor(t * C.HONE_CELLS))] || 0; if (Math.abs(d) >= h - 2) return v > 1.75 ? '#5b7fd0' : v >= 1 ? '#ffffff' : v > 0.3 ? '#c3ccd6' : '#59627a'; return f(t, d, h); } });
    const p = st.ptr, s = p ? Math.sign(p.x - geo.CX) || 1 : 1, y = p ? clamp(p.y - 16, geo.BY - L, geo.BY) : geo.BY - L * (0.2 + 0.6 * Math.abs(((st.tick % 120) / 60) - 1)), x = geo.CX + s * (C.widthAt(disp.w, clamp((geo.BY - y) / L, 0, 1), grip) * geo.wz + 6);
    if (p || !c.hone) { rect(g, x - 7, y - 13, 14, 26, INK); rect(g, x - 6, y - 12, 12, 24, '#8b7a68'); rect(g, x - 6, y - 12, 3, 24, '#b5a48e'); }
  }
  function grind(p) {
    const L = disp.len * geo.z, y = p.y - 16, t = (geo.BY - y) / L; if (t < 0 || t > 1 || Math.abs(p.y - (p.gy ?? p.y0)) < L / C.HONE_CELLS * 0.6) return; p.gy = p.y;
    const v = C.honeAt(c, p.x < geo.CX ? 0 : 1, t), x = geo.CX + Math.sign(p.x - geo.CX) * C.widthAt(disp.w, t, grip) * geo.wz; snd.stone(); ps.burst(x, y, v > 1.75 ? 14 : 4, v > 1.75 ? ['#5b7fd0', '#ffffff'] : undefined, 2); if (v > 1.75) tell('磨过了，刃口发蓝'); ui();
  }
  function bigSword(L, turns, mark, handle = c.grip || 'wood') { const key = [L, turns, mark, handle, item?.grade].join(); if (sword?.key !== key) sword = { key, ...swordPicture({ grade: item?.grade ?? Math.min(3, tech().grade), grip, handle, look: item?.look || bladeLook(), L, mark, turns }, true) }; return sword; }
  // Camera: the hilt first, then the root of the blade where the mark goes.
  function drawHilt(g) {
    const L = Math.round(clamp(geo.h * 0.95, 150, 250)), s = L / 78, H = hiltOf(grip, s), mid = (geo.y0 + geo.y1) / 2;
    cam += ((mode === 'grip' ? mid - (H.guard + H.grip / 2) : mid + L * 0.07) - cam) * (cam ? 0.14 : 1); const gy = Math.round(cam);
    rect(g, geo.x0, geo.y0, geo.w, st.H, '#5b3524'); for (let y = 0; y < st.H; y += 26) rect(g, geo.x0, y, geo.w, 1, '#432518'); for (let i = 0; i < 40; i++) rect(g, geo.x0 + hash(i, 8) * geo.w, hash(i, 9) * st.H, 8 + hash(i, 7) * 14, 1, '#6b4230');
    const full = c.turns / (C.TURNS[c.grip] || 1), pic = bigSword(L, c.grip === 'leather' ? full : c.grip ? 1 : 0, mode === 'stamped');
    rect(g, geo.CX - 10, gy - L, 26, L, '#40241a'); g.drawImage(pic.canvas, geo.CX - pic.ax, gy - pic.ay);
    const y0 = gy + H.guard, y1 = y0 + H.grip;
    if (mode === 'grip' && c.grip === 'leather') {
      const p = st.ptr, y = y1 - H.grip * full, T = HANDLES.leather, tx = p ? p.x : geo.CX + Math.cos(st.tick * 0.06) * 46, ty = p ? p.y : y + 6;
      const n = Math.max(1, Math.round(Math.hypot(tx - geo.CX, ty - y))); for (let i = 0; i < n; i++) { const X = lerp(geo.CX, tx, i / n), Y = lerp(y, ty, i / n) + Math.sin(i / n * 3.1) * 5; rect(g, X - 3, Y - 3, 7, 7, INK); } for (let i = 0; i < n; i++) { const X = lerp(geo.CX, tx, i / n), Y = lerp(y, ty, i / n) + Math.sin(i / n * 3.1) * 5; rect(g, X - 2, Y - 2, 5, 5, i % 9 < 2 ? T[2] : T[1]); }
    }
    if (mode === 'grip' && c.grip === 'wood') rivetSpots(y0, y1).forEach((r, i) => { const on = rivets[i], b = !on && st.tick % 40 < 24; rect(g, r.x - 5, r.y - 5, 10, 10, INK); rect(g, r.x - 4, r.y - 4, 8, 8, on ? '#c9cdd4' : b ? '#ffd75e' : '#8c6a2c'); if (on) rect(g, r.x - 4, r.y - 4, 8, 2, '#ffffff'); });
    if (mode === 'stamp') {
      const y = gy - L * 0.075, k = ease(press), up = 58 - 46 * k, x = geo.CX;
      if (st.tick % 40 < 26 && !st.ptr) for (const d of [-1, 1]) rect(g, x + d * 17 - 2, y - 2, 5, 5, '#ffd75e');
      rect(g, x - 9, y - up - 62, 18, 66, INK); rect(g, x - 8, y - up - 61, 16, 60, '#5e5a68'); rect(g, x - 8, y - up - 61, 4, 60, '#8a8794'); rect(g, x - 11, y - up - 6, 22, 10, INK); rect(g, x - 10, y - up - 5, 20, 8, heatColor(0.45 + 0.4 * k));
      for (let i = 0; i < 40 * press; i++) rect(g, x + Math.cos(i / 6.4 - 1.57) * 26, y + Math.sin(i / 6.4 - 1.57) * 26, 2, 2, press >= 1 ? '#ffffff' : '#ffd98a');
    }
    drawHit(g);
  }
  const rivetSpots = (y0, y1) => [0.27, 0.75].map(k => ({ x: geo.CX, y: lerp(y0, y1, k) }));
  function gripped() { if (mode !== 'grip') return; snd.ding(); c.stage = 'stamp'; mode = identity?.needed() ? 'name' : 'stamp'; age = 0; press = 0; keep(); if (mode === 'name') askName(); ui(); }
  function askName() {
    const box = document.createElement('div'); let page = 0;
    const paint = () => {
      const now = identity.get(), pool = identity.names(now.gender);
      box.innerHTML = `<div class="fb-id-pics">${[0, 1].map(k => `<button type="button" data-g="${k}" aria-pressed="${now.gender === k}" aria-label="${k ? '女铁匠' : '男铁匠'}"><canvas width="48" height="48"></canvas></button>`).join('')}</div><div class="fb-id-names">${pool.slice(page * 7, page * 7 + 7).map(n => `<button type="button" data-n="${n}" aria-pressed="${n === now.name}">${n}</button>`).join('')}<button type="button" class="more">换一批</button></div>`;
      box.querySelectorAll('[data-g]').forEach((b, k) => { import('./people.js').then(m => m.facePicture(b.firstElementChild.getContext('2d'), k ? 'ella' : 'ryan', 'smile', 48)); b.onclick = () => { page = 0; identity.set({ gender: k }); paint(); }; });
      box.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => { identity.set({ name: b.dataset.n }); paint(); }; });
      box.querySelector('.more').onclick = () => { page = (page + 1) % Math.ceil(pool.length / 7); paint(); };
      st.acts([{ id: 'fb-name', text: `刻「${now.name}」`, kind: 'btn-gold', run: () => { identity.done(); st.panel(null); mode = 'stamp'; age = 0; ui(); } }]);
    };
    st.panel(box); paint();
  }
  function stamp() {
    const r = commit(c); if (!r?.ok) { snd.no(); tell(r?.reason === 'insufficient_materials' ? '料不够了，先回台面补' : '没能存下，再压一次', 200); press = 0; return ui(); }
    item = r.item; mode = 'stamped'; age = 0; struck = st.tick; st.kick(8); snd.thud(); snd.clang(true, 0.4); ps.burst(geo.CX, cam - 14, 34); ui();
  }
  function reveal() {
    mode = 'done'; age = 0; ui(); feel('joy', 200);
    const box = document.createElement('div'), t = item.technique || {}; box.className = 'fb-done';
    box.innerHTML = `<dl><div><dt>重</dt><dd>${item.weight}</dd></div><div><dt>利</dt><dd>${Math.round(item.sharpness)}</dd></div><div><dt>韧</dt><dd>${Math.round(item.toughness)}</dd></div></dl>${(item.history || []).map(l => `<p>${l}</p>`).join('')}`;
    if (t.durability) box.title = `耐久 ${t.durability}`; st.panel(box);
    st.acts([{ id: 'fb-done', text: client && first ? `递给${client.name}` : '收下', kind: 'btn-gold', run: () => { st.close(); done(item); } }]); st.relayout();
  }
  function drawReveal(g) {
    const f = st.free, CX = Math.round((f.x0 + f.x1) / 2), h = f.y1 - f.y0, L = Math.round(clamp((h - 14) / (grip === 'two' ? 1.62 : 1.5), 70, 210)), H = hiltOf(grip, L / 78), tail = H.guard + H.grip + H.pommel * 2, pic = bigSword(L, 1, true);
    const y = Math.round(f.y0 + (h - L - tail) / 2 + L + (1 - ease(age / 26)) * h * 0.7), cy = f.y0 + h / 2;
    rect(g, f.x0, 0, st.W, st.H, '#2a1620');
    for (let r = 0; r < 14; r++) { const a = r * 0.4488 + (st.calm ? 0 : st.tick * 0.0025); for (let l = 34; l < h * 0.62 * ease(age / 40); l += 4) rect(g, CX + Math.cos(a) * l, cy + Math.sin(a) * l, 2, 2, r % 2 ? '#8a4b32' : '#c98a3c'); }
    g.drawImage(pic.canvas, CX - pic.ax, y - pic.ay);
    const sweep = (age - 34) / 30; if (sweep > 0 && sweep < 1) { const yy = y - L * sweep; g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = -14; i < 14; i++) { const w = C.widthAt(item.look?.w || c.w, clamp(sweep, 0, 1), grip); if (Math.abs(i) < w * L / 212) g.fillRect(CX + i, Math.round(yy - i * 0.6), 1, 3); } }
    if (age === 34) snd.ding(); if (age > 30 && age < 90 && age % 7 === 0) ps.add({ x: CX - 50 + Math.random() * 100, y: f.y0 + Math.random() * h, vy: -0.4, life: 26, c: '#ffe7a8', s: 2 });
  }

  /* ---------- one loop ---------- */
  st.resized = layout;
  st.step = () => {
    age += 1; if (flare > 0) flare -= 1;
    if (hit && ++hit.a > 16) hit = null;
    if (folding > 0 && --folding === 0) { snd.clang(true, c.heat); st.kick(6); ps.burst(geo.CX, geo.BY - disp.len * geo.z * 0.4, 46); disp.len *= 0.6; }
    if (!folding) { disp.w = disp.w.map((v, i) => lerp(v, c.w[i], 0.35)); disp.len = lerp(disp.len, C.lengthOf(c), 0.25); }
    disp.heat = lerp(disp.heat, c.heat, 0.12);
    if (mode === 'smelt') stepSmelt();
    if (mode === 'pour' && age > 74) poured();
    if (mode === 'quench' && age > 88) { remark(c.quench.boil ? '这一声，不太对吧？' : c.quench.heat > 0.55 ? '好响！' : '声音闷，稳当。', c.quench.boil ? 'worry' : 'glad'); go(c.stage); }
    if (mode === 'stamp' && st.ptr) { const was = press; press = Math.min(1, press + 1 / 32); if (press >= 1 && was < 1) snd.ready(); }
    if (mode === 'stamped' && age > 46) reveal();
    talk();
  };
  st.draw = g => {
    if (!geo) return; g.drawImage(wall, 0, 0);
    if (mode === 'smelt') drawSmelt(g); else if (mode === 'pour') drawPour(g); else if (mode === 'hammer') drawHammer(g); else if (mode === 'clay') drawClay(g); else if (mode === 'quench') drawQuench(g);
    else if (mode === 'wipe') drawWipe(g); else if (mode === 'hone') drawHone(g); else if (mode === 'done') drawReveal(g); else drawHilt(g);
  };
  st.down = p => {
    if (mode === 'smelt' && p.y > geo.bellows - 8) { blowing = true; ui(); }
    if (mode === 'pour') age = 80;
    if (mode === 'quench' && age > 40) age = 90;
    if (mode === 'clay') { const L = disp.len * geo.z, t = (geo.BY - p.y + 20) / L; if (C.clayDone(c) && (t < 0.12 || Math.abs(p.x - geo.CX) > 60)) p.dunk = true; else { p.dunk = t < 0; if (!p.dunk) { layClay(p, p.y); ui(); } } }
    if (mode === 'wipe') rub(p);
    if (mode === 'grip' && c.grip === 'wood') { const s = hiltOf(grip, Math.round(clamp(geo.h * 0.95, 150, 250)) / 78), y0 = cam + s.guard, i = rivetSpots(y0, y0 + s.grip).findIndex((r, k) => !rivets[k] && Math.hypot(r.x - p.x, r.y - p.y) < 26); if (i >= 0) { rivets[i] = 1; c.turns += 1; hit = { x: p.x, y: p.y, heavy: false, a: 0 }; snd.clang(false, 0.2); st.kick(2); ps.burst(p.x, p.y, 8); keep(); ui(); if (c.turns >= 2) setTimeout(gripped, 260); } }
  };
  st.move = (p, px, py) => {
    if (mode === 'smelt' && !blowing) {
      const dx = p.x - px, dy = p.y - py, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
      for (let k = 1; k <= n; k++) for (const b of blobs) if (Math.hypot(b.x - px - dx * k / n, b.y - py - dy * k / n) < b.r + 9) { b.vx += (dx * 0.6 - b.vx) * 0.5; b.vy += (dy * 0.6 - b.vy) * 0.5; }
      if (st.tick % 7 === 0) snd.scrape();
    }
    if (mode === 'clay' && !p.dunk) { layClay(p, py); ui(); }
    if (mode === 'wipe') rub(p);
    if (mode === 'hone') grind(p);
    if (mode === 'grip' && c.grip === 'leather' && Math.abs(p.x - geo.CX) > 9) { const s = Math.sign(p.x - geo.CX); if (side && s !== side) { c.turns += 1; snd.wrap(); keep(); ui(); if (c.turns >= C.TURNS.leather) { side = s; return gripped(); } } side = s; }
  };
  st.up = (p, cancelled) => {
    if (blowing) { blowing = false; ui(); }
    if (cancelled) { press = 0; return; }
    if (mode === 'hammer' && !folding) { const dy = p.y - p.y0; if (p.far > 8) { if (dy < -FOLD_AT) fold(); else if (dy > DUNK_AT) dunk(); } else if (onBar(p)) smash(p, p.held >= C.HEAVY_MS); }
    if (mode === 'clay') { if (p.dunk && p.y - p.y0 > DUNK_AT) dunk(); keep(); }
    if (mode === 'hone') keep();
    if (mode === 'stamp') { if (press >= 1) stamp(); else { press = 0; tell('再压久一点'); } }
  };
  layout(); if (c.grip === 'wood') rivets = [c.turns > 0 ? 1 : 0, c.turns > 1 ? 1 : 0];
  if (mode === 'stamp' && identity?.needed()) mode = 'name'; if (mode === 'name') askName();
  if (lesson && c.stage === 'smelt' && !c.took) tell(lesson, 170);
  ui(); st.el.bench = { craft: c, get mode() { return mode; }, get blobs() { return blobs; }, get geo() { return geo; }, get disp() { return disp; }, get k() { return st.k; }, get cam() { return cam; }, at, tech, stage: st };
  return { close: () => st.close(), el: st.el, craft: c };
}
