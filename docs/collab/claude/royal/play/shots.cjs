// node shots.cjs [index.html] [../phone]：在真游戏里走一遍，按路线截 390×844（2 倍）手机画面，并写 frames.json
const { chromium } = require('playwright'), path = require('node:path'), fs = require('node:fs'), DRIVE = require('./drive.cjs');
const file = path.resolve(process.argv[2] || path.join(__dirname, 'index.html')), out = path.resolve(process.argv[3] || path.join(__dirname, '../phone')); fs.mkdirSync(out, { recursive: true });
const P = (e, n, h = 0) => [950 + e * Math.cos(Math.PI / 10) - n * Math.sin(Math.PI / 10), 384 - 0.5 * (e * Math.sin(Math.PI / 10) + n * Math.cos(Math.PI / 10)) - h];
const GO = [['铺内出门', 'shop', '从自家铺子出门'], ['门外街角', [200, 420], '第五轮的铁匠街，原图没动'], ['街口', [452, 470], '往右走，石板一路铺过去'], ['进广场', [700, 590], '镜头慢慢抬头，大钟楼先露出来'], ['石阶下', P(-40, -262), '抬头是金狮盾徽'], ['公会门前', P(0, -16, 54), '卫兵、柱廊、高处的吊灯'], ['沟边诺拉', P(214, -196), '下台阶，诺拉在水沟边'], ['拱门前', P(286, -60), '顺着水沟走到侧拱'], ['穿拱', P(286, 40), '过了中线，公会退成矮墙'], ['河岸', P(430, 176), '石桥和钟塔就在对岸'], ['桥头', P(668, 128), '路牌挂着青绿帽小灯'], ['后屋', P(964, 88), '循灯找到街灯公会']];
const BACK = [['回头路', P(760, 20), '石牌画金狮，指回广场'], ['回河岸', P(470, 150), '同一座桥，同一盏灯'], ['回穿拱', P(286, -40), '公会立起来，落点不变'], ['回广场', [880, 600], '路灯、告示板和卫兵都在原处'], ['回街角', [430, 450], '巷子尽头还是那片水'], ['回铺', [160, 368], '铁匠街七号']];
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), p = await c.newPage(), er = []; p.on('pageerror', (e) => er.push(e.message)); await p.goto('file://' + file); await p.waitForFunction(() => window.__DISTRICT__?.engine?.sim); await p.waitForTimeout(900); await p.evaluate(DRIVE);
  let n = 0; const list = []; const shot = async (name) => { const f = String(++n).padStart(2, '0') + '-' + name; await p.screenshot({ path: `${out}/${f}.png` }); return f; };
  for (const [group, L] of [['go', GO], ['back', BACK]]) for (const [name, at, text] of L) {
    if (at === 'shop') { await p.keyboard.down('ArrowDown'); await p.waitForTimeout(420); list.push([group, await shot(name), text]); await p.waitForTimeout(1300); await p.keyboard.up('ArrowDown'); await p.waitForFunction(() => window.__DISTRICT__.engine.area === 'overworld'); continue; }
    const r = await p.evaluate((a) => window.__GO__(a), at); if (r !== '到') throw Error(name + r); await p.waitForTimeout(950); list.push([group, await shot(name), text]);
    if (name === '拱门前') { for (const [e, f] of [[26, 'arch-a'], [29, 'arch-b']]) { await p.evaluate(([x, y]) => { const l = window.__DISTRICT__.engine.sim.leader; l.x = x + 735; l.y = y + 3074; }, P(286, e)); await p.waitForTimeout(f === 'arch-a' ? 1500 : 420); await p.screenshot({ path: `${out}/${f}.png` }); } }
  }
  const N = { go: [], back: [] }; for (const [g, f, t] of list) N[g].push([f, t, true]); fs.writeFileSync(out + '/frames.json', JSON.stringify(N, null, 1)); console.log(n, '张', er); await b.close();
})();
