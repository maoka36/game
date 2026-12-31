import { WORLD } from "../src/sim/data.ts";
import { installValley } from './next-blade/field-scenes.js';
import { drawGate } from './gate.js';
import { createCast } from './pixel/pixel-actors.js';
import { createGait } from './pixel/motion.js';
import { attachFieldArt } from './next-blade/field-art.js';
import { swordCanvas } from './pixel/pixel-sword.js';
import { inkText } from './pixel/pixel-text.js';

// Preserve the single overworld simulation, including its hit timing and Y queue.
// A gait advances only by the distance actually walked, never by joystick intent.
export function installOutdoorSmith({ WorldRenderer: Renderer, getWorldState }, { people, meta }) {
  const sheet = Object.assign(new Image(), {src:people});
  Renderer.prototype.drawCityBoundary = drawGate;
  attachFieldArt(Renderer,getWorldState);
  installValley(Renderer);
  const gait = createGait();
  let cast, previous, weaponArt, weaponKey;
  Renderer.prototype.drawLocalSmith = function (ctx, {x,y,t,facing,gender,weapon,label,pose}) {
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

    if (weapon) {
      const key = [weapon.grade,weapon.handle,weapon.patternId,weapon.damagedGuard,weapon.itemId].join('/');
      if (key !== weaponKey) {
        weaponKey = key;
        weaponArt = swordCanvas({
          grade:weapon.grade, handle:weapon.handle, damagedGuard:weapon.damagedGuard,
          swallow:weapon.patternId === 'swallow_return', look:weapon.look,
        });
      }
    }
    const swing = pose === 'slash';
    const drawn = swing || this.engine.smithDrawn;
    const swingTime = this.engine.sim.leader.swingT || 0;
    const strike = swing ? Math.min(1,Math.max(0,1-swingTime/0.24)) : 0;
    const turn = strike * strike * (3-2*strike);
    const who = gender === 1 ? 'ella' : 'ryan';
    // Use actual travel for gait and facing. During a hit, face the combat
    // target and keep a braced stance for the original 0.24 s swing.
    const stance = swing ? { ...gait.pose, walking:false, dir:'side', via:null, face:facing, still:0 } : gait.pose;
    const side = (stance.via || stance.dir) === 'side';
    const dir = (side ? stance.face : facing) < 0 ? -1 : 1;
    const phase = stance.walking ? Math.cos(Math.floor(stance.phase*12)*Math.PI/6) : 0;
    const lift = Math.round(Math.abs(phase)*2);
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.imageSmoothingEnabled = false;
    ctx.scale(scale,scale);
    cast.shadow(0,0,21);
    if (weapon && !drawn) {
      ctx.save();
      ctx.scale(dir,1);
      ctx.translate(-10,-51+lift);
      ctx.rotate(2.23);
      ctx.scale(0.59,0.59);
      ctx.drawImage(weaponArt,-23,-20);
      ctx.restore();
    }
    cast.draw(who,stance,0,0,t,0,!drawn && who==='ryan');
    if (weapon && drawn) {
      ctx.save();
      ctx.scale(dir,1);
      // Follow the near glove of the twelve-frame walk. Avoid passing a
      // raised blade across the actor's face when the back arm swings.
      const reach = side ? -4-Math.round(13*phase) : 20;
      const hy = (side ? -35 : -33) + lift;
      const hx = swing ? 5 + Math.round(12*Math.sin(turn*Math.PI)) : reach;
      const nearby = this.engine.nearby;
      const talking = !swing && (nearby?.id==='windmillMira' || nearby?.id==='riverpost');
      const ang = swing ? -1.08 + turn*1.83 : talking ? 1.05 : side ? -.28 + phase*.12 : -.58;
      const dot=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
      if (swing) {
        dot(-6,hy-6,hx+9,10,'#291721');
        dot(-5,hy-4,hx+7,6,'#edb488');
      }
      ctx.translate(hx,hy);
      ctx.save();
      ctx.rotate(ang);
      const length = talking ? .37 : .73;
      ctx.scale(length,talking ? .62 : .73);
      ctx.drawImage(weaponArt,-23,-20);
      ctx.restore();
      dot(-5,-4,10,9,'#291721');dot(-4,-3,8,6,'#794028');
      dot(-2,-3,5,2,'#b57841');dot(1,-1,2,3,'#572529');
      ctx.restore();
    }
    ctx.restore();
    inkText(ctx,label,Math.round(x),Math.round(y+16),'#ffe6ad');
    return true;
  };

  // A field boot or return from a mine must not pan across the whole continent.
  // Keep the last frame during a short gate dissolve. Skip on reduced-motion saves.
  const render = Renderer.prototype.render;
  let from, transition;
  Renderer.prototype.render = function (moving) {
    const to = this.engine.area;
    const t = this.engine.time;
    if (from !== to) {
      transition = null;
      previous = null;
      gait.stop();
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
