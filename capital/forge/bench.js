// The forge bench: 熔炼 → 锻打 → 开刃 → 落柄, played by hand for every sword in the game.
// Gestures, timing and drawing follow the approved sketch docs/collab/p01/forge-lab/claude/smelt-hammer.html.
// craft-rules.js decides what a gesture does. This file draws it, sounds it and coaches.
import * as C from '../../docs/collab/gemini/world/src/craft-rules.js';
import { checkHiddenPatternDiscovery } from '../../docs/collab/gemini/world/src/forge-rules.js';
import { weightChange } from './weight.js';
import { inkText } from '../pixel/pixel-text.js';
import { createStage } from './stage.js';
import { snd } from './sound.js';
import { GL, GY, NC, SH, SW, halfWidth, partMiddle, steelAt, swordCells, swordLook } from './sword.js';
import { INK, clamp, hash, heatColor, pack } from './pixels.js';

const CX = 90, BY = 196, PY = 102, PR = 70, EB = 197, FY = 156, W0 = 180, H0 = 264;
const STEP = { smelt: 0, pour: 0, hammer: 1, quench: 1, grind: 2, fit: 3, done: 4 };
const CARD = { smelt: ['熔炼', '把脏东西推出去'], hammer: ['锻打', '敲进那圈白线里'], grind: ['开刃', '贴着砂轮推过去'], fit: ['落柄', '看准正中，放手'] };
const PART = ['护手', '握柄', '柄头'];
const FINN = face => ({ id: 'finn', name: '芬恩', face });

