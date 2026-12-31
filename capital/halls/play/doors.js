// The logical feet stay on a valid floor on either side of the sill. A reload
// before the cut returns to the street, after it to the shop (vice versa on exit).
// Never composite two pictures of the smith or translate a cropped canvas.
import { doorPath } from './walk.js';
import { DOOR } from '../../royal/play/scene.js';
import { SPOT } from '../../pixel/shop-scene.js';

const outside=[147,359], sill=[146,329], mat=[212,544];
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));

export function passage(area, x, y, arriving) {
  const street=area==='capital';
  const origin=arriving?(street?sill:mat):[x,y];
  const route=street?(arriving?[[150,342],DOOR]:[outside,sill]):(arriving?[[x,y]]:[mat]);
  const path=doorPath(origin,route);
  const duration=Math.max(street ? .26 : .12,path.len/176);
  return {duration, at(t) {
    const u=clamp(t/duration);
    const [px,py]=path.at(path.len*u);
    // Open before the head reaches the lintel. Shut only after clearing it.
    const angle=street?smooth((arriving?1-u:u)*duration/.135):0;
    return {x:px,y:py,angle,behind:street&&py<=340};
  }};
}

export function installDoors({ WorldRenderer:Renderer, WorldEngine:Engine, getWorldState, stage }, actors) {
  const enter=Engine.prototype.enterArea;
  const step=Engine.prototype.stepInterior;
  const nearby=Engine.prototype.findNearestInteractable;
  const draw=Renderer.prototype.render;
  let trans=null;
  function start(engine,arriving) {
    const {area,x,y}=getWorldState().location;
    const part=passage(area,x,y,arriving);
    const actor=actors[area];
    actor.stopNow();
    const dir=trans.to==='shop'?'up':'down';
    Object.assign(actor.gait.pose,{dir,via:null,still:1});
    Object.assign(trans,{arriving,area,part,time:0});
    engine.shopPass=part.at(0);
  }
  function finish(engine) {
    engine.shopPass=null;
    trans=null;
  }
  Engine.prototype.enterArea=function(to,...args) {
    const {location:l,settings}=getWorldState();
    const from=l.area;
    // Story actors use explicit blocking. Only take over an actual door request.
    const crossing=from==='capital'&&to==='shop'&&args[0]==null&&
      Math.hypot(l.x-DOOR[0],l.y-DOOR[1])<66 ||
      from==='shop'&&to==='capital'&&args[0]===DOOR[0]&&args[1]===DOOR[1]&&
      Math.hypot(l.x-SPOT.door[0],l.y-SPOT.door[1])<58;
    if (trans && crossing && !stage?.locked) return;
    finish(this);
    if (!crossing || stage?.paused || settings.skipAnim || settings.reduceFlash ||
        globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches) {
      if (crossing && !stage?.locked) {
        actors[to].stopNow();
        actors[to].gait.pose.dir=to==='shop'?'up':'down';
      }
      return enter.call(this,to,...args);
    }
    trans={to,args};
    this.nearby=null;
    start(this,false);
  };
  Engine.prototype.findNearestInteractable=function(...args) {
    return trans?null:nearby.apply(this,args);
  };
  Engine.prototype.stepInterior=function(dt,v,s,area,seq) {
    if (trans && (area!==trans.area || stage?.locked)) finish(this);
    if (!trans) return step.call(this,dt,v,s,area,seq);
    const current=this.shopPass;
    const actor=actors[area], gait=actor.gait;
    trans.time+=dt;
    const next=trans.part.at(trans.time);
    this.shopPass=next;
    gait.tick(dt);
    gait.move(next.x-current.x,(next.y-current.y)/.86);
    if (trans.time<trans.part.duration) return;
    actor.stopNow();
    if (trans.arriving) {
      finish(this);
      this.doorCooldown=.35;
      return;
    }
    const {to,args}=trans;
    enter.call(this,to,...args);
    start(this,true);
  };
  Renderer.prototype.render=function(moving) {
    draw.call(this,moving);
    if (!trans) return;
    const remaining=trans.arriving?trans.time:trans.part.duration-trans.time;
    if (remaining>=.105) return;
    const g=this.ctx;
    g.save();
    g.setTransform(1,0,0,1,0,0);
    g.globalAlpha=.38*smooth(1-remaining/.105);
    g.fillStyle='#291823';
    g.fillRect(0,0,this.cv.width,this.cv.height);
    g.restore();
  };
  return {
    feet:l=>trans && trans.area===l.area?{...l,...trans.part.at(trans.time)}:l,
    state:()=>({trans:trans&&{to:trans.to,arriving:trans.arriving}}),
  };
}
