// Run from the repository under test with a local WORLD_URL. No save or movement injection.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const {launchTouchBrowser,sleep}=await import(pathToFileURL(resolve('docs/collab/gemini/world/tests/cdp-touch.mjs')));
const url=new URL(process.env.WORLD_URL);
assert.ok(['127.0.0.1','localhost'].includes(url.hostname) && !url.search);
const paths={
  meadow:[[960,2860]],
  east:[[1100,2740],[1520,2660],[1610,2440],[1635,2220],[1635,2150],[1690,1960]],
  west:[[1100,2740],[720,2560],[550,2340],[550,2220]]
};
let port=9810;
for(const route of (process.argv.length>2?process.argv.slice(2):Object.keys(paths))){
  let b; const log={route,steps:[]};
  try{
    b=await launchTouchBrowser(port++);
    await b.setViewport(390,844,1);
    await b.goto(url.href);
    const snap=()=>b.evalJS('window.__WORLD_TEST__.getSnapshot()');
    const mark=async name=>{
      const s=await snap();
      log.steps.push({name,area:s.area,x:s.x,y:s.y,gold:s.gold,dur:s.leaderStats.wdur,hp:s.hp,spawns:s.worldRuntime.spawns});
      return s;
    };
    for(const sel of ['#wlic-stamp','#btn-dock-bag','#bag-tab-weapons','[data-equip-id="sw-shelf-pref"]','#bag-done'])await b.tapSelector(sel);
    assert.ok((await mark('licensed')).enemiesAlive>10);
    await b.walkByTouchTo(220,310,{stopOnAreaChange:true,tol:20});
    for(const [x,y] of [[1100,3350],[1100,3090],[1100,2990],...paths[route]]){
      await b.walkByTouchTo(x,y,{tol:18,maxMs:13500,label:route+'-'+x+'-'+y});
      const s=await mark([x,y]);
      assert.ok(Math.hypot(x-s.x,y-s.y)<45);
    }
    if(route==='meadow'){
      for(let i=0;i<65 && !(await snap()).worldRuntime.spawns.sp_m1;i++)await sleep(100);
      await sleep(1150);
      const before=await mark('pre');
      assert.ok(before.worldRuntime.spawns.sp_m1);
      const known=Object.entries(before.worldRuntime.spawns);
      for(let i=1;i<=2;i++){
        await b.goto(url.href);
        const after=await mark('reload'+i);
        for(const [key,v] of known) {
          assert.ok(v.respawnAtMs>Date.now());
          assert.equal(after.worldRuntime.spawns[key]?.respawnAtMs,v.respawnAtMs);
        }
        if(i===1)assert.equal(after.bootWeaponSnapshot.wdur,before.leaderStats.wdur);
        await sleep(420);
      }
    }
    if(route==='east'){
      await b.tapSelector('#btn-ctx-primary');
      await sleep(300);
      assert.equal((await mark('enter mine')).area,'mine');
      await b.goto(url.href);
      assert.equal((await mark('reload mine')).area,'mine');
    }
    const errors=b.getErrors();
    assert.deepEqual(errors.pageErrors,[]);
    log.pass=true;
  }catch(e){log.pass=false;log.reason=String(e).slice(0,350);process.exitCode=1;}
  finally{if(b)await b.close();console.log(JSON.stringify(log));}
}
