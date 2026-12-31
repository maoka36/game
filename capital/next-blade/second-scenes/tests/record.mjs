// 连续录像：node capital/next-blade/second-scenes/tests/record.mjs <宽x高> <输出.mp4> <剧本> [网址参数]
// 用假时钟一格一格走，每秒 20 格，机器再忙也不掉帧。走路是真的按着摇杆推，不改坐标。剧本：f 接票到开炉，g 验剑到签收，h 试剑到收章，all 从头到尾
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), file = 'file://' + path.resolve(fileURLToPath(import.meta.url), '../../../../../dist/next-second/index.html');
const [size, out, play, query = ''] = process.argv.slice(2), [w, h] = size.split('x').map(Number), FPS = 20, DPR = +(process.env.DPR || 2);
const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: DPR, hasTouch: true, isMobile: true }), p = await ctx.newPage(); p.on('pageerror', e => console.log('报错', e.message)); p.on('console', m => m.type() === 'error' && console.log('报错', m.text()));
await p.clock.install(); await p.goto(file + '?' + query); await p.waitForFunction('globalThis.__SS_TEST__?.world.ready', null, { timeout: 40000 }); await p.clock.pauseAt(await p.evaluate('Date.now()') + 300);
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-vf', 'crop=trunc(iw/2)*2:trunc(ih/2)*2', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const cdp = await ctx.newCDPSession(p); let n = 0;
const step = async () => { await p.clock.runFor(1000 / FPS); if (process.env.DRY) { n++; return; } const s = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 }); if (!ff.stdin.write(Buffer.from(s.data, 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); n++; };
const ev = f => p.evaluate(f), until = async (f, max = 60) => { for (let i = 0; i < max * FPS; i++) { if (await ev(f)) return; await step(); } console.log('等不到', f); }, wait = async s => { for (let i = 0; i < s * FPS; i++) await step(); };
// 页面里直接发触摸事件给摇杆：时钟停着时，走浏览器输入管道会一直等下一帧
const touch = (type, x, y) => p.evaluate(([type, x, y]) => { const cv = globalThis.__cv ||= document.elementFromPoint(innerWidth / 2, innerHeight * 0.66); const t = x == null ? [] : [new Touch({ identifier: 7, target: cv, clientX: x, clientY: y })]; cv.dispatchEvent(new TouchEvent(type.replace('touchS', 'touchs').replace('touchM', 'touchm').replace('touchE', 'touche'), { bubbles: true, cancelable: true, touches: t, targetTouches: t, changedTouches: t.length ? t : [new Touch({ identifier: 7, target: cv, clientX: 0, clientY: 0 })] })); }, [type, x, y]);
const mark = t => console.log((n / FPS).toFixed(1) + ' 秒', t);
// 真摇杆：手指不离屏，沿着点一路推。顶住东西不动了就像真人那样往旁边让两步
async function walk(points, area, stop = 'false') {
  const cx = w * 0.5, cy = h * 0.78; await touch('touchStart', cx, cy); let side = 1;
  for (const [x, y] of points) { let last = null, still = 0, dodge = 0; for (let i = 0; i < 14 * FPS; i++) {
    const [a, c, d, z] = await ev(`(()=>{const m=__SS_TEST__.show.me;return[m.x,m.y,m.area,${stop}]})()`), r = Math.hypot(x - a, y - c); if (d !== area || z || r < 14) break;
    still = last && Math.hypot(a - last[0], c - last[1]) < 1 ? still + 1 : 0; last = [a, c]; if (still > 4 && !dodge) { dodge = 9; side = -side; still = 0; console.log('  让一下', a | 0, c | 0); } const t = Math.atan2(y - c, x - a) + (dodge > 0 ? side * 1.25 : 0); if (dodge > 0) dodge--;
    await touch('touchMove', cx + Math.cos(t) * 46, cy + Math.sin(t) * 46); await step(); } }
  await touch('touchEnd', null); await step();
}
const free = '!__SS_TEST__.show.scene', HOME = [[1700, 218], [1440, 258], [1226, 294], [1213, 334], [1217, 356], [1194, 462], [1144, 492], [864, 622], [504, 592], [184, 382], [164, 366]];
// 点画面下方那颗金色按钮
const gold = () => p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); for (const t of ['pointerdown', 'pointerup']) e.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: x, clientY: y, pointerId: 9, pointerType: 'touch', isPrimary: true })); e.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y })); }, [w / 2, h * 0.885]);
const press = async sel => { const q = await p.$(sel); await q.click({ noWaitAfter: true, force: true }); };
if (play === 'f' || play === 'all') {
  if (process.env.SKIP) { await ev("[...document.querySelectorAll('button')].find(b=>b.textContent==='跳过')?.click()"); } else if (!query.includes('part=')) { mark('标题页'); await wait(1.2); await press('[data-go]'); await wait(0.5); } await until(free); mark('接票演完，从这里起自己走'); await wait(0.6); await walk([[176, 334]], 'lamp-backroom'); await wait(0.4); await walk(HOME, 'capital'); mark('走到七号铺门口'); await wait(0.5);
  if ((await ev('__SS_TEST__.show.area')) === 'capital') { await gold(); await until("__SS_TEST__.show.area==='shop'", 4); } mark('进铺'); await wait(0.8); await walk([[214, 352]], 'shop', '!!__SS_TEST__.show.scene'); mark('走到铁砧，芬恩开始'); await until(free); mark('示范完，轮到开炉'); await wait(1.6);
}
if (play === 'all' || play === 'out') {      // 接着 f：点开炉、挑一把合格的、写盘成功、自己走出门，一直到“完”
  if (play === 'all') { await gold(); await until("!!document.querySelector('[data-pick=ok12]')", 4); mark('开炉页（模拟）'); await press('[data-pick=ok12]'); } await until("!!document.querySelector('[data-pick=save]')", 60); mark('写盘页（模拟）'); await press('[data-pick=save]'); await until("__SS_TEST__.world.phase==='signed'", 60); await until(free); mark('签收完，自己出门'); await wait(0.4);
  await walk([[206, 440], [212, 516]], 'shop'); await wait(0.3); await gold(); await until("__SS_TEST__.show.area==='capital'", 4); mark('在 ' + await ev('__SS_TEST__.show.area')); await walk([[190, 396]], 'capital', '!!__SS_TEST__.show.scene'); await until("__SS_TEST__.world.phase==='done'", 110); mark('完');
}
if (play === 'g') { await until('!!__SS_TEST__.show.scene', 3); for (let i = 0; i < 90 * FPS; i++) { const s = await ev("[__SS_TEST__.world.phase,!!document.querySelector('[data-pick=save]')]"); if (s[1]) { mark('写盘页（模拟）'); await wait(1); await press('[data-pick=save]'); } if ((s[0] === 'signed' || s[0] === 'rework') && await ev(free)) break; await step(); } mark('收'); await wait(1.4); }
if (play === 'h') { await until('!!__SS_TEST__.show.scene', 3); await until("__SS_TEST__.world.phase==='done'", 110); mark('收'); }
ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close(); console.log(out, (n / FPS).toFixed(1) + ' 秒');
