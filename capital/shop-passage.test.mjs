import { test, expect, vi } from 'vitest';
import { passage, installDoors } from './halls/play/doors.js';
import { createGait } from './pixel/motion.js';
import { DOOR } from './royal/play/scene.js';
import { ROOM } from './pixel/shop-scene.js';

function fake(settings={},stage={}){
  const state={location:{area:'capital',x:195,y:365},settings};
  const calls=[];
  class WorldEngine{
    enterArea(area,x=ROOM.entrySpawn.x,y=ROOM.entrySpawn.y){
      calls.push(area);
      state.location={area,x,y};
    }
    stepInterior(){calls.push('free');}
    findNearestInteractable(){return 'gate';}
  }
  class WorldRenderer{
    cv={width:390,height:844};
    // No second hero from an overlaid canvas or an intermediate capture.
    ctx={save:vi.fn(),restore:vi.fn(),setTransform:vi.fn(),fillRect:vi.fn()};
    render(){calls.push("draw");}
  }
  const actor=()=>({gait:createGait(),stopNow(){this.gait.stop();}});
  const actors={shop:actor(),capital:actor()};
  const door=installDoors({WorldEngine,WorldRenderer,getWorldState:()=>state,stage},actors);
  const engine=new WorldEngine(), renderer=new WorldRenderer();
  const step=dt=>engine.stepInterior(dt,{x:1,y:0},state,state.location.area);
  return {door,engine,renderer,actors,calls,state,step};
}

test('沿街进门时先走到门前，框内遮身只在开门后生效。离开时脚步始终向外',()=>{
  for(const [x,y] of [[160,356],[195,365],[121,370],[158,328]]){
    const part=passage('capital',x,y,false);
    for(let i=0;i<=90;i++){
      const foot=part.at(part.duration*i/90);
      if(foot.behind && foot.y<340 && foot.x>140 && y>340){
        expect(foot.x).toBeCloseTo(146,0);
        expect(foot.angle).toBe(1);
      }
    }
    expect(part.at(1)).toMatchObject({x:146,y:329,behind:true,angle:1});
  }
  const leave=passage('capital',...DOOR,true);
  for(let i=1;i<=60;i++)expect(leave.at(leave.duration*i/60).y).toBeGreaterThan(leave.at(leave.duration*(i-1)/60).y);
  expect(leave.at(1)).toMatchObject({x:DOOR[0],y:DOOR[1],behind:false,angle:0});
});

test.each([1/60,1/15,.12])('过门不改写中途坐标，连续点两次只交接一次，步长 %f',dt=>{
  const {engine,door,state,renderer,calls,actors,step}=fake();
  for(const target of ['shop','capital']){
    const l=state.location;
    if(target==='capital')l.y=525;
    const args=target==='shop'?[]:DOOR;
    engine.enterArea(target,...args);
    engine.enterArea(target,...args);
    expect(state.location).toBe(l);
    let frames=0;
    while(door.state().trans && frames<150){
      expect(engine.findNearestInteractable()).toBeNull();
      expect(door.feet(state.location)).toMatchObject(engine.shopPass);
      renderer.render(true);
      step(dt);frames++;
      expect(state.location.area===target||state.location===l).toBe(true);
    }
    expect(engine.shopPass).toBeNull();
    expect(engine.findNearestInteractable()).toBe('gate');
    expect(actors[target].gait.pose).toMatchObject({dir:target==='shop'?'up':'down',walking:false});
    expect(calls.filter(x=>x===target)).toHaveLength(1);
    expect(state.location.area).toBe(target);
    expect(door.feet(state.location)).toBe(state.location);
  }
  expect(renderer.ctx.fillRect).toHaveBeenCalled();
  expect(calls).not.toContain('free');
  step(dt);
  expect(calls.at(-1)).toBe('free');
});

test('固定调度、跳过动画及减少动态效果都可直接到达，途中重置能恢复移动',()=>{
  for(const settings of [{skipAnim:true},{reduceFlash:true}]){
    const {engine,door,calls}=fake(settings);
    engine.enterArea('shop');
    expect(calls).toEqual(['shop']);
    expect(door.state().trans).toBeNull();
  }
  const {engine,door,calls,state,step}=fake();
  engine.enterArea('shop');
  step(.03);
  engine.enterArea('shop',214,494);
  expect(door.state().trans).toBeNull();
  expect(state.location).toEqual({area:'shop',x:214,y:494});
  step(.03);
  expect(calls).toEqual(['shop','free']);
});
