// node test.cjs [index.html] [输出目录]：真浏览器里用方向键走完整条路，查卡住、报错、互动、闪面、换尺寸
const { chromium } = require('playwright'), path = require('node:path'), fs = require('node:fs');
const file = path.resolve(process.argv[2] || path.join(__dirname, 'index.html')), out = path.resolve(process.argv[3] || '/tmp/royal-test'), only = process.argv[4]; fs.mkdirSync(out, { recursive: true });
const DRIVE = require('./drive.cjs');
const jobs = {
  // 出铺门 → 广场 → 公会门 → 拱门 → 河岸 → 后巷 → 原路回铺
  async walk(b) {
    const { p, er } = await open(b, 390, 844, '?at=street'); const N = await p.evaluate(() => window.__DISTRICT__.nav.stops), R = [];
    for (const [n, at, side] of N) { R.push(n + ':' + await p.evaluate(([a, s]) => window.__GO__(a, s), [at, side])); await p.waitForTimeout(650); await p.screenshot({ path: `${out}/walk-${String(R.length).padStart(2, '0')}-${n}.png` }); }
    const g = await p.evaluate(() => window.__LOG__); return [R.every((r) => r.endsWith('到')) && !g.off && !g.stuck.length && !er.length, R.join(' '), JSON.stringify(g), er];
  },
  // 互动点逐个按
  async talk(b) {
    const { p, er } = await open(b, 390, 844, '?at=square'), R = []; let ok = true;
    for (const [id, at, side] of await p.evaluate(() => window.__DISTRICT__.nav.near)) {
      const g = await p.evaluate(([a, s]) => window.__GO__(a, s), [at, side]); await p.waitForTimeout(250); const near = await p.evaluate(() => window.__DISTRICT__.engine.nearby?.id); let r = 'x';
      if (near) { await p.click('#btn-ctx-primary', { timeout: 2000 }).catch(() => { r = '按不到'; }); await p.waitForTimeout(260); r = await p.evaluate(() => { const o = document.getElementById('overlay-layer'); return !o.hidden ? '面板:' + o.innerText.trim().slice(0, 14).replace(/\s+/g, ' ') : window.__DISTRICT__.engine.area === 'shop' ? '进铺' : '说:' + window.__DISTRICT__.state().speech; }); await p.screenshot({ path: `${out}/talk-${id}.png` }); }
      if (g !== '到' || near !== id || r === '说:null') ok = false; R.push(`${id}→${near} ${g} ${r}`);
      if (r.startsWith('面板')) { await p.evaluate(() => { const o = document.getElementById('overlay-layer'); (o.querySelector('[data-close],.close,.btn-close') || [...o.querySelectorAll('button')].find((q) => /关闭|离开|返回|×|✕|知道|告辞/.test(q.textContent)))?.click(); }); await p.waitForTimeout(200); if (!await p.evaluate(() => document.getElementById('overlay-layer').hidden)) { ok = false; R.push('面板关不掉'); await p.keyboard.press('Escape'); } } else if (r === '进铺') break; else await p.evaluate(() => { while (window.__DISTRICT__.tap()); });
    }
    return [ok && !er.length, R.join('\n   '), er];
  },
  // 乱按 45 秒：不能掉出地面、不能卡死
  async monkey(b, at = 'arch') {
    const { p, er } = await open(b, 390, 844, '?at=' + at); const r = await p.evaluate(async () => { const D = window.__DISTRICT__, K = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']; let off = 0, n = 0, flips = 0, s0 = 'front', nan = 0; const seen = new Set(), end = performance.now() + 45000; let next = 0, on = []; await new Promise((ok) => { const f = () => { const t = performance.now(); if (t > next) { on.forEach((k) => window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: k }))); on = [K[Math.random() * 4 | 0]]; if (Math.random() < 0.6) on.push(K[Math.random() * 4 | 0]); on.forEach((k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k }))); next = t + 120 + Math.random() * 1100; } const l = D.engine.sim.leader, s = D.state().side; if (D.engine.area === 'overworld') { const x = l.x - 735, y = l.y - 3074; if (!D.nav.onFloor(s, x, y)) off++; if (!(x === x)) nan++; if (s !== s0) { flips++; s0 = s; } seen.add((x >> 5) + ',' + (y >> 5)); } n++; t < end ? requestAnimationFrame(f) : ok(); }; f(); }); return { off, nan, flips, frames: n, cells: seen.size, area: D.engine.area }; });
    return [!r.off && !r.nan && !er.length && r.cells > 12, JSON.stringify(r), er];
  },
  monkey2: (b) => jobs.monkey(b, 'quay'),
  // 街上逐个打开底栏和设置，再在 4 倍降速下量帧率
  async ui(b) {
    const { p, er, c } = await open(b, 390, 844, '?at=quay'), R = []; let ok = true;
    for (const id of await p.evaluate(() => [...document.querySelectorAll('#world-app button')].filter((q) => q.offsetParent && q.id && q.id !== 'btn-ctx-primary').map((q) => q.id))) { await p.click('#' + id); await p.waitForTimeout(250); const o = await p.evaluate(() => !document.getElementById('overlay-layer').hidden); await p.screenshot({ path: `${out}/ui-${id}.png` }); if (o) { await p.evaluate(() => { const o = document.getElementById('overlay-layer'); (o.querySelector('[data-close],.close,.btn-close') || [...o.querySelectorAll('button')].find((q) => /关闭|离开|返回|×|✕|知道|告辞|合上/.test(q.textContent)))?.click(); }); await p.waitForTimeout(150); if (!await p.evaluate(() => document.getElementById('overlay-layer').hidden)) { ok = false; R.push(id + '关不掉'); await p.keyboard.press('Escape'); } } R.push(id + (o ? '面板' : '—')); }
    const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await p.keyboard.down('ArrowLeft'); const f = await p.evaluate(() => new Promise((k) => { let n = 0; const t0 = performance.now(), q = (t) => { n++; t - t0 < 4000 ? requestAnimationFrame(q) : k(Math.round(n / 4)); }; requestAnimationFrame(q); })); await p.keyboard.up('ArrowLeft'); R.push('4 倍降速帧率 ' + f); return [ok && !er.length, R.join(' '), er];
  },
  // 手指拖动走路；点一下跳过说话
  async touch(b) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }), p = await c.newPage(), er = []; p.on('pageerror', (e) => er.push(e.message)); await p.goto('file://' + file + '?at=lane'); await p.waitForFunction(() => window.__DISTRICT__?.engine?.sim); await p.waitForTimeout(900); const cdp = await c.newCDPSession(p), pos = () => p.evaluate(() => { const l = window.__DISTRICT__.engine.sim.leader; return [l.x, l.y]; }), t = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const a = await pos(); await t('touchStart', 200, 600); for (let i = 0; i < 12; i++) await t('touchMove', 200 + i * 4, 600 + i); await p.waitForTimeout(700); const m = await pos(); await t('touchEnd'); await p.waitForTimeout(400); const e = await pos(); await p.waitForTimeout(300); const f = await pos();
    await p.evaluate(DRIVE); await p.evaluate(() => window.__GO__(window.__DISTRICT__.nav.near.find((q) => q[0] === 'lamp-door')[1])); await p.waitForTimeout(250); await p.tap('#btn-ctx-primary'); await p.waitForTimeout(200); const s1 = await p.evaluate(() => window.__DISTRICT__.state().speech); await p.tap('#game-cv', { position: { x: 200, y: 600 } }); await p.waitForTimeout(200); const s2 = await p.evaluate(() => window.__DISTRICT__.state().speech); return [m[0] - a[0] > 60 && Math.hypot(f[0] - e[0], f[1] - e[1]) < 0.5 && !!s1 && s1 !== s2 && !er.length, `拖动走了 ${Math.round(m[0] - a[0])}，松手停稳；说话「${s1}」→「${s2}」`, er];
  },
  // 铺子里每个互动点都按一遍，面板能开能关
  async shop(b) {
    const { p, er } = await open(b, 390, 844, ''), R = [], seen = new Set(); let ok = true; const spots = []; for (let y = 200; y < 700; y += 26) for (let x = 40; x < 440; x += 26) spots.push([x, y]);
    const found = await p.evaluate((L) => { const D = window.__DISTRICT__, e = D.engine, o = {}; for (const [x, y] of L) { const n = e.findNearestInteractable({ ...D.save(), location: { ...D.save().location, x, y } }); if (n && !(n.id in o)) o[n.id] = [x, y]; } return o; }, spots);
    for (const [id, [x, y]] of Object.entries(found)) { if (/exit/.test(id)) continue; await p.evaluate(([x, y]) => window.__DISTRICT__.mutate((s) => { s.location.x = x; s.location.y = y; }), [x, y]); await p.waitForTimeout(120); const near = await p.evaluate(() => window.__DISTRICT__.engine.nearby?.id); if (!near || seen.has(near)) continue; seen.add(near); await p.click('#btn-ctx-primary', { timeout: 1500 }).catch(() => { ok = false; }); await p.waitForTimeout(350); const open = await p.evaluate(() => !document.getElementById('overlay-layer').hidden); await p.screenshot({ path: `${out}/shop-${near}.png` }); if (open) { await p.evaluate(() => { const o = document.getElementById('overlay-layer'); (o.querySelector('[data-close],.close,.btn-close') || [...o.querySelectorAll('button')].find((q) => /关闭|离开|返回|×|✕|知道|告辞|合上|先不/.test(q.textContent)))?.click(); }); await p.waitForTimeout(250); if (!await p.evaluate(() => document.getElementById('overlay-layer').hidden)) { await p.keyboard.press('Escape'); await p.waitForTimeout(150); if (!await p.evaluate(() => document.getElementById('overlay-layer').hidden)) { R.push(near + ' 关不掉'); ok = false; break; } } } R.push(near + (open ? '面板' : '—')); }
    return [ok && !er.length && seen.size > 2, R.join(' '), er];
  },
  // 布兰、莉雅同行：过拱门也跟得上，不穿墙、不掉队
  async mates(b) {
    const { p, er } = await open(b, 390, 844, '?at=street'), R = []; let ok = true; await p.evaluate(() => window.__DISTRICT__.mutate((s) => { s.bran.following = true; s.lea.followingPlayer = true; s.lea.state = 'walkingToBridge'; })); await p.waitForTimeout(500);
    for (const [n, a, s] of [['广场', [860, 590], 'front'], ['拱', null, null], ['巷', null, null]]) { const at = a || await p.evaluate((n) => window.__DISTRICT__.nav.stops.find((q) => q[0] === (n === '拱' ? '河岸' : '后巷')).slice(1), n), g = await p.evaluate(([a, s]) => window.__GO__(a, s), a ? [a, s] : at); await p.waitForTimeout(700); const d = await p.evaluate(() => { const D = window.__DISTRICT__, s = D.save(), l = D.engine.sim.leader, f = (q) => Math.round(Math.hypot(q.x - l.x, q.y - l.y)); return [f(s.bran), f(s.lea)]; }); if (g !== '到' || d[0] > 95 || d[1] > 150) ok = false; R.push(n + g + d); await p.screenshot({ path: `${out}/mates-${n}.png` }); }
    return [ok && !er.length, R.join(' '), er];
  },
  // 不同屏幕，外加中途转屏
  async sizes(b) {
    const R = []; let ok = true; for (const [w, h] of [[360, 640], [430, 932], [820, 1180], [844, 390], [1440, 900]]) { const { p, er, c } = await open(b, w, h, '?at=guild'); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/size-${w}x${h}.png` }); await p.setViewportSize({ width: h, height: w }); await p.waitForTimeout(400); const q = await p.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, document.getElementById('game-cv').width > 0]); if (er.length || q.includes(false)) ok = false; R.push(`${w}x${h}:${q}${er}`); await c.close(); } return [ok, R.join(' ')];
  },
  // 两位掌柜、存档刷新、进出铺子、帧率
  async misc(b) {
    const { p, er } = await open(b, 390, 844, '?at=quay&who=ryan'), R = []; let ok = true; const T = (n, v) => { if (!v) ok = false; R.push(n + (v ? '✓' : '✗')); };
    T('河岸起步在背面', await p.evaluate(() => window.__DISTRICT__.state().side === 'back')); const a = await p.evaluate(() => window.__GO__([250, 470], 'front')); T('河岸走回街上:' + a, a === '到'); await p.evaluate(() => window.__GO__([160, 368], 'front')); await p.keyboard.down('ArrowUp'); await p.waitForTimeout(900); await p.keyboard.up('ArrowUp'); T('从门进铺', await p.evaluate(() => window.__DISTRICT__.engine.area === 'shop')); await p.screenshot({ path: `${out}/misc-shop.png` });
    await p.waitForTimeout(500); await p.keyboard.down('ArrowDown'); await p.waitForTimeout(1500); await p.keyboard.up('ArrowDown'); const o = await p.evaluate(() => { const e = window.__DISTRICT__.engine; return [e.area, Math.round(e.sim.leader.x - 735), Math.round(e.sim.leader.y - 3074)]; }); T('出铺回到街上:' + o, o[0] === 'overworld' && Math.abs(o[1] - 160) < 60); await p.screenshot({ path: `${out}/misc-street.png` });
    const f = await p.evaluate(() => new Promise((k) => { let n = 0, m = 0, l = performance.now(); const t0 = l, q = (t) => { m = Math.max(m, t - l); l = t; n++; t - t0 < 3000 ? requestAnimationFrame(q) : k([Math.round(n / 3), Math.round(m)]); }; requestAnimationFrame(q); })); R.push('帧率/最长帧 ' + f); return [ok && !er.length, R.join(' '), er];
  }
};
async function open(b, w, h, q) { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }), p = await c.newPage(), er = []; p.on('pageerror', (e) => er.push(e.message)); p.on('console', (m) => m.type() === 'error' && er.push(m.text())); await p.goto('file://' + file + q); await p.waitForFunction(() => window.__DISTRICT__?.engine?.sim, null, { timeout: 15000 }); await p.waitForTimeout(700); await p.evaluate(DRIVE); return { c, p, er }; }
(async () => { const b = await chromium.launch(); let bad = 0; await Promise.all(Object.entries(jobs).filter(([n]) => !only || only.split(',').includes(n)).map(async ([n, f]) => { const [ok, ...r] = await f(b).catch((e) => [false, e.message]); if (!ok) bad++; console.log(ok ? '通过' : '✗ 失败', n, '\n  ', ...r); })); await b.close(); process.exit(bad ? 1 : 0); })();
