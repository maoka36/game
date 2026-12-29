// node docs/collab/claude/a09/play/test-maeve.cjs [上一轮的 faces/play/index.html]
// 旧测试进页面先固定等 900 毫秒再看梅芙「在忙」，机器一慢就会看晚。这里不等固定时间：页面一开就逐帧记下她真实的动作和脸，等记录里出现那一段再判断。
// 记录只由测试注入，页面和正式包里都没有。
const { chromium } = require('playwright'), path = require('node:path'), page = path.resolve(process.argv[2] || path.join(__dirname, '../../faces/play/index.html')); let bad = 0; const ok = (c, t, x = '') => { if (!c) bad++; console.log(c ? '✓' : '✗', t, x); };
const watch = () => { window.__LOG__ = []; const f = () => { try { const H = window.__HALLS__, a = H?.rooms?.state?.()?.acts?.maeve, m = window.__FACES__?.mood.get('maeve'); if (a && H.engine.area === 'lamp-backroom') { const act = /^[a-z]+/.exec(a)[0], L = window.__LOG__, l = L.at(-1); if (l?.act === act) { l.to = performance.now(); l.n++; l.faces[m] = (l.faces[m] || 0) + 1; l.last = m; } else L.push({ act, from: performance.now(), to: performance.now(), n: 1, faces: { [m]: 1 }, last: m }); } } catch {} requestAnimationFrame(f); }; requestAnimationFrame(f); };
async function run(b, name, slow) {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })).newPage(), er = []; p.on('pageerror', (e) => er.push(e.message)); await p.addInitScript(watch); if (slow) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: slow }); await p.goto('file://' + page + '?at=backroom');
  const seen = (act, face) => p.waitForFunction(([a, f]) => { const i = __LOG__.findIndex((q) => q.act === a); return i >= 0 && !!(f ? __LOG__[i].last === f : __LOG__.length > i); }, [act, face], { timeout: 25000, polling: 'raf' }).then(() => true, () => false);
  const A = await seen('busy'), B = await seen('invite', 'smile'), C = await seen('wait', 'calm'), L = await p.evaluate(() => __LOG__.map((q) => ({ ...q, ms: Math.round(q.to - q.from) }))), at = (a) => L.find((q) => q.act === a);
  ok(A && !at('busy').faces.smile, `${name}：先在忙，忙的时候不笑`); ok(B, `${name}：请人坐时才笑`); ok(C, `${name}：等着时收回`); const o = L.map((q) => q.act).join(' → '); ok(/^busy → notice.*invite → wait/.test(o), `${name}：顺序`, o); ok(!er.length, `${name}：没有报错`, er[0]);
  console.log('  记录', L.map((q) => `${q.act} ${q.ms}ms ${q.n}帧 ${Object.entries(q.faces).map((e) => e.join('×')).join(' ')}`).join(' | ')); return at('busy');
}
(async () => { const b = await chromium.launch(); await Promise.all([run(b, '正常机器', 0), run(b, '慢 4 倍', 4)]); await b.close(); console.log(bad ? `${bad} 项没过` : '全部通过'); process.exit(bad ? 1 : 0); })();
