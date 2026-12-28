// node doorshots.cjs 输出目录：两扇新门进出，各取换画面前后的连续帧（每帧 1/30 秒），给 tools/measure.py 量脚位和人高
const { chromium } = require('playwright'), path = require('node:path'), fs = require('node:fs'), DR = ['../../royal/play/drive.cjs', '../../halls/play/drive.cjs', './drive.cjs'].map((f) => require(f)), out = path.resolve(process.argv[2]), file = path.join(__dirname, 'index.html'), M = JSON.parse(fs.readFileSync(path.join(__dirname, '../market.json'))), spot = (id) => M.spots.find((q) => q.id === id).at;
const AT = { 'front-in': ['?at=front', 'mk-bakery'], 'front-out': ['?at=shop-in'], 'tavern-in': ['?at=tavern', 'mk-tavern'], 'tavern-out': ['?at=tavern-in'] };
(async () => {
  fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch(), J = {};
  await Promise.all(Object.entries(AT).map(async ([d, [q, to]]) => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage(); await p.clock.install({ time: new Date('2026-12-27T10:00:00') }); await p.goto('file://' + file + q); for (let i = 0; i < 100 && !await p.evaluate(() => !!(window.__MARKET__ && window.__HALLS__?.engine?.sim)); i++) { await p.clock.runFor(50); await new Promise((r) => setTimeout(r, 50)); }
    await p.clock.pauseAt(new Date('2026-12-27T10:01:00')); await p.clock.runFor(500); for (const f of DR) await p.evaluate(f);
    const go = async (f, a) => { await p.evaluate(([f, a]) => { window.__D__ = 0; window[f](a).then((r) => { window.__D__ = r; }); }, [f, a]); for (let i = 0; i < 400 && !await p.evaluate(() => window.__D__); i++) await p.clock.runFor(33); }; await go(to ? '__GO__' : '__IN2__', to ? spot(to) : 'exit'); await p.clock.runFor(300);
    const area = () => p.evaluate(() => __HALLS__.engine.area), a0 = await area(), R = [], shot = async () => { R.push({ png: await p.screenshot(), ...await p.evaluate(() => ({ area: __HALLS__.engine.area, foot: __FOOT__().map((v) => +v.toFixed(1)) })) }); };
    if (!to) await p.keyboard.down('ArrowDown'); await shot(); if (to) await p.evaluate(() => document.getElementById('btn-ctx-primary').click());
    let left = 14; for (let i = 0; i < 90 && left > 0; i++) { await p.clock.runFor(33); const n = await area(); if (n !== a0) left--; await shot(); if (n === a0 && R.length > 4) R.shift(); }
    J[d] = R.map((r, i) => { fs.writeFileSync(`${out}/${d}-${String(i).padStart(2, '0')}.png`, r.png); return { area: r.area, foot: r.foot }; });
  })); fs.writeFileSync(`${out}/all.json`, JSON.stringify(J)); await b.close();
})();
