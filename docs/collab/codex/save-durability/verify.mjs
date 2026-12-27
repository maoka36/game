// Run from the repository root with Vite serving the source. Each case uses a new temporary profile.
import { launchTouchBrowser, sleep } from '../../gemini/world/tests/cdp-touch.mjs';

const url = new URL('/docs/collab/gemini/world/index.html', process.env.WORLD_URL || 'http://127.0.0.1:5180');
if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw Error('Use a local Vite server.');
const port = Number(process.env.CHECK_PORT || 9340);
const results = [];
async function check(id, index, run) {
  let browser;
  try {
    browser = await launchTouchBrowser(port + index);
    await browser.setViewport(390, 844, 1);
    await browser.goto(url.href);
    const r = await run(browser);
    const errors = browser.getErrors();
    if (errors.pageErrors.length || errors.consoleErrors.length) throw Error(JSON.stringify(errors));
    results.push({ id, ...r });
  } catch (err) {
    results.push({ id, pass: false, error: String(err) });
  } finally {
    if (browser) await browser.close();
  }
}
const key = 'gemini_world_v1';
const read = b => b.evalJS(`localStorage.getItem('${key}')`);
const snap = b => b.evalJS('window.__WORLD_TEST__.getSnapshot()');

await check('S1', 0, async b => {
  const raw = '{"version":123,"gold":711,"named":"test"}';
  await b.evalJS(`localStorage.setItem('${key}',${JSON.stringify(raw)})`);
  await b.goto(url.href);
  const boot = await read(b);
  await b.tapSelector('#wlic-stamp');
  await sleep(850);
  const played = (await snap(b)).licensed;
  const written = await read(b);
  await b.goto(url.href);
  const next = await read(b);
  const preserved = { boot: boot===raw, firstAction: written===raw, reload: next===raw };
  return { played, preserved, pass: played && Object.values(preserved).every(Boolean) };
});

await check('S2', 1, async b => {
  for (const selector of ['#wlic-stamp','#btn-dock-bag','#bag-tab-weapons','[data-equip-id="sw-shelf-pref"]','#bag-done']) {
    await b.tapSelector(selector);
    await sleep(130);
  }
  // Run in one JS task so the main animation loop cannot interleave the two engine instances.
  const r = await b.evalJS(`(async () => {
    const {WorldEngine} = await import('./src/world-engine.js');
    const {getWorldState,saveWorldState,loadWorldState} = await import('./src/state.js');
    let e = new WorldEngine();
    e.enterArea('overworld',960,2860);
    function read() {
      const s=getWorldState(), L=e.sim.leader;
      return { area:s.location.area, x:L.x, y:L.y, id:s.smith.equippedWeaponId, dur:L.wdur };
    }
    const pre=read();
    for (let i=0;i<900 && e.sim.leader.wdur>=pre.dur;i++) e.step(1/60,{x:0,y:0});
    for (let i=0;i<25;i++) e.step(1/60,{x:0,y:0});
    const worn=read();
    const saved=saveWorldState() !== false;
    loadWorldState();
    e=new WorldEngine();
    return {pre,worn,saved,loaded:read()};
  })()`);
  const {pre,worn,loaded,saved}=r;
  const valid=[pre,worn,loaded].every(s => s.area==='overworld' && s.id==='sw-shelf-pref'
    && Math.hypot(s.x-960,s.y-2860)<2 && Number.isFinite(s.dur) && s.dur>=0);
  return {...r,pass:valid && saved && worn.dur<pre.dur && loaded.dur===worn.dur};
});

console.log(JSON.stringify(results, null, 2));
if (results.some(r => !r.pass)) process.exitCode = 1;
