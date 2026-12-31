// 真机操作检查：node capital/next-blade/second-scenes/tests/check.mjs <宽x高> <哪几段，用加号隔开>   先跑 build.mjs
// 每段查四件事：中途跳过、完整演完、暂停再接着演、减弱动态。看人和镜头有没有归位、控制权有没有交还、报没报错。
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), file = 'file://' + path.resolve(fileURLToPath(import.meta.url), '../../../../../dist/next-second/index.html');
const [size = '390x844', which = 'receive+finn'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), bad = [], log = [];
const WANT = { receive: ['lamp-backroom', 136, 273], finn: ['shop', 226, 350], pass: ['shop', 178, 402], rework: ['shop', 178, 402], sign: ['shop', 178, 402], patrol: ['capital', 186, 402], ending: ['capital', 186, 402] };
const CALL = { receive: 'S.receive({})', finn: 'S.finn({})', pass: 'S.inspect(I,{ok:true})', rework: "S.inspect(T,{ok:false,reason:{code:'two'}})", sign: "S.inspect.sign(I,{receiptNo:'t'})", patrol: 'S.patrol(I)', ending: 'S.ending(I)' };
const browser = await chromium.launch();
async function open(calm) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: calm ? 'reduce' : 'no-preference' }), p = await ctx.newPage();
  p.on('pageerror', e => bad.push(size + ' 报错 ' + e.message)); p.on('console', m => m.type() === 'error' && bad.push(size + ' 报错 ' + m.text())); await p.goto(file); await p.waitForFunction('globalThis.__SS_TEST__?.world.ready', null, { timeout: 40000 }); await p.click('[data-part=shop]'); await p.evaluate("__SS_TEST__.world.phase='test'"); return p;
}
const go = (p, key) => p.evaluate(`(()=>{const S=__SS_TEST__.scenes,I={orderId:'o',itemId:'i',grip:'one',weight:12,handle:'wood'},T={...I,grip:'two'};globalThis.R=null;${CALL[key]}.then(r=>{R=r});})()`);
const state = p => p.evaluate(`(()=>{const s=__SS_TEST__.show,A=__SS_TEST__.world.A;return{locked:s.locked,scene:!!s.scene,held:s.held,at:[s.area,Math.round(s.me.x),Math.round(s.me.y)],fx:!!s.me.fx?.hand,paused:__SS_TEST__.scenes.paused,step:Object.hasOwn(s.engine,'step'),actors:Object.fromEntries(Object.entries(A).filter(([,a])=>a.on).map(([k,a])=>[k,[a.area,Math.round(a.x),Math.round(a.y),!!a.item,!!a.path]])),r:globalThis.R}})()`);
const near = (a, b) => a[0] === b[0] && Math.hypot(a[1] - b[1], a[2] - b[2]) < 3;
async function settled(p, key, how) {
  await p.waitForFunction('globalThis.R', null, { timeout: 45000 }).catch(() => bad.push(`${size} ${key} ${how} 等不到演完`)); await p.waitForTimeout(250); const s = await state(p), tag = `${size} ${key} ${how}`;
  if (s.locked || s.scene || s.fx || s.paused || s.step) bad.push(tag + ' 没交还控制 ' + JSON.stringify(s)); if (!near(s.at, WANT[key])) bad.push(tag + ' 掌柜没归位 ' + s.at); if (!s.r?.ok) bad.push(tag + ' 没演成'); if (Object.values(s.actors).some(a => a[4])) bad.push(tag + ' 还有人没走完'); if (!s.r) { console.log(bad.join('\n'), JSON.stringify(s)); process.exit(1); } return s;
}
// 挡路：先把掌柜放到碍事的地方再开演，看有没有人卡住。写法 finn@170,380
const block = async (word, p) => { const [key, at] = word.split('@'), [x, y] = at.split(',').map(Number), [area] = WANT[key]; await p.evaluate(`(()=>{const s=__SS_TEST__.show;if(s.area!=='${area}')s.enter('${area}',${x},${y});s.put(${x},${y})})()`); await p.waitForTimeout(200); await go(p, key); const tap = setInterval(() => p.touchscreen.tap(w / 2, h * 0.5).catch(() => {}), 700); await settled(p, key, '从 ' + at + ' 开演'); clearInterval(tap); const n = await p.evaluate('__SS_TEST__.show.stats?.stuck||0'); if (n) bad.push(`${size} ${word} 卡住 ${n} 次`); };
const run = async (key, p) => {
  if (key.includes('@')) return block(key, p);
  await go(p, key); await p.waitForTimeout(1600); await p.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='跳过').click()"); const a = await settled(p, key, '跳过');
  await go(p, key); await p.waitForTimeout(1300); await p.evaluate('__SS_TEST__.scenes.pause(true)'); const x = await p.evaluate('__SS_TEST__.show.time'); await p.waitForTimeout(500); if (await p.evaluate('__SS_TEST__.show.time') !== x) bad.push(`${size} ${key} 暂停没停住`); await p.evaluate('__SS_TEST__.scenes.pause(false)');
  const t = Date.now(); const tap = setInterval(() => p.touchscreen.tap(w / 2, h * 0.5).catch(() => {}), 700); const b = await settled(p, key, '演完'); clearInterval(tap); if (JSON.stringify(a.actors) !== JSON.stringify(b.actors)) bad.push(`${size} ${key} 跳过和演完落点不同 ${JSON.stringify(a.actors)} / ${JSON.stringify(b.actors)}`); log.push(`${size} ${key} 点着看 ${((Date.now() - t) / 1000).toFixed(1)} 秒`);
};
const keys = which.split('+'), p = await open(false); for (const k of keys) await run(k, p);
if (process.argv[4] !== 'quick') { const q = await open(true); for (const k of keys) { await go(q, k); const tap = setInterval(() => q.touchscreen.tap(w / 2, h * 0.5).catch(() => {}), 500); await settled(q, k, '减弱动态'); clearInterval(tap); } }
if (which.includes('sign')) { const r = await p.evaluate("__SS_TEST__.scenes.inspect.sign({grip:'one'},{})"); if (r.ok || r.reason !== 'no-receipt') bad.push('没有收据也演了签收'); }
console.log(log.join('\n')); console.log(bad.length ? '有问题：\n' + bad.join('\n') : `${size} ${which} 通过`); await browser.close(); process.exit(bad.length ? 1 : 0);
