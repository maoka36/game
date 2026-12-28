// Run from the repository root with Vite serving the candidate. Creates disposable profiles only.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { launchTouchBrowser, sleep } = await import(pathToFileURL(resolve('docs/collab/gemini/world/tests/cdp-touch.mjs')));
const url = new URL('/docs/collab/gemini/world/index.html', process.env.WORLD_URL || 'http://127.0.0.1:5180');
if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw Error('Use a local Vite server');
const port = Number(process.env.CONTINUITY_PORT || 9470);
const results = [];
const pair = process.argv.includes('--pair');
const read = b => b.evalJS("localStorage.getItem('gemini_world_v1')");
const snap = b => b.evalJS('window.__WORLD_TEST__?.getSnapshot()');
async function test(id, work) {
  if (pair && id !== 'meadow-reload') return;
  let b;
  const r = {id, pass:false};
  try {
    b = await launchTouchBrowser(port + results.length);
    await b.setViewport(390,844,1);
    await b.send('Page.addScriptToEvaluateOnNewDocument',{source:
      "window.__observedGameErrors=[];addEventListener('error',e=>window.__observedGameErrors.push(e.message));"});
    await b.goto(url.href);
    Object.assign(r, await work(b));
  } catch(e) { r.error = String(e).slice(0,300); }
  finally {
    if (b) {
      const errors = b.getErrors();
      const messages = await b.evalJS("window.__observedGameErrors || []").catch(()=>[]);
      const first = [...messages,...errors.pageErrors,...errors.consoleErrors][0];
      if (first) { r.pageError=String(first).slice(0,240); r.pass=false; }
      await b.close();
    }
  }
  results.push(r);
}

for (const [id,value] of [['missing',null],['empty',''],['space',' '],['future','{"version":123,"gold":711}'],['truncated','{"version":1,']]) {
  await test(id, async b => {
    await b.evalJS("localStorage.setItem('forge-squad-v1','sentinel')");
    if (value !== null) await b.evalJS("localStorage.setItem('gemini_world_v1',"+JSON.stringify(value)+")");
    await b.goto(url.href);
    const boot = await snap(b);
    const notice = await b.evalJS("document.querySelector('#wlic-temp-notice')?.textContent.includes('不会保存') || false");
    await b.tapSelector('#wlic-stamp');
    await sleep(710);
    const licensed = (await snap(b))?.licensed;
    const unchanged = await read(b) === value;
    await b.goto(url.href);
    const after = await snap(b);
    const otherOK = await b.evalJS("localStorage.getItem('forge-squad-v1')==='sentinel'");
    const intact = unchanged && await read(b) === value;
    const ok = value === null ? boot.canSave && after.licensed && !boot.tempSession :
      intact && !boot.canSave && boot.tempSession && notice && !after.licensed && after.tempSession;
    return {notice, temporary:boot.tempSession, licensed, unchanged, reloaded:after.licensed, otherOK,
      pass:Boolean(ok && licensed && otherOK)};
  });
}

// Use ordinary stamped saves with an identifiable sword, then damage exactly one subtree.
for (const key of ['bag.slots','settings','westCart','bran','lea']) {
  await test('null-'+key, async b => {
    await b.tapSelector('#wlic-stamp');
    const seed = JSON.parse(await read(b));
    seed.gold = seed.initialGold = seed.ledger[0].balance = 188;
    seed.items['sw-shelf-pref'].currentDurability = 43;
    if (key==='bag.slots') seed.bag.slots = null;
    else seed[key] = null;
    await b.evalJS("localStorage.setItem('gemini_world_v1',"+JSON.stringify(JSON.stringify(seed))+")");
    await b.goto(url.href);
    const boot=await snap(b);
    if (!boot?.licensed) return {error:'Cannot resume a repairable licensed save',pass:false};
    await b.touchDrag(180,410,228,410,280);
    await sleep(710);
    const moved = (await snap(b)).x > boot.x + 5;
    await b.goto(url.href);
    const after=await snap(b);
    const persisted = after?.x > boot.x + 5;
    const preserved = after?.gold===188 && after.items?.['sw-shelf-pref']?.currentDurability===43;
    return {moved,persisted,preserved,pass:Boolean(boot.canSave && moved && persisted && preserved)};
  });
}

