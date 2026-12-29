/**
 * 浏览器实测：三尺寸低帧观感、转屏、旧档落入新实体。
 * 用法：node browser.mjs --url http://127.0.0.1:5173/capital/ --out DIR --version old|new --seed 20261230
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(join('/tmp/g4-browser', 'package.json'));
const puppeteer = require('puppeteer-core');

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => {
  if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1]]);
  return a;
}, []));

const URL = args.url;
const OUT = args.out;
const VERSION = args.version;
const SEED = Number(args.seed || 20261230);
const CHROME = args.chrome || '/usr/local/bin/google-chrome';
const SIZES = [[320, 568], [390, 844], [844, 390]];
const SAVE_POINTS = VERSION === 'new'
  ? [
    { name: 'westHouse', side: 'front', x: 628.2, y: 487.4 },
    { name: 'stairWest', side: 'front', x: 885, y: 504 },
    { name: 'eastHouse', side: 'front', x: 1440, y: 317 },
    { name: 'fountain-old-save', side: 'front', x: 1202, y: 590 },
    { name: 'lampHouse', side: 'front', x: 1818, y: 155.6 },
    { name: 'shopCorner', side: 'front', x: 290, y: 345 },
    { name: 'market-lamp-rim', side: 'front', x: 2532.9, y: 100.1 },
  ]
  : [
    { name: 'westHouse-old-floor?', side: 'front', x: 628.2, y: 487.4 },
    { name: 'stairWest', side: 'front', x: 885, y: 504 },
    { name: 'fountain', side: 'front', x: 1202, y: 590 },
    { name: 'square', side: 'front', x: 868, y: 540 },
    { name: 'shop-door', side: 'front', x: 160, y: 370 },
    { name: 'market-lamp-rim', side: 'front', x: 2532.9, y: 100.1 },
  ];

if (!URL || !OUT || !VERSION) {
  console.error('need --url --out --version');
  process.exit(2);
}

mkdirSync(OUT, { recursive: true });

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function snap(page) {
  return page.evaluate(() => window.__WORLD_TEST__.getSnapshot());
}

async function waitReady(page) {
  await page.waitForFunction(() => window.__WORLD_TEST__ && !document.getElementById('load'), { timeout: 30000 });
  await sleep(400);
}

async function injectStreetSave(page, point) {
  await page.evaluate((p) => {
    const key = 'forge_world_v01';
    const raw = localStorage.getItem(key);
    const s = raw ? JSON.parse(raw) : { version: 1 };
    s.version = 1;
    s.smith = { ...(s.smith || {}), licensed: true, name: '莱恩', gender: 0 };
    s.bran = { ...(s.bran || {}), repaired: true, state: 'atSquare' };
    s.location = {
      ...(s.location || {}),
      area: 'capital',
      x: p.x,
      y: p.y,
      streetSide: p.side,
      facing: 1,
      overworldPos: { x: 1100, y: 3350 },
    };
    localStorage.setItem(key, JSON.stringify(s));
  }, point);
}

async function holdArrow(page, key, ms) {
  await page.keyboard.down(key);
  await sleep(ms);
  await page.keyboard.up(key);
  await sleep(80);
}

async function tryWalk(page) {
  const before = await snap(page);
  const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'];
  let best = 0, last = before;
  for (const key of keys) {
    await holdArrow(page, key, 420);
    last = await snap(page);
    best = Math.max(best, Math.hypot(last.x - before.x, last.y - before.y));
    if (best >= 10) break;
  }
  return { before, after: last, moved: best, canWalk: best >= 10 };
}

const result = {
  version: VERSION,
  seed: SEED,
  url: URL,
  browser: true,
  chrome: CHROME,
  sizes: {},
  saves: [],
  lowfps: [],
  rotate: [],
  errors: [],
};

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--disable-dev-shm-usage', '--no-sandbox', '--disable-gpu'],
});

try {
  for (const [w, h] of SIZES) {
    const page = await browser.newPage();
    page.setDefaultTimeout(60000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 300)));
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true });
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await waitReady(page);

    // 开档到街上：先写入合法街面坐标
    await injectStreetSave(page, { side: 'front', x: 868, y: 540 });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await waitReady(page);
    const spawned = await snap(page);

    // 转屏：按住方向再改尺寸
    await page.keyboard.down('ArrowRight');
    await sleep(180);
    const beforeTurn = await snap(page);
    const nw = h, nh = w;
    await page.setViewport({ width: nw, height: nh, deviceScaleFactor: 1, hasTouch: true });
    await sleep(350);
    const turned = await snap(page);
    await page.keyboard.up('ArrowRight');
    await sleep(120);
    const walkAfterTurn = await tryWalk(page);
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true });
    await sleep(300);
    const back = await snap(page);
    const walkAfterBack = await tryWalk(page);

    result.rotate.push({
      size: `${w}x${h}`,
      spawn: { area: spawned.area, x: spawned.x, y: spawned.y, streetSide: spawned.streetSide },
      beforeTurn: { x: beforeTurn.x, y: beforeTurn.y, joy: beforeTurn.joyVec },
      turned: { x: turned.x, y: turned.y, joyActive: turned.joyActive, joy: turned.joyVec, area: turned.area },
      walkAfterTurn: { moved: walkAfterTurn.moved, canWalk: walkAfterTurn.canWalk, x: walkAfterTurn.after.x, y: walkAfterTurn.after.y },
      back: { x: back.x, y: back.y },
      walkAfterBack: { moved: walkAfterBack.moved, canWalk: walkAfterBack.canWalk },
      inputCleared: !turned.joyActive && turned.joyVec && turned.joyVec.x === 0 && turned.joyVec.y === 0,
    });

    // 低帧：CPU 节流。生产 RAF 仍把 dt 钳到 0.05。
    const client = await page.createCDPSession();
    await client.send('Emulation.setCPUThrottlingRate', { rate: 8 });
    await injectStreetSave(page, { side: 'front', x: 868, y: 540 });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await waitReady(page);
    const t0 = Date.now();
    const lowBefore = await snap(page);
    await holdArrow(page, 'ArrowLeft', 900);
    const lowAfter = await snap(page);
    await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    result.lowfps.push({
      size: `${w}x${h}`,
      throttle: 8,
      ms: Date.now() - t0,
      before: { x: lowBefore.x, y: lowBefore.y },
      after: { x: lowAfter.x, y: lowAfter.y },
      moved: Math.hypot(lowAfter.x - lowBefore.x, lowAfter.y - lowBefore.y),
      area: lowAfter.area,
    });

    result.sizes[`${w}x${h}`] = { errors };
    result.errors.push(...errors.map((e) => `${w}x${h} ${e}`));
    await page.close();
  }

  // 旧档 / 实体点：每个尺寸抽两点，避免样本膨胀
  for (const [w, h] of SIZES) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true });
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await waitReady(page);
    for (const point of SAVE_POINTS) {
      await injectStreetSave(page, point);
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
      await waitReady(page);
      const loaded = await snap(page);
      const walk = await tryWalk(page);
      const shot = `${OUT}/shot-${w}x${h}-${point.name}.png`;
      await page.screenshot({ path: shot });
      result.saves.push({
        size: `${w}x${h}`,
        name: point.name,
        saved: [point.side, point.x, point.y],
        loaded: { area: loaded.area, x: loaded.x, y: loaded.y, streetSide: loaded.streetSide },
        moved: walk.moved,
        canWalk: walk.canWalk,
        afterWalk: { x: walk.after.x, y: walk.after.y },
        shot,
      });
    }
    await page.close();
  }
} catch (err) {
  result.errors.push(String(err.stack || err));
} finally {
  await browser.close();
}

writeFileSync(join(OUT, 'browser.json'), JSON.stringify(result, null, 2));
const stuck = [
  ...result.saves.filter((s) => !s.canWalk).map((s) => ({ kind: 'browser-save-cannot-walk', ...s })),
  ...result.rotate.filter((s) => !s.walkAfterTurn.canWalk || !s.walkAfterBack.canWalk).map((s) => ({ kind: 'browser-rotate-cannot-walk', ...s })),
  ...result.lowfps.filter((s) => s.moved < 4).map((s) => ({ kind: 'browser-lowfps-stuck', ...s })),
];
writeFileSync(join(OUT, 'browser-stuck.json'), JSON.stringify({ n: stuck.length, items: stuck }, null, 2));
console.log(JSON.stringify({ version: VERSION, saves: result.saves.length, rotate: result.rotate.length, lowfps: result.lowfps.length, stuck: stuck.length, errors: result.errors.length }, null, 2));
if (result.errors.length) process.exitCode = 1;
