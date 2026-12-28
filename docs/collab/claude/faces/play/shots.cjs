// node shots.cjs <输出目录>：对比图用的铺内实机截图：旧脸、平常、好剑、打坏。2 倍清晰度
const { chromium } = require('playwright'), path = require('node:path'); const out = process.argv[2];
(async () => { const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage(); await p.goto('file://' + path.join(__dirname, 'index.html')); await p.waitForFunction(() => window.__FACES__ && window.__HALLS__?.engine?.sim); await p.waitForTimeout(900);
  for (const k of ['old', 'calm', 'good', 'bad']) { await p.evaluate((k) => { const { mood, react } = __FACES__; mood.old = k === 'old'; mood.clear(); if (k === 'good' || k === 'bad') react(k, 12); }, k);
    await p.waitForFunction(() => { const t = __HALLS__.engine.time; return [0, 4.1, 1.3, 2.6].every((s) => { const e = (t + s * 1.7) % 3.9; return e > 0.2 && e < 3.8; }); }); await p.waitForTimeout(40); await p.screenshot({ path: `${out}/${k}.png` }); }   // 避开眨眼
  await b.close(); })();