// Live world, fresh license, no position injection, no forced drops or seeded outcomes.
await test('meadow-reload',async b=>{
  for(const sel of ['#wlic-stamp','#btn-dock-bag','#bag-tab-weapons','[data-equip-id="sw-shelf-pref"]','#bag-done']) await b.tapSelector(sel);
  const initial=(await snap(b)).enemiesAlive;
  if (!(initial>10)) throw Error('Live enemies required');
  await b.walkByTouchTo(220,310,{stopOnAreaChange:true,tol:20});
  for (const [x,y] of [[1100,3350],[1100,3090],[1100,2990],pair ? [1090,2840] : [960,2860]]) await b.walkByTouchTo(x,y,{tol:17});
  const start=Date.now();
  while((await snap(b)).enemiesAlive>=initial-(pair?1:0) && Date.now()-start<6500) await sleep(90);
  if (!pair) await sleep(500);
  // Wait for the pickup. An unclaimed drop may still be collected legitimately after reload.
  while(!pair && (await snap(b)).gold===80 && Date.now()-start<4500) await sleep(90);
  const pre=await snap(b);
  // A swing can hit both slimes here. Require one matching persisted timer
  // for every missing enemy, then verify the same deadlines on both reads.
  const deadlines = s => Object.entries(s.worldRuntime.spawns)
    .map(([id,rec]) => [id,rec.respawnAtMs]).sort(([a],[b])=>a.localeCompare(b));
  const killed = deadlines(pre);
  if(killed.length<(pair?2:1) || pre.enemiesAlive!==initial-killed.length)
    throw Error('Missing kill or unmatched cooldowns: '+JSON.stringify({initial,live:pre.enemiesAlive,killed}));
  const sampledAt=Date.now();
  await b.goto(url.href);
  const post=await snap(b);
  await sleep(2600);
  const stayed=await snap(b);
  // A pending purse may enter pickup range on the first frame after reload.
  // Reconcile each removed drop, its value and the count of claims in both intervals.
  function reconcile(a,b) {
    const before = a.worldRuntime, after = b.worldRuntime;
    const byId = x => new Map(x.pendingDrops.map(d=>[d.dropId,d.gold]));
    const source = byId(before), remaining = byId(after);
    const removed = [...source].filter(([id])=>!remaining.has(id));
    return source.size===before.pendingDrops.length && remaining.size===after.pendingDrops.length
      && [...remaining].every(([id,value])=>source.has(id) && source.get(id)===value)
      && after.claimedDropCount-before.claimedDropCount===removed.length
      && b.gold===a.gold+removed.reduce((sum,[,gold])=>sum+gold,0)
      && a.cashCheck.ok && b.cashCheck.ok;
  }
  const conserved = reconcile(pre,post) && reconcile(post,stayed);
  const summary=s=>({pending:s.worldRuntime.pendingDrops.map(d=>[d.dropId,d.gold]),
    claimed:s.worldRuntime.claimedDropCount,alive:s.enemiesAlive,x:s.x,y:s.y,gold:s.gold,dur:s.leaderStats.wdur,id:s.equippedWeaponId});
  const elapsed=Date.now()-sampledAt;
  const sameSword=[pre,post,stayed].every(s=>s.equippedWeaponId==='sw-shelf-pref' && s.leaderStats.wdur===pre.leaderStats.wdur) &&
    stayed.leaderStats.wdur===stayed.items['sw-shelf-pref'].currentDurability;
  const stayedDead=pre.enemiesAlive===post.enemiesAlive && pre.enemiesAlive===stayed.enemiesAlive;
  const preserved = [post,stayed].every(s=>JSON.stringify(deadlines(s))===JSON.stringify(killed))
    && killed.every(([id,ms]) => id && Number.isFinite(ms) && ms>Date.now());
  return {initial,killed,preserved,conserved,pre:summary(pre),post:summary(post),stayed:summary(stayed),elapsed,stayedDead,sameSword,
    pass:elapsed<8000 && preserved && stayedDead && sameSword && conserved};
});
console.log(JSON.stringify(results,null,2));
if (results.some(x=>!x.pass)) process.exitCode=1;