export function openBench({ craft: c, metrics, order = null, client = null, first = false, opened = false, patternForFit = null, workshopTips = null, save, commit, done, exit = null, parent }) {
  const st = createStage({ parent, label: '锻造台', room: [W0, H0], steps: ['熔炼', '锻打', '开刃', '落柄'], exit: exit && (() => leave()) });
  function leave() {
    if (item || paused) return; // The sword exists. It leaves through its own button.
    if (!exit.drop) return exit.keep();
    const box = document.createElement('div'); box.innerHTML = '<p>料还没扣。先放着，下次接着打。</p>'; box.style.textAlign = 'center'; st.panel(box); paused = true;
    st.acts([{ id: 'fb-keep-hot', text: '先放着', kind: 'btn-gold', run: () => exit.keep() }, { id: 'fb-drop', text: '不打了', run: () => exit.drop() }, { id: 'fb-back', text: '接着打', run: () => { paused = false; st.panel(null); ui(); } }]);
  }
  let paused = false;
  const { ps } = st, two = c.form === 'broad', wishes = C.wishesOf(metrics, order, c.profileId), seen = (c.seen ||= {});
  let fb, img, bg, fx = 0, fy = 0, ox = 0, oy = 0, W = 1, H = 1;
  let mode = c.stage, A = 0, blobs = [], hot = 0, wind = 0, blowing = false, disp, hit = null, note = null, voice = null, idle = 0, item = null;
  let G = null, K = null, final = null, from = null, resultShown = false;

  /* ---------- pixels ---------- */
  const R = (x, y, w, h, col) => { x = Math.round(x + ox); y = Math.round(y + oy); const v = pack(col), x2 = Math.min(W, x + Math.round(w)), y2 = Math.min(H, y + Math.round(h)); for (let j = Math.max(0, y); j < y2; j++) for (let i = Math.max(0, x), o = j * W; i < x2; i++) fb[o + i] = v; };
  const P = (x, y, col) => { x = Math.round(x + ox); y = Math.round(y + oy); if (x >= 0 && y >= 0 && x < W && y < H) fb[y * W + x] = pack(col); };
  function layout() {
    ({ W, H } = st); const f = st.free; img = st.g.createImageData(W, H); fb = new Uint32Array(img.data.buffer);
    fx = Math.round((f.x0 + f.x1) / 2) - CX; fy = f.y0 + Math.round((f.y1 - f.y0 - H0) / 2);
    // Brick, a beam and hanging tools fill whatever the phone shows beyond the 180×264 bench.
    ox = 0; oy = 0; R(0, 0, W, H, '#38222b');
    for (let y = fy % 14 - 14; y < H; y += 14) for (let x = -((((y - fy) / 14) & 1) * 14); x < W; x += 28) { R(x + 1, y + 1, 26, 12, hash(x, y) > 0.5 ? '#432a33' : '#3e262f'); R(x + 1, y + 1, 26, 1, '#50343c'); }
    ox = fx; oy = fy;
    for (const [x, kind] of [[-26, 0], [-54, 1], [206, 1], [234, 0], [-82, 0], [262, 1]]) { R(x - 1, 30, 4, 6, '#8c93a0'); if (kind) { R(x - 1, 36, 5, 44, INK); R(x, 36, 3, 43, '#74452e'); R(x - 9, 74, 21, 13, INK); R(x - 8, 75, 19, 11, '#5e6675'); R(x - 8, 75, 19, 2, '#8e99ad'); } else for (const s of [-1, 1]) { R(x + s * 3, 36, 3, 50, INK); R(x + s * 3, 36, 2, 49, '#5e5a68'); R(x + s * 5, 84, 3, 12, '#5e5a68'); } }
    bg = fb.slice(); if (!disp) disp = { w: [...c.w], len: C.lengthOf(c), heat: c.heat };
  }
  const local = p => ({ x: p.x - fx, y: p.y - fy });
  const keep = () => save?.(c);
  const live = () => C.wishStatus(c, metrics, wishes);

  /* ---------- talk: Finn coaches, the client reacts, one line at a time ---------- */
  const MOOD = { watch: { brow: 'calm', eyes: 'down', mouth: 'press' }, worry: { brow: 'knit', eyes: 'wide', mouth: 'press' }, wince: { brow: 'grit', eyes: 'shut', mouth: 'grit' }, glad: { brow: 'up', eyes: 'calm', mouth: 'corner' }, joy: 'grin' };
  const remark = (text, mood = 'glad') => { if (client) voice = { text, who: { id: client.id, name: client.name, face: client.id === 'bran' ? MOOD[mood] : mood === 'worry' || mood === 'wince' ? 'frown' : 'smile' }, till: st.tick + 34 + text.length * 7 }; };
  const tell = (text, face = 'calm') => { note = { text, face, till: st.tick + 40 + text.length * 7 }; };
  // What to do now. `hand` is where the coach's finger goes, `spot` the only lit patch.
  function guide() {
    if (mode === 'smelt') {
      const black = blobs.find(b => !b.gray), b = black || blobs[0];
      if (c.took < 2 && b) { const dx = b.x - CX, dy = b.y - PY, n = Math.hypot(dx, dy) || 1; return { text: first ? (c.took ? '就这样！再推一块。' : '铁化开了！黑的是渣，手指一推就出锅。') : '把浮渣推出锅沿。灰的裹着好铁，推一块少一点料。', key: 'skim', face: 'grin', spot: [CX, PY, PR + 16], hand: k => [b.x + dx / n * (-6 + k * (PR - n + 22)), b.y + dy / n * (-6 + k * (PR - n + 22)), true] }; }
      if (c.took < 2 && !b && c.deep.includes(0)) return {text:'按住下面的风箱，把黑渣吹上来。',key:'blow',hand:()=>[90,228,true]};
      if (blowing && !c.deep.length) return { text: '没渣了，再吹就白烧铁了！', face: 'oh' };
      if (black) return { text: '接着推。剩在锅里的，待会儿会变成黑点。', key: 'skim2' };
      if (c.deep.includes(0)) return { text: '底下还沉着黑渣。按住风箱，吹上来！', key: 'blow', face: 'grin', spot: [90, 230, 46], hand: k => [90, 228 + (k > 0.3 ? 4 : 0), k > 0.3] };
      if (blobs.length || c.deep.length) return { text: '剩下灰的裹着好铁，留着也行。倒吧！', key: 'pour', button: '#fb-pour' };
      return { text: '一点渣都没了，倒吧！', key: 'pour', face: 'grin', button: '#fb-pour' };
    }
    if (mode === 'pour') return { text: '让一让，烫！', face: 'oh' };
    if (mode === 'hammer') {
      if (soak != null) {
        const stage = C.steamStage(soak);
        if (stage === 'fine') return {text:'汽细了，松手提剑！',face:'grin'};
        if (stage === 'late') return {text:'水声停了，松手吧。'};
        return {text:'稳住，等白汽变细。'};
      }
      const h = C.hammerHint(c), T = C.FORM[c.form].T, d = c.w.map((v, i) => v - T[i]), i = d.indexOf(Math.max(...d)), y = BY - C.SEG_AT[i] * disp.len, up = k => [CX + 4, BY - 30 - k * 74, true], down = k => [CX + 4, BY - 70 + k * 64, true];
      if (h.key === 'spot' || (c.spots.length && !seen.spot && first)) { const p = at(c.spots[0]); return { text: seen.spot ? h.text : '黑点就是没推净的渣。轻点两下，把它挤出来。', key: 'spot', spot: [p.x, p.y, 26], hand: k => [p.x, p.y, (k * 4 | 0) % 2 === 1] }; }
      if (h.key === 'shape' && !seen.heavy) return { text: '要快就用重锤。按住不放，圈转满了再松。', key: 'heavy', spot: [CX, y, 34], hand: k => [CX, y, k > 0.2 && k < 0.85] };
      if (h.key === 'fold') return { text: h.text, key: 'fold', face: 'oh', hand: up };
      if (hammerTip) return {text:hammerTip.text, key:h.key, face:hammerTip.segment == null ? 'oh' : 'calm'};
      if (h.key === 'dunk' && canTime()) return {text:'往下拖住，白汽变细再松手。也能点入水。',key:'dunk',button:'#fb-dunk',face:'grin',hand:down};
      if (h.key === 'dunk' && C.fitOf(c) >= 88) return { text: h.text, key: 'dunk', face: 'grin', hand: down };
      return { text: h.text, key: h.key, face: h.key === 'dead' ? 'oh' : 'calm', button: h.key === 'reheat' || h.key === 'dead' ? '#fb-reheat' : null, hand: h.key === 'shape' ? k => [CX, y, k > 0.4] : null };
    }
    if (mode === 'quench') return { text: c.quench.boil ? '太烫了，水炸开了！' : '嗤……', face: c.quench.boil ? 'oh' : 'grin' };
    if (mode === 'grind') {
      const E = C.edgeOf(c), slide = k => { const x = CX + G.side * 34, L = G.o.L; return [x, EB - 6 - k * (L - 10), true]; };
      if (E.burr) return { text: '卷刃了，那段砍不动东西。磨平重来，少一点料。', face: 'oh', button: '#fb-regrind' };
      if (G.red) return { text: '火星发红了！这一段快到头了。', face: 'oh' };
      if (E.low > 0.75) return { text: '整条刃都亮了。再推一遍更利，也更不耐砍。', key: 'enough', face: 'grin', button: '#fb-ground' };
      if (E.mean > 0.12) return { text: '开出亮边了。没磨到的地方还是钝的。', key: 'more', hand: slide };
      return { text: '还裹着黑皮呢。按住砂轮，从剑根慢慢推到剑尖。', key: 'grind', spot: [CX, 110, 104], hand: slide };
    }
    if (mode === 'fit') {
      if (K.st === 'ask') return client?.id === 'bran' ? { text: '有皮子吗？下雨天，手滑。', who: { id: 'bran', name: '布兰', face: { brow: 'up', eyes: 'down', mouth: 'calm' } } } : { text: '柄用皮缠，还是夹木头？' };
      if (K.st === 'crook') { const s = Math.sign(c.off[c.part]), y = FY - (K.mid[c.part] - GY); return { text: `${PART[c.part]}歪了。从凸出来的那边敲一下。`, key: 'knock', face: 'oh', hand: k => [CX + s * (c.part ? 12 : 30), y, k > 0.4] }; }
      if (K.st === 'rivet') return { text: c.good === 3 && !c.slipped ? '三件全正，严丝合缝！点一下，铆死它。' : '最后一锤，点一下，铆死柄头。', key: 'rivet', face: 'grin', hand: k => [CX, 40, k > 0.5] };
      if (K.st === 'end') return { text: '成了！', face: 'grin' };
      if (K.miss) return { text: '擦过去了。没事，捡起来再来。', face: 'oh' };
      return { text: ['剑倒夹好了。护手晃到正中，点一下放手。', '咔！轮到握柄，晃得快一点了。', '最后是柄头，看准了。'][c.part], key: 'drop', hand: () => [CX + 34, 120, Math.abs(K.x) < 7] };
    }
    if (mode === 'done') return { text: finishTip?.text || '出炉了！', face: 'grin' };
    return { text: '' };
  }
  let now = {}, hammerTip, finishTip;
  function talk() {
    if (note && st.tick >= note.till) note = null; if (voice && st.tick >= voice.till) voice = null;
    now = guide(); if (soak != null) { st.say(now.text, FINN(now.face)); st.finishLine(); return; } if (voice) return st.say(voice.text, voice.who); if (note) return st.say(note.text, FINN(note.face));
    st.say(now.text, now.who || FINN(now.face || 'calm'));
  }
  const change = before => weightChange(c, before, order);
  const learned = key => { seen[key] = 1; };

  /* ---------- buttons and numbers ---------- */
  function ui() {
    const acts = [];
    if (mode === 'smelt') acts.push({ id: 'fb-pour', text: c.up.includes(0) || c.deep.includes(0) ? '带渣浇铸' : '倒出铁水', kind: !c.up.includes(0) && !c.deep.includes(0) ? 'btn-gold' : 'btn-wood', run: pour });
    if (mode === 'hammer') {
      const out = c.reheats >= C.MAX_REHEATS, key = C.hammerHint(c).key;
      hammerTip = key === 'dunk' && workshopTips?.lastTap(c, metrics);
      acts.push(out ? { id: 'fb-reheat', text: '化掉重打', kind: key === 'dead' ? 'btn-gold' : 'btn-wood', run: remelt } : { id: 'fb-reheat', text: `回炉 ×${C.MAX_REHEATS - c.reheats}`, off: c.heat > 0.9, kind: key === 'reheat' ? 'btn-gold' : 'btn-wood', run: reheat });
      if (c.cracks.length || c.folds) acts.push({ id: 'fb-fold', text: '对折', off: c.heat < 0.3, kind: key === 'fold' ? 'btn-gold' : 'btn-wood', run: fold });
      acts.push({ id: 'fb-dunk', text: canTime() ? '入水 · 可下拉' : '入水', off: !C.formed(c), kind: key === 'dunk' && !(hammerTip && c.heat > C.BOIL) ? 'btn-gold' : 'btn-wood', run: dunk });
    }
    if (mode === 'grind') { const E = C.edgeOf(c); acts.push({ id: 'fb-regrind', text: '磨平重来', off: E.mean < 0.2, kind: E.burr ? 'btn-gold' : 'btn-wood', run: () => { const before = C.weightOf(c); C.regrind(c); if (!first) tell('磨平了。'+change(before)); G.red = false; snd.hone(); keep(); ui(); } }, { id: 'fb-ground', text: '收手，去装柄', kind: E.low > 0.75 && !E.burr ? 'btn-gold' : 'btn-wood', off: E.mean < 0.08, run: startFit }); }
    if (mode === 'fit' && K.st === 'crook') acts.push({ id: 'fb-leave', text: '歪着就歪着', run: () => { C.leavePart(c); next(); } });
    if (mode === 'fit' && (K.st === 'ask' || (c.part === 1 && K.st === 'swing'))) for (const [h, text] of [['leather', '缠皮条'], ['wood', '夹木柄']]) acts.push({ id: `fb-${h}`, text, kind: K.st === 'ask' ? (h === 'leather' ? 'btn-teal' : 'btn-wood') : c.handle === h ? 'btn-teal' : 'btn-wood', run: () => { c.handle = h; c.asked = true; K.parts[1] = swordCells(K.o, h, { only: 'grip' }); if (K.st === 'ask') { swing(); remark(h === 'leather' ? '好，淋了雨也攥得住。' : '木头也成，擦干了照样使。'); } keep(); ui(); } });
    st.acts(acts); st.stepTo(STEP[mode]);
    if (mode !== 'done') st.need(mode === 'smelt' || mode === 'pour' ? wishes.map(w => (w.key === 'weight' ? live()[2] : { ...w, now: null })) : live());
  }
  const enter = to => { soak = null; blowing = false; mode = to; A = 0; idle = 0; st.ptr = null; if (CARD[to]) st.card(...CARD[to]); ui(); };

  /* ---------- 熔炼 ---------- */
  const blob = (gray, slot = Math.random()) => { const a = slot * 6.28, r = 14 + Math.random() * 32; return { x: CX + Math.cos(a) * r, y: PY + Math.sin(a) * r * 0.9, vx: 0, vy: 0, r: gray ? 5.5 + Math.random() * 2 : 7 + Math.random() * 4, gray, age: 0, id: Math.random() * 99, in: 0 }; };
  function pour() { if (mode !== 'smelt') return; blowing = false; C.pour(c); keep(); enter('pour'); snd.pour(); if (first) remark('嚯，亮得睁不开眼。', 'worry'); }
  function stepSmelt() {
    hot = clamp(hot + (blowing ? 0.03 : -0.012), 0, 1);
    if (blowing) { wind += 1; if (wind % 52 === 1) snd.bellows(); if (wind % 22 === 16) { if (C.blow(c)) { blobs.push(blob(c.up.at(-1))); snd.bubble(); learned('blow'); } keep(); ui(); } }
    for (let i = blobs.length - 1; i >= 0; i--) {
      const b = blobs[i]; b.age += 1; b.in = Math.min(1, b.in + 0.08); const dx = b.x - CX, dy = b.y - PY;
      b.vx -= dy * 0.00035; b.vy += dx * 0.00035; b.x += b.vx; b.y += b.vy; b.vx *= 0.93; b.vy *= 0.93;
      if (Math.hypot(dx, dy) > PR - 2) {
        const before = C.weightOf(c); blobs.splice(i, 1); C.skim(c, i); idle = 0; ps.burst(b.x, b.y, 12, b.gray ? ['#ffbd48', '#8b7468'] : ['#4a3230', '#f58a26'], 2.4); snd.scoop(b.gray);
        if (b.gray && !seen.gray) { learned('gray'); tell('灰渣带走了好铁。'+change(before), 'oh'); }
        if (c.took === 2 && first) remark('这手法，是老铺子的路数。');
        keep(); ui();
      } else if (!first && b.age > 720 && !st.ptr) { blobs.splice(i, 1); C.sink(c, i); }
    }
  }
  function drawSmelt() {
    const t = st.tick * 0.035; R(-400, 186, 1000, 500, '#271820');
    for (let x = -fx - fx % 6; x < W - fx; x += 6) R(x, 187 + hash(x, 3) * 4, 5, 6, hash(x, st.tick >> 3) > 0.6 - hot * 0.4 ? '#d3521d' : '#5b2a22');
    for (let y = -PR - 9; y <= PR + 9; y++) for (let x = -PR - 9; x <= PR + 9; x++) {
      const d = Math.hypot(x, y); if (d > PR + 9) continue;
      if (d > PR) { P(CX + x, PY + y, d > PR + 7 ? INK : x + y < -20 ? '#8a8794' : x + y > 40 ? '#3b3642' : '#5e5a68'); continue; }
      const v = Math.sin(x * 0.07 + t) + Math.sin(y * 0.09 - t * 0.8) + Math.sin((x + y) * 0.05 + t * 0.6) + Math.sin(d * 0.12 - t * 1.5) * 0.6; P(CX + x, PY + y, heatColor(0.74 + hot * 0.14 + v * 0.055 - (d > PR - 4 ? 0.16 : 0)));
    }
    // What still lies on the bottom shows through as slow dark patches.
    c.deep.forEach((k, i) => { const a = i * 2.39 + t * 0.1, r = 22 + (i % 3) * 12; for (let y = -4; y <= 4; y++) for (let x = -7; x <= 7; x++) if (x * x / 49 + y * y / 16 < 1 && (x + y & 1)) P(CX + Math.cos(a) * r + x, PY + Math.sin(a) * r + y, k ? '#d3521d' : '#a5331f'); });
    for (const b of blobs) {
      const r = b.r * b.in, n = Math.ceil(r) + 1;
      for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) { const a = Math.atan2(y, x), e = r * (0.84 + 0.16 * Math.sin(a * 3 + b.id) + 0.08 * Math.sin(a * 7 + b.id * 2)), d = Math.hypot(x, y); if (d < e) P(b.x + x, b.y + y, b.gray ? (d > e - 1.4 ? '#5d4a44' : hash(x + 20, y + (b.id | 0)) > 0.8 ? '#ffbd48' : x + y < 0 ? '#a3897a' : '#85695d') : (d > e - 1.4 ? '#140b0e' : x + y < -r * 0.4 ? '#5a3d3b' : '#2f1f23')); }
    }
    const sq = blowing ? Math.abs(Math.sin(wind * 0.13)) * 10 : 0;
    R(86, 178, 8, 36 + sq, '#5e5a68'); R(50, 214 + sq, 80, 6, INK); R(51, 215 + sq, 78, 4, '#b5784b');
    for (let i = 0; i < 5; i++) { const h = (26 - sq) / 5; R(56 - i % 2 * 2, 220 + sq + i * h, 68 + i % 2 * 4, Math.max(1, h), i % 2 ? '#74452e' : '#4c2a20'); }
    R(48, 246, 84, 7, INK); R(49, 247, 82, 5, '#9c6444');
    if (st.ptr && !blowing) { const p = local(st.ptr); R(p.x + 4, p.y - 2, 30, 5, INK); R(p.x + 5, p.y - 1, 29, 3, '#8c93a0'); R(p.x - 7, p.y - 6, 13, 12, INK); R(p.x - 6, p.y - 5, 11, 10, '#77808f'); R(p.x - 6, p.y - 5, 11, 2, '#c3ccd6'); }
  }

  /* ---------- 倒模 ---------- */
  function drawPour() {
    R(48, 14, 84, 206, '#4b3f3c'); R(48, 14, 84, 2, '#77665f'); R(52, 18, 76, 198, '#6a5a52'); for (let i = 0; i < 120; i++) P(52 + hash(i, 1) * 76, 18 + hash(i, 2) * 198, '#594a44');
    const L = C.lengthOf(c), f = clamp((A - 8) / 32, 0, 1);
    for (let y = 0; y < L; y++) { const w = 23 - y / L * 3; R(CX - w - 1, BY - y, w * 2 + 2, 1, '#2f2322'); if (y < L * f) R(CX - w, BY - y, w * 2, 1, heatColor(0.95 - hash(y, 3) * 0.08)); }
    if (A < 40) for (let y = -fy; y < BY - L * f; y++) R(CX - 4 + Math.sin(y * 0.1 + A * 0.3) * 1.5, y, 8, 1, heatColor(0.93 + Math.sin(y * 0.3 - A) * 0.06));
    if (A % 2) ps.burst(CX, BY - L * f, 2);
  }
  function startHammer() {
    disp = { w: [...c.w], len: C.lengthOf(c), heat: c.heat }; enter('hammer'); snd.place(); st.kick(3);
    if (c.luck && !first) tell('里头有个亮点！轻点两下，剑上会长花纹。', 'grin'); else if (first && !c.spots.length) remark('好干净的坯，一个黑点都没有。', 'joy');
  }

  /* ---------- 锻打 ---------- */
  const at = s => { const p = C.placeOf(c, s, disp.w, disp.len); return { x: CX + p.x, y: BY - p.y }; };
  function drawAnvil() {
    R(30, 8, 120, 206, INK); R(32, 10, 116, 202, '#4c5468'); R(32, 10, 116, 3, '#8e99ad'); R(32, 10, 3, 202, '#6d7890'); for (let i = 0; i < 60; i++) R(36 + hash(i, 4) * 108, 16 + hash(i, 5) * 190, 2 + hash(i, 6) * 3, 1, '#59627a');
    R(26, 216, 128, 500, INK); R(28, 218, 124, 500, '#74452e'); for (let x = 28; x < 152; x += 16) R(x, 218, 1, 500, '#432518'); R(28, 230, 124, 4, '#8c93a0'); R(32, 218, 116, 9, '#2e6c80'); for (let x = 32; x < 148; x += 9) R(x + Math.sin(st.tick * 0.06 + x) * 2, 220 + (x % 2) * 3, 5, 1, '#8fc7d3');
  }
  const tongs = () => { R(CX - 11, BY - 4, 5, 40, INK); R(CX + 6, BY - 4, 5, 40, INK); R(CX - 10, BY - 4, 3, 40, '#8c93a0'); R(CX + 7, BY - 4, 3, 40, '#8c93a0'); R(CX - 12, BY + 8, 24, 5, '#5e5a68'); };
  function drawBar(q, goal = true) {
    const L = disp.len, form = c.form, hits = c.light + c.heavy;
    for (let y = -1; y <= L; y++) { const t = clamp(y / L, 0, 1), h = y < 0 || y >= L ? 0 : Math.round(C.widthAt(disp.w, t, form)); for (let d = -h - 1; d <= h + 1; d++) P(CX + d, BY - y, Math.abs(d) > h ? INK : heatColor(q * 0.9 + 0.06 - (Math.abs(d) > h - 2 ? 0.1 : 0) + (hash(d >> 1, (y >> 1) + hits) - 0.5) * 0.1 - (d > h * 0.5 ? 0.05 : 0))); }
    if (goal) { const TL = C.fullLength(c); for (let y = 0; y < TL; y++) if (y % 5 < 3) { const w = Math.max(0, Math.round(C.ideal[form](y / TL))); P(CX - w - 1, BY - y, '#ffffff'); P(CX + w + 1, BY - y, '#ffffff'); } }
    for (const s of c.spots) { const p = at(s), r = s.hp > 1 ? 4.6 : 3.2; for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const d = Math.hypot(x, y * 1.15); if (d < r + hash(x + 9, y + (s.t * 50 | 0)) * 1.2) P(p.x + x, p.y + y, d > r - 1 ? '#4c2a30' : '#170c10'); } }
    for (const s of c.cracks) { const p = at(s); for (let x = -9; x <= 9; x++) R(p.x + x, p.y + Math.round(Math.sin(x * 1.3) * 2.4), 1, 2, '#120709'); }
    if (c.luck && !c.luck.out) { const p = at(c.luck), b = st.tick % 30 < 15 ? 1 : 0; R(p.x - 3 - b, p.y, 7 + b * 2, 1, '#d9fbff'); R(p.x, p.y - 3 - b, 1, 7 + b * 2, '#d9fbff'); R(p.x - 1, p.y - 1, 3, 3, '#ffffff'); }
    if (c.luck?.out) { const p = at(c.luck); for (let a = 0; a < 40; a++) for (const r of [5, 10]) { const X = Math.cos(a / 6.4) * r, Y = Math.sin(a / 6.4) * r; if (Math.abs(p.x + X - CX) < C.widthAt(disp.w, clamp((BY - p.y - Y) / L, 0, 1), form) - 1) P(p.x + X, p.y + Y, '#d9fbff'); } }
  }
  // Trace where the hot billet used to be for a moment. Measure the change
  // from the same widths the smith actually struck, including forgiving blows.
  function drawImprint() {
    if (!hit?.profile || st.calm || hit.a > 15) return;
    const { profile, length, heat, y: centre, a: age } = hit;
    for (let y = Math.max(1, BY - centre - 42); y < Math.min(length, BY - centre + 42); y++) {
      const t = y / length, old = Math.round(C.widthAt(profile, t, c.form));
      const now = Math.round(C.widthAt(disp.w, t, c.form));
      const falloff = Math.abs(y - BY + centre) / 42;
      if (old <= now || age + falloff * 9 > 16 || (age > 9 && y % 2)) continue;
      const colour = heat < 0.26 ? '#98807c' : age < 7 ? '#ffdc8a' : '#ed7843';
      P(CX - old, BY - y, colour); P(CX + old, BY - y, colour);
    }
  }
  function drawHammerHead() {
    if (!hit) return; const k = hit.a, L = k < 4 ? 0 : (k - 3) * 5, x = hit.x + 8 + L, y = hit.y - 9 - L, s = hit.heavy ? 1.3 : 1;
    if (k < 14) { R(x + 4, y + 4, 46, 6, INK); R(x + 4, y + 5, 46, 4, '#9a6238'); R(x - 13 * s, y - 6 * s, 20 * s, 24 * s, INK); R(x - 12 * s, y - 5 * s, 18 * s, 22 * s, '#77808f'); R(x - 12 * s, y - 5 * s, 18 * s, 4, '#c3ccd6'); }
    if (k < 3) R(hit.x - 14 * s, hit.y - 8, 28 * s, 16, '#ffffff');
  }
  const SAY = { crack: '重锤砸在黑点上，裂了！', 'spot-soft': '松动了，再轻点一下。', 'spot-out': '挤出来了！', 'luck-soft': '亮点软了，再轻点一下。', 'luck-out': '化开了！这把剑会长出自己的花纹。', 'luck-lost': '哎呀，重锤把亮点砸散了。' };
  function smash(p, heavy) {
    const profile = c.w.slice(), length = C.lengthOf(c);
    const y = clamp(p.y, BY - disp.len, BY), before = C.fitOf(c), heat = c.heat, r = C.strike(c, p.x - CX, BY - y, heavy);
    hit = { x: p.x, y, heavy, a: 0, profile, length, heat }; snd.clang(heavy, heat, (BY - y) / disp.len); st.kick(heavy ? 5 : 2); ps.burst(p.x, y, Math.round((heavy ? 26 : 11) * (0.4 + c.heat))); note = null; idle = 0;
    if (heavy) learned('heavy');
    if (r) { tell(SAY[r], r === 'crack' || r === 'luck-lost' ? 'oh' : 'grin'); if (r === 'crack') { snd.crack(); if (first) remark('哎，这一声听着不对。', 'wince'); } if (r === 'spot-out') { learned('spot'); ps.burst(p.x, y, 22, ['#170c10', '#4c2a30', '#f58a26']); } if (r === 'luck-out') { snd.ding(); ps.burst(p.x, y, 30, ['#d9fbff', '#ffffff', '#8fd8ea']); } }
    else if (before < 88 && C.fitOf(c) >= 88) { snd.ding(); if (first) remark('有样子了！', 'joy'); }
    keep(); ui();
  }
  function fold() {
    const before = C.weightOf(c), spots = c.spots.length, cracks = c.cracks.length; if (!C.fold(c)) { tell('太冷，折不动。先回炉。', 'oh'); snd.no(); return ui(); }
    learned('fold'); hit = { x: CX, y: BY - disp.len / 2, heavy: true, a: 0 }; snd.clang(true, c.heat); st.kick(6); ps.burst(CX, BY - disp.len / 2, 46); disp.len *= 0.55; idle = 0;
    tell((cracks ? '裂口焊回去了。' : spots ? `黑点从 ${spots} 个剩 ${c.spots.length} 个。` : '折厚了，更韧。') + (first ? '接着敲。' : change(before)), 'grin'); if (cracks && first) remark('这也能救回来？', 'joy'); keep(); ui();
  }
  function reheat() { const before = C.weightOf(c); if (!C.reheat(c)) return; snd.fire(); ps.burst(CX, 120, 40); tell(first ? '烧亮了！接着敲。' : '回炉烧亮了。'+change(before), 'grin'); keep(); ui(); }
  function remelt() { const before = C.weightOf(c); C.remelt(c); keep(); tell('化了重倒。'+change(before)); snd.pour(); enter('pour'); }
  let soak = null;
  const canTime = () => C.formed(c) && c.heat >= .25 && c.heat <= C.BOIL;
  function dunk(ticks) {
    if (!C.formed(c)) { snd.no(); tell('还没有剑的样子，再敲几锤。', 'oh'); return ui(); }
    if (first && c.heat > C.BOIL && !seen.hot) { learned('hot'); snd.no(); return tell('等等！白亮着入水会炸。轻敲两下，等它暗到橙黄。', 'oh'); }
    learned('dunk'); from = c.heat; C.quenchBlade(c, ticks); c.stage = 'grind'; keep(); enter('quench');
    if (c.quench.steam === 'fine') { snd.snug(); tell('提得刚好！锋利和韧性各加一点。','grin'); }
    else if (c.quench.steam) tell(c.quench.steam === 'early' ? '提早了点。下回等白汽变细。' : '慢了点，剑还是好剑。');
    else if (first) remark(c.quench.boil ? '这一声……不太对吧？' : c.quench.heat > 0.5 ? '好响！' : '声音闷，稳当。', c.quench.boil ? 'worry' : 'glad');
  }
  function drawHammer() {
    drawAnvil(); disp.w = disp.w.map((v, i) => v + (c.w[i] - v) * 0.35); disp.len += (C.lengthOf(c) - disp.len) * 0.3; disp.heat += (c.heat - disp.heat) * 0.2;
    const p = st.ptr, pull = p && p.far > 9 ? clamp(p.y - p.y0, -14, 60) : 0, keepY = oy; oy += pull * 0.8; tongs(); drawBar(disp.heat); drawImprint(); oy = keepY;
    if (pull > 5) R(32, 218, 116, 9, pull > 42 ? '#8fc7d3' : '#2e6c80');
    if (soak != null) drawSteam();
    else if (!pull) {
      const fit = C.fitOf(c), heat = c.heat;
      // An inset brass dial. The marker in the centre shows the 65% threshold.
      R(45,237,90,8,INK); R(46,238,88,6,'#533337');
      R(47,239,86*fit/100,4,fit >= 65 ? '#76d7bd' : '#edaa55');
      R(102,236,2,10,'#ffedb4');
      R(136,26,8,169,INK);
      for(let y=0;y<164;y++) R(138,192-y,4,1,heatColor(y/164));
      for(const v of [.25, C.BOIL]) R(134,192-164*v,12,1,'#fff0bd');
      const line=192-164*heat;
      for(let i=0;i<5;i++) R(150-i,line-i,1,i*2+1,'#fff6df');
      if (!p && !c.spots.length && (hammerTip?.segment != null || (fit < 88 && C.hammerHint(c).key==='shape'))) {
        const d = c.w.map((w,i)=>w-C.FORM[c.form].T[i]);
        const y = BY - C.SEG_AT[d.indexOf(Math.max(...d))]*disp.len;
        const x=28 + (st.calm ? 0 : Math.round(Math.sin(st.tick/9)*2));
        for(const side of [1,-1]) for(let j=0;j<6;j++) {
          R(CX+side*(x+j),y-j,2,3,'#fff0a8'); R(CX+side*(x+j),y+j,2,3,'#fff0a8');
        }
      }
    }
    if (p && p.far <= 9) { const k = clamp((performance.now() - p.at) / C.HEAVY_MS, 0, 1), q = local({ x: p.x0, y: p.y0 }); for (let a = 0; a < 32 * k; a++) R(q.x + Math.cos(a / 5.1 - 1.57) * 17, q.y + Math.sin(a / 5.1 - 1.57) * 17, 2, 2, k >= 1 ? '#ffffff' : '#ffd98a'); if (k >= 1 && !p.rang) { p.rang = true; snd.ready(); } }
    drawHammerHead();
  }
  function drawSteam() {
    const fine = C.steamStage(soak)==='fine', late = soak>C.STEAM_END;
    const level = 210-Math.round(134*Math.min(1,soak/20));
    for(let y=level; y<218; y++) for(let x=34+(y&1);x<147;x+=2)P(x,y,'#32728b');
    R(34,level,113,2,fine?'#caffec':'#97cdda');
    for(let i=0;i<(late?2:fine?5:17);i++) {
      const t=((st.calm?0:soak)+i*23)%27, w=fine?2:late?1:6;
      const x=CX+Math.sin(i*51+t*.12)*(fine?13:44);
      R(x,level-t-5,w,t<10?6:3,t>17?'#98a7be':'#e2f8ff');
    }
    R(44,234,92,10,INK); R(46,236,88,6,'#77443e');
    R(46+C.STEAM_START,236,C.STEAM_END-C.STEAM_START+1,6,'#42ad91');
    R(46+Math.min(86,soak),232,2,14,'#fff4be');
  }
  function drawQuench() {
    drawAnvil(); const top = -fy + 8, lv = H - fy - (H - fy - top) * clamp(A / 14, 0, 1), k = clamp((A - 8) / 30, 0, 1); tongs(); drawBar(from * (1 - k), false);
    const water = pack('#2e6c80'); for (let y = Math.max(0, Math.round(lv + oy)); y < H; y++) for (let x = y & 1; x < W; x += 2) fb[y * W + x] = water; R(-400, lv, 1000, 2, '#bfe6ea');
    if (A > 6 && A < 42) { for (let i = 0; i < 2; i++) ps.add({ x: 50 + Math.random() * 80, y: 60 + Math.random() * 150, vx: (Math.random() - 0.5) * 0.5, vy: -1.1, life: 36, s: 3 + Math.random() * 3 | 0 }); }
  }

  /* ---------- 开刃 ---------- */
  function liveLook() {
    const technique = C.shapeOf(c, metrics);
    const pattern = c.stage === 'fit' && (
      checkHiddenPatternDiscovery({ metrics, technique, keepRidge: c.ridge, guardFold: c.guard }) ||
      patternForFit?.(c, metrics, technique)
    );
    return swordLook({ materialCounts: metrics.counts, technique, grade: technique.grade, patternId: pattern?.patternId }, C.lookOf(c));
  }
  function startGrind() { G = { o: liveLook(), side: 1, rot: 0, y: 150, red: false }; G.o.th = c.edge; ps.clear(); enter('grind'); }
  function stepGrind() {
    G.rot += 1; const p = st.ptr; if (!p) { G.red = false; return; } idle = 0;
    const q = local(p), L = G.o.L, t = (EB - q.y) / L; G.side = q.x >= CX ? 1 : -1; G.y = clamp(q.y, EB - L, EB - 2); if (t < -0.06 || t > 1.08 || Math.abs(q.x - CX) > 70) return;
    p.edge ??= [...c.edge]; const v = C.grindAt(c, t, p.edge), red = v > G.o.lim - 0.45, x = CX + G.side * halfWidth(G.o, clamp(t, 0, 1)); G.red = red;
    for (let i = 0; i < (red ? 2 : 4); i++) ps.add({ x, y: G.y, vx: -G.side * (0.5 + Math.random() * (red ? 1.6 : 3.6)), vy: 0.4 + Math.random() * 2.6, life: 8 + Math.random() * (red ? 8 : 18), c: red ? ['#ff6a3a', '#c7361f'][i % 2] : ['#ffffff', '#fff0a8', '#ffbd48'][i % 3], g: 0.12, s: 1 });
    if (G.rot % 5 === 0) snd.grind(v, red); if (G.rot % 8 === 0) ui();
  }
  const bench = () => { R(-400, 222, 1000, 500, '#5b3524'); R(-400, 222, 1000, 2, '#8a5637'); for (let x = -fx - (fx % 44); x < W; x += 44) R(x, 224, 1, 400, '#432518'); };
  function drawGrind() {
    bench(); const o = G.o;
    for (let y = -1; y <= o.L; y++) { const t = clamp(y / (o.L - 1), 0, 1), h = y < 0 || y >= o.L ? -1 : Math.round(halfWidth(o, t)); for (let d = -h - 1; d <= h + 1; d++) { const col = Math.abs(d) > h ? INK : steelAt(o, t, d, h || 1, y, true); if (col) P(CX + d, EB - 1 - y, col); } }
    R(CX - 4, EB, 9, 24, INK); R(CX - 3, EB, 7, 23, '#77808f'); R(CX - 3, EB, 2, 23, '#aab2be'); R(CX - 17, EB + 14, 35, 14, INK); R(CX - 16, EB + 15, 33, 12, '#74452e'); R(CX - 16, EB + 15, 33, 2, '#a56d49');
    // Every chip on the inlaid strip corresponds to one real edge sample.
    const edgeX = G.side > 0 ? 31 : 143;
    R(edgeX-2,EB-o.L-2,10,o.L+5,INK);
    for(let i=0;i<c.edge.length;i++) {
      const v=c.edge[i], step=o.L/c.edge.length;
      R(edgeX, EB-step*(i+1),6,Math.max(1,Math.ceil(step)-1),
        v>o.lim?'#f3533e':v>o.lim-.45?'#eea94b':v>.75?'#a5f4e9':v>.18?'#5d949c':'#554756');
    }
    R(edgeX-2,G.y,10,1,'#fff8d7');
    const rr = 17, x = CX + G.side * (halfWidth(o, clamp((EB - G.y) / o.L, 0, 1)) + rr + 1), y = G.y;
    for (let j = -rr - 1; j <= rr + 1; j++) for (let i = -rr - 1; i <= rr + 1; i++) { const d = Math.hypot(i, j); if (d > rr + 1) continue; const a = Math.atan2(j, i) + G.rot * (st.ptr ? 0.5 : 0.12) * G.side; P(x + i, y + j, d > rr || d < 2.5 ? INK : d < 5 ? '#9a6238' : d > rr - 2 ? (i + j < 0 ? '#cbbfae' : '#8a7d72') : Math.sin(a * 3) > 0.93 ? '#8a7d72' : i + j < -6 ? '#b9ac9b' : '#a39686'); }
  }

  /* ---------- 落柄 ---------- */
  function hang() { return 38 - (FY - (K.mid[c.part] - GY)); }
  function readyFit() { const o = liveLook(); o.off = [0, 0, 0]; K = { o, st: 'swing', ph: -1.57, x: -34, dy: 0, vy: 0, age: 0, h: [], rot: 0, miss: false, mid: partMiddle(c.form), blade: swordCells(o, c.handle, { only: 'blade' }), parts: C.PARTS.map(p => swordCells(o, c.handle, { only: p })) }; }
  function startFit() { C.startFit(c, metrics); keep(); readyFit(); K.dy = hang(); enter('fit'); }
  function swing() { K.st = 'swing'; K.ph = c.part % 2 ? 1.57 : -1.57; K.dy = hang(); K.vy = 0; K.age = 0; K.h = []; }
  function next() { K.miss = false; keep(); if (c.part >= 3) K.st = 'rivet'; else if (c.part === 1 && first && !c.asked) { swing(); K.st = 'ask'; K.x = 0; } else swing(); ui(); }
  function tapFit(p) {
    idle = 0;
    if (K.st === 'swing') { if (K.age < 12) return; learned('drop'); K.x = K.h.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)); K.st = 'fall'; K.vy = 1; snd.drop(); return; }
    if (K.st === 'crook') {
      const side = p.x >= CX ? 1 : -1, i = c.part, y = FY - (K.mid[i] - GY), r = C.knockPart(c, side); hit = { x: CX + side * (i ? 8 : 27), y, heavy: false, a: 0 }; snd.rivet(); st.kick(2); ps.burst(CX + side * (i ? 6 : 25), y, 8);
      if (r === 'true') { snd.snug(); next(); } else { tell(r === 'closer' ? '挪过来一点了，再敲一下。' : '敲反了！换另一边。', r === 'closer' ? 'calm' : 'oh'); keep(); ui(); } return;
    }
    if (K.st === 'rivet') {
      const y = FY - (K.mid[2] - GY) - 8, r = commit(c); if (!r?.ok) { snd.no(); tell(r?.reason === 'insufficient_materials' ? '料不够了，先回台面补料。' : '没能记下来，再敲一下。', 'oh'); return; }
      item = r.item; K.st = 'end'; hit = { x: CX, y, heavy: true, a: 0 }; snd.clang(true, 0.2); st.kick(7); ps.burst(CX, y, 40); ui();
    }
  }
  function stepFit() {
    if (K.st === 'swing') { K.ph += [0.028, 0.034, 0.04][c.part] * (first ? 0.86 : 1); K.x = Math.sin(K.ph) * 34; K.age += 1; K.h = [...K.h.slice(-3), K.x]; }
    if (K.st === 'fall') {
      K.vy += 0.75; K.dy += K.vy; const i = c.part, y = FY - (K.mid[i] - GY);
      if (Math.abs(K.x) <= 14 && K.dy >= 0) { K.dy = 0; const r = C.dropPart(c, K.x); if (r === 'true') { snd.fit(); st.kick(3); ps.burst(CX, y, 18, ['#ffffff', '#fff0a8', '#ffd56a']); if (first && i === 0) remark('咔的一下，真齐。'); next(); } else { K.st = 'crook'; snd.crooked(); st.kick(2); keep(); ui(); } }
      else if (Math.abs(K.x) > 14 && K.dy > FY) { C.dropPart(c, K.x); swing(); K.miss = true; snd.miss(); keep(); ui(); }
    }
    if (K.st === 'end' && ++K.rot > 24) reveal();
  }
  function drawFit() {
    const part = (S, dx, dy) => { for (let y = 0; y < SH; y++) { const Y = FY - (y - GY) + dy; if (Y + oy < 0 || Y + oy >= H) continue; for (let x = 0; x < SW; x++) { const col = S[y * SW + x]; if (col) P(CX - 40 + x + dx, Y, col); } } }, gl = GL[c.form];
    part(K.blade, 0, 0); for (let y = 0; y < gl + 9; y++) { const w = y > gl ? 1 : 3 - Math.floor(y / gl * 1.6); R(CX - w - 1, FY - y, w * 2 + 3, 1, INK); R(CX - w, FY - y, w * 2 + 1, 1, '#77808f'); R(CX - w, FY - y, 1, 1, '#c3ccd6'); }
    R(-400, 226, 1000, 400, '#5b3524'); R(-400, 226, 1000, 2, '#8a5637'); R(CX - 34, 210, 69, 26, INK); R(CX - 33, 211, 67, 24, '#4c5468'); R(CX - 33, 211, 67, 3, '#8e99ad'); for (const s of [-1, 1]) { R(CX + s * 27 - 5, 215, 10, 12, INK); R(CX + s * 27 - 4, 216, 8, 10, '#77808f'); }
    for (const i of [1, 2, 0]) if (i < c.part || (i === c.part && K.st === 'crook')) part(K.parts[i], c.off[i], 0);
    if (['swing', 'fall', 'ask'].includes(K.st)) {
      const x = CX + K.x, near = Math.abs(K.x) <= 5;
      if (K.st !== 'fall') { for (let k = -fy; k < 38; k++) P(CX + K.x * clamp(k / 38, 0, 1), k, k % 4 < 2 ? '#c9a26a' : '#7d5a34'); R(CX - 7, 0, 15, 4, '#5e5a68'); }
      for (let k = 58; k < FY - (c.part ? c.part * 8 : 0) - 4; k += 5) R(CX, k, near ? 2 : 1, 2, near ? '#ffe08a' : '#7a5a60'); part(K.parts[c.part], x - CX, K.dy);
    }
    drawHammerHead();
  }

  /* ---------- the sword itself ---------- */
  function reveal() {
    finishTip = workshopTips?.finishTip(item, metrics, live());
    mode = 'done'; A = 0; resultShown = false; st.stepTo(4); st.el.querySelector('.fb-exit')?.remove(); final = swordCells(swordLook(item), item.handle, { mark: !first }); snd.ding(); ps.clear();
    st.need(finishTip?.stats || live()); st.acts([]); talk();
  }
  function showResult() {
    if (resultShown) return;
    resultShown = true;
    const box = document.createElement('div'); box.className = 'fb-done';
    const heading = document.createElement('h3');
    heading.className='px-big'; heading.textContent = item.customName || item.patternName;
    box.append(heading, ...item.history.slice(0,4).map(text=>Object.assign(document.createElement('p'),{textContent:text}))); st.panel(box);
    st.acts([{ id: 'fb-done', text: first ? '递给布兰试剑' : '收下这把剑', kind: 'btn-gold', run: () => { if (st.closed) return; st.close(); done(item); } }]);
    if (finishTip) return;
    const n = live().filter(w => w.ok).length;
    tell(n === 3 ? '三样全中！掌柜，这把真漂亮！' : n === 2 ? '三样中了两样，拿得出手！' : '能使。下一把会更好。', 'grin');
  }
  function drawDone() {
    const f = st.free, h = f.y1 - f.y0, L = item.look.L + (two ? 90 : 62), top = f.y0 + Math.round((h - L) / 2) - fy, cy = f.y0 + h / 2 - fy, fall = A < 14 ? (14 - A) ** 2 * 0.4 : 0, k = A - 18;
    R(-400, -fy, 1000, H, '#2a1620');
    for (let r = 0; r < 16; r++) { const a = r * 0.3927 + (st.calm ? 0 : st.tick * 0.0015); for (let l = 26; l < Math.min(170, A * 7); l += 2) if (r % 2 || l % 4) P(CX + Math.cos(a) * l, cy + Math.sin(a) * l, r % 2 ? '#5a383d' : '#4c2f37'); }
    for (let y = 0; y < SH; y++) { const Y = top + y - (GY - item.look.L) + fall; for (let x = 0; x < SW; x++) { let col = final[y * SW + x]; if (!col) continue; if (k > 0 && k < 44 && col !== INK && Math.abs((GY - y) + x * 0.5 - k * 5.4) < 7) col = '#ffffff'; P(CX - 40 + x, Y, col); } }
  }

  /* ---------- loop and hands ---------- */
  st.resized = layout;
  st.step = () => {
    if (paused) return;
    A += 1; idle = st.ptr ? 0 : idle + 1; if (hit && ++hit.a > 16) hit = null;
    if (mode==='hammer' && soak != null) {
      soak++;
      if (soak===8) snd.hiss();
      if (soak===C.STEAM_START) snd.ding();
    }
    if (A % 9 === 1 && mode !== 'done') snd.hearth(mode === 'smelt' || mode === 'pour' ? 0.16 : 0.075);
    if (mode === 'quench') {
      if (A === 7) snd.quench(from);
      if (c.quench.boil && A === 16) { st.kick(9); ps.burst(CX, 110, 60, ['#ffffff', '#bfe6ea']); snd.crack(); }
    }
    if (mode === 'smelt') stepSmelt(); else if (mode === 'pour' && A > 46) startHammer(); else if (mode === 'quench' && A > 50) startGrind(); else if (mode === 'grind') stepGrind(); else if (mode === 'fit') stepFit(); else if (mode === 'done' && A >= 60 && !resultShown) showResult();
    talk();
  };
  st.draw = g => {
    if (!fb) return; fb.set(bg); ox = fx + st.sx; oy = fy + st.sy;
    if (mode === 'smelt') drawSmelt(); else if (mode === 'pour') drawPour(); else if (mode === 'hammer') drawHammer(); else if (mode === 'quench') drawQuench(); else if (mode === 'grind') drawGrind(); else if (mode === 'fit') drawFit(); else drawDone();
    ps.each(p => R(p.x, p.y, p.s, p.s, p.c)); g.putImageData(img, 0, 0);
    if (mode==='hammer' && document.fonts && !paused) {
      if(soak!=null) inkText(g,C.steamStage(soak)==='fine'?'提剑':'稳住',fx+90,fy+260,'#defbec');
      else {
        const fit=C.fitOf(c);
        inkText(g,fit<65?'成形 '+fit+' / 65':'成形 '+fit+'%',fx+90,fy+260,fit<65?'#ffda91':'#bcffdf');
        inkText(g,C.heatWord(c.heat),fx+141,fy+22,'#fff2d8');
      }
    }
    coach();
  };
  // First time: the rest of the stage goes dim and a finger shows the move. Later it only helps someone who is stuck.
  function coach() {
    const wait = first && !seen[now.key] ? 40 : 480, busy = st.ptr || idle < wait || !['smelt', 'hammer', 'grind', 'fit'].includes(mode);
    st.el.classList.toggle('nudge', !!now.button && idle > (first ? 30 : 240)); if (busy || (!now.hand)) return;
    if (first && now.spot && !seen[now.key]) st.spot(now.spot[0] + fx, now.spot[1] + fy, now.spot[2], Math.min(0.5, (idle - wait) / 40));
    const k = ((idle - wait) % 84) / 60; if (k <= 1) { const [x, y, pressed] = now.hand(k); st.hand(x + fx, y + fy, pressed); }
  }
  st.down = p => { if (paused) return; const q = local(p); note = null; if (mode === 'smelt' && q.y > 200) blowing = true; if (mode === 'fit') tapFit(q); };
  let nextSkim = 0;
  st.move = (p, px, py) => {
    if (paused) return;
    if (mode === 'hammer' && canTime()) {
      if (p.y-p.y0>42) {
        if (soak==null) { soak=0; note=voice=null; }
      } else soak=null;
    }
    if (mode !== 'smelt' || blowing) return;
    const dx = p.x - px, dy = p.y - py, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
    for (let k = 1; k <= n; k++) for (const b of blobs) if (Math.hypot(b.x + fx - px - dx * k / n, b.y + fy - py - dy * k / n) < b.r + 7) {
      b.vx += (dx * 0.55 - b.vx) * 0.5; b.vy += (dy * 0.55 - b.vy) * 0.5;
      if (st.tick >= nextSkim && (dx || dy)) { snd.skim(); nextSkim = st.tick + 10; }
    }
  };
  st.up = (p, cancelled) => {
    const steam = soak;
    soak = null;
    blowing = false;
    if (paused) return;
    if (mode === 'grind') { if (C.edgeOf(c).mean > 0.12) learned('grind'); keep(); ui(); }
    if (mode !== 'hammer' || cancelled) return; const dy = p.y - p.y0, q = local({ x: p.x0, y: p.y0 });
    if (p.far > 9) { if (dy < -32) fold(); else if (dy > 42) dunk(steam); return; }
    if (Math.abs(q.x - CX) < 54 && q.y > BY - disp.len - 22 && q.y < BY + 16) smash(q, p.held >= C.HEAVY_MS);
  };
  blobs = c.up.map((g, i) => blob(g, (i + 0.35) / c.up.length));
  layout(); if (mode === 'grind') startGrind(); else if (mode === 'fit') { readyFit(); K.dy = hang(); if (c.off[c.part]) { K.st = 'crook'; } else next(); enter('fit'); } else enter(mode);
  if (first && mode === 'smelt' && !c.took && !opened) remark('料给你了，我就在边上看着。');
  st.el.bench = { craft: c, get mode() { return mode; }, get blobs() { return blobs; }, get disp() { return disp; }, get K() { return K; }, get G() { return G; }, get origin() { return [fx, fy]; }, at, stage: st };
  return { close: () => st.close(), el: st.el };
}
