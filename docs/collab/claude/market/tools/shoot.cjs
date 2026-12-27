// 出灰模：node shoot.cjs views.json 输出目录   （需要 three 与 playwright；THREE 指向 three/build）。取自第六轮 royal/tools/shoot.cjs
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http');
(async () => { const V = JSON.parse(fs.readFileSync(process.argv[2])), O = process.argv[3]; fs.mkdirSync(O, { recursive: true }); const only = process.argv.slice(4);
  const s = http.createServer((q, r) => { const n = q.url.slice(1), f = n.startsWith('three') ? path.join(process.env.THREE, n) : path.join(__dirname, n); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': n.endsWith('html') ? 'text/html' : 'text/javascript' }); r.end(b); }); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 400)));
  await p.goto(`http://localhost:${s.address().port}/render.html`); await p.waitForFunction('window.ready', null, { timeout: 20000 });
  for (const [n, o] of Object.entries(V)) { if (only.length && !only.includes(n)) continue; const r = await p.evaluate((q) => window.shot(q), o); for (const k of ['color', 'id', 'nz']) fs.writeFileSync(`${O}/${n}_${k}.png`, Buffer.from(r[k].split(',')[1], 'base64')); fs.writeFileSync(`${O}/ids.json`, JSON.stringify(r.ids)); console.log(n, 'ok'); }
  await b.close(); s.close(); })();
