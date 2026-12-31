import { armorMask, lightFloor } from './pixel/armor.js';
import { drawWeather, weatherAt } from './next-blade/road/climate.js';
import { WORLD } from "../src/sim/data.ts";
import { installValley } from './next-blade/field-scenes.js';
import { drawGate } from './gate.js';
import { createCast } from './pixel/pixel-actors.js';
import { createGait } from './pixel/motion.js';
import { attachFieldArt } from './next-blade/field-art.js';
import { swordRig } from './pixel/pixel-sword.js';
import { fieldMotion } from './next-blade/field-motion.js';
import { paintSmith } from './next-blade/field-motion-art.js';
import { inkText } from './pixel/pixel-text.js';

// Preserve the single overworld simulation, including its hit timing and Y queue.
// A gait advances only by the distance actually walked, never by joystick intent.
export function installOutdoorSmith({ WorldRenderer: Renderer, getWorldState }, { people, meta }, footfalls) {
  const sheet = Object.assign(new Image(), {src:people});
  Renderer.prototype.drawCityBoundary = drawGate;
  attachFieldArt(Renderer,getWorldState);
  installValley(Renderer);
  const gait = createGait();
  const motion=fieldMotion();
  let cast, previous;
  Renderer.prototype.drawLocalSmith = function (ctx, {x,y,t,facing,gender,weapon,label}) {
    if (!sheet.naturalWidth) return false;
    cast ??= createCast(ctx,sheet,meta);
    const scale = this.engine.area === 'mine' ? 0.82 : 0.75;
    const dt = previous ? Math.min(0.1,Math.max(0,t-previous.t)) : 0;
    const dx = x - (previous?.x ?? x), dy = y - (previous?.y ?? y);
    const distance = Math.hypot(dx,dy);
    gait.tick(dt);
    if (distance > 0.01 && distance <= WORLD.moveSpeed * 0.11) gait.move(dx/scale,dy/scale);
    else gait.rest(dt);
    previous = {x,y,t};

    const obscured=document.getElementById('overlay-layer')?.hidden===false;
    footfalls?.({area:this.engine.area,x,y},dt,gait.pose);
    const state=getWorldState();
    const model=motion.read(this.engine,state,{x,y,t,facing,weapon,obscured},gait.pose);
    const armor=armorMask(state);
    if(armor){
      model.mine=this.engine.area==='mine';
      if(!model.calm&&!reduceMotion.matches)model.rain=weatherAt(state).rain;
    }
    const rig=weapon ? swordRig(weapon) : null;
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.imageSmoothingEnabled = false;
    ctx.scale(scale,scale);
    lightFloor(ctx,armor,model);
    cast.shadow(0,0,model.action ? 25 : 21);
    paintSmith(ctx,gender===1?'ella':'ryan',model,rig,scale,armor);
    ctx.restore();
    inkText(ctx,label,Math.round(x),Math.round(y+16),'#ffe6ad');
    return true;
  };

  // A field boot or return from a mine must not pan across the whole continent.
  // Keep the last frame during a short gate dissolve. Skip on reduced-motion saves.
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const render = Renderer.prototype.render;
  let from, transition;
  Renderer.prototype.render = function (moving) {
    const to = this.engine.area;
    const t = this.engine.time;
    if (from !== to) {
      transition = null;
      previous = null;
      gait.stop();
      motion.reset();
      // North gate and mine mouth both lead up-screen. Returning through
      // the mine door heads back down; never inherit the last room's pose.
      Object.assign(gait.pose,{dir:to==='mine'||from==='capital'?'up':'down',still:0});
      if (to === 'overworld') {
        const pos = this.engine.playerPos;
        this.camX = Math.min(WORLD.width-this.viewW/2,Math.max(this.viewW/2,pos.x));
        this.camY = Math.min(WORLD.height-this.viewH/2,Math.max(this.viewH/2,pos.y));
      }
      const prefs = getWorldState().settings;
      if (from && [from,to].includes('overworld') && !prefs.reduceFlash && !prefs.skipAnim &&
          !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const frame = document.createElement('canvas');
        frame.width = this.cv.width;
        frame.height = this.cv.height;
        frame.getContext('2d').drawImage(this.cv,0,0);
        transition = { frame, t };
      }
      from = to;
    }
    render.call(this,moving);
    if (to === 'overworld') drawWeather(this, getWorldState(), t, reduceMotion.matches);
    if (transition) {
      const a = 1 - (t-transition.t)/0.28;
      if (a <= 0 || transition.frame.width !== this.cv.width || transition.frame.height !== this.cv.height) {
        transition = null;
        return;
      }
      this.ctx.save();
      this.ctx.setTransform(1,0,0,1,0,0);
      this.ctx.globalAlpha = a;
      this.ctx.drawImage(transition.frame,0,0);
      this.ctx.restore();
    }
  };
}
