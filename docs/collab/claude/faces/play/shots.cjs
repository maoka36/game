// node shots.cjs <输出目录>：对比图用的实机截图，旧脸、新脸、各表情，2 倍清晰度
const { chromium } = require('playwright'), path = require('node:path'); const out = process.argv[2];
(async () => { const b = await chromium.launch(); await Promise.all([['shop', 390, 844], ['shopL', 844, 390]].map(async ([n, w, h]) => {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })).newPage(); await p.goto('file://' + path.join(__dirname, 'index.html')); await p.waitForFunction(() => window.__FACES__ && window.__HALLS__?.engine?.sim); await p.waitForTimeout(900);
  if (n === 'shopL') { await p.click('.fc-box > .fc-btn'); return p.screenshot({ path: `${out}/menuL.png` }); }
  const eyes = () => p.waitForFunction(() => { const t = __HALLS__.engine.time, e = (s) => (t + s * 1.7) % 3.9; return e(0) > 0.5 && e(0) < 3.4 && e(4.1) > 0.5 && e(4.1) < 3.4; });   // 避开眨眼
  for (const [k, e, r] of [['old'], ['calm', 'calm', 'calm'], ['joy', 'joy', 'grin'], ['frown', 'frown', 'grit'], ['smile', 'smile', 'calm']]) { await p.evaluate(([k, e, r]) => { const m = __FACES__.mood; m.old = k === 'old'; if (e) { m.set('ella', e, 9); m.set('bran', r, 9); } }, [k, e, r]); await eyes(); await p.waitForTimeout(80); await p.screenshot({ path: `${out}/${k}.png` }); }
  await p.evaluate(() => { __FACES__.mood.old = false; __HALLS__.district.mutate((s) => { s.bran.following = true; s.bran.state = 'following'; }); }); await p.click('.fc-box > .fc-btn'); await p.keyboard.down('ArrowDown'); await p.waitForFunction(() => __HALLS__.engine.area === 'overworld'); await p.waitForTimeout(700); await p.keyboard.up('ArrowDown'); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/menu.png` });
})); await b.close(); })();
