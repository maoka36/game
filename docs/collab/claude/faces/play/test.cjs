// node test.cjs [输出目录]：真浏览器。逐帧核对脸贴得准不准，再真的改存档触发每一种表情
const { chromium } = require('playwright'), path = require('node:path'), fs = require('node:fs'); const out = path.resolve(process.argv[2] || '/tmp/faces-test'); fs.mkdirSync(out, { recursive: true });
let bad = 0; const T = (n, v, x = '') => { if (!v) bad++; console.log(v ? '✓' : '✗', n, x); };
(async () => {
  const b = await chromium.launch(), er = [], c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), p = await c.newPage(); p.on('pageerror', (e) => er.push(e.message)); p.on('console', (m) => m.type() === 'error' && er.push(m.text()));
  await p.goto('file://' + path.join(__dirname, 'index.html')); await p.waitForFunction(() => window.__FACES__ && window.__HALLS__?.engine?.sim); await p.waitForTimeout(900);
  const get = (w) => p.evaluate((q) => __FACES__.mood.get(q), w), mut = (f, a) => p.evaluate(([f, a]) => __HALLS__.district.mutate((s) => new Function('s', 'a', f)(s, a)), [f, a]), shot = (n) => p.screenshot({ path: `${out}/${n}.png` }), calm = () => p.evaluate(() => { __FACES__.mood.set('ella', 'calm'); __FACES__.mood.set('bran', 'calm'); });
  const sword = (id, o) => mut('s.items[a.id] = { itemId: a.id, kind: "sword", owner: "warehouse", label: "测试", grade: 0, weight: 12, formed: true, sharpness: 20, toughness: 20, ...a.o }', { id, o });
  T('一进铺子两人都是平常脸', await get('ella') === 'calm' && await get('bran') === 'calm'); await shot('calm'); await p.waitForTimeout(150);
  for (const [n, o, want] of [['好剑（二等以上）', { grade: 2 }, 'joy'], ['一等剑', { grade: 1 }, 'smile'], ['没成形', { formed: false }, 'frown'], ['普通剑', { grade: 0 }, 'calm']]) { await calm(); await sword('sw-forged-' + want, o); await p.waitForTimeout(160); const g = await get('ella'); T(n + ' → ' + want, g === want, g); await shot(want === 'calm' ? 'plain' : want); }
  await calm(); await mut('s.bran.repaired = true'); await p.waitForTimeout(160); T('断剑修好 → 布兰咧嘴、艾拉浅笑', await get('bran') === 'grin' && await get('ella') === 'smile'); await shot('grin');
  await calm(); await mut('s.lea.deliveredItemId = "sw-forged-joy"'); await p.waitForTimeout(160); T('莉雅收了货 → 艾拉浅笑', await get('ella') === 'smile'); await calm(); await sword('sw-ok', { weight: 16 }); await mut('s.bran.assignedWeaponId = "sw-ok"'); await p.waitForTimeout(160); T('给他合手的剑（重 16）→ 咧嘴', await get('bran') === 'grin');
  await calm(); await sword('sw-big', { weight: 21 }); await mut('s.bran.assignedWeaponId = "sw-big"'); await p.waitForTimeout(160); T('给他太重的剑（重 21）→ 咬牙', await get('bran') === 'grit'); await shot('grit');
  await p.waitForTimeout(4200); T('过几秒回到平常脸', await get('bran') === 'calm' && await get('ella') === 'calm');
  // 面板开着不计时
  await p.evaluate(() => { document.getElementById('overlay-layer').hidden = false; __FACES__.mood.set('ella', 'joy', 1); }); await p.waitForTimeout(1500); const held = await get('ella'); await p.evaluate(() => { document.getElementById('overlay-layer').hidden = true; }); await p.waitForTimeout(1500); T('面板开着时表情等着，关掉才开始过', held === 'joy' && await get('ella') === 'calm');
  // 出门走一圈，走路时也是平常脸
  await mut('s.bran.following = true; s.bran.state = "following"'); await p.keyboard.down('ArrowDown'); await p.waitForFunction(() => __HALLS__.engine.area === 'overworld', null, { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(700); await shot('street-down'); await p.keyboard.up('ArrowDown'); await p.keyboard.down('ArrowRight'); await p.waitForTimeout(900); await shot('street-side'); await p.keyboard.up('ArrowRight'); T('走到街上', await p.evaluate(() => __HALLS__.engine.area) === 'overworld');
  const seen = await p.evaluate(() => new Promise((ok) => { const S = new Set(), t0 = performance.now(), f = () => { S.add(__FACES__.mood.get('bran')); performance.now() - t0 > 11000 ? ok([...S]) : requestAnimationFrame(f); }; f(); })); T('扛着超重剑跟着走，隔一阵咬一次牙', seen.includes('grit') && seen.includes('calm'), seen.join());
  // 样片按钮
  await calm(); await p.click('.fc-box > .fc-btn'); await shot('menu'); await p.click('text=剑打坏了'); T('按钮切表情', await get('ella') === 'frown'); await p.click('text=看旧脸'); T('看旧脸', await get('ella') === null); await shot('old'); await p.click('text=看新脸'); T('回新脸', await get('ella') === 'frown');
  const fps = await p.evaluate(() => new Promise((ok) => { let n = 0; const t0 = performance.now(), f = () => { n++; performance.now() - t0 > 2000 ? ok(Math.round(n / 2)) : requestAnimationFrame(f); }; f(); })); T('帧率', fps > 50, fps + ' fps'); T('没有报错', !er.length, er.join(' | ')); await b.close(); process.exit(bad ? 1 : 0);
})();
