import { WORLD } from "../src/sim/data.ts";
import { drawGate } from './gate.js';
import { createCast } from './pixel/pixel-actors.js';
import { createGait } from './pixel/motion.js';
import { swordURL } from './pixel/pixel-sword.js';
import { inkText } from './pixel/pixel-text.js';

// Preserve the single overworld simulation, including its hit timing and Y queue.
// A gait advances only by the distance actually walked, never by joystick intent.
export function installOutdoorSmith({ WorldRenderer: Renderer, getWorldState }, { people, meta }) {
  const sheet = Object.assign(new Image(), {src:people});
  Renderer.prototype.drawCityBoundary = drawGate;
  const gait = createGait(59);
  let cast, previous, weaponArt, weaponKey;
  Renderer.prototype.drawLocalSmith = function (ctx, {x,y,t,facing,gender,weapon,label,pose}) {
    if (!sheet.naturalWidth) return false;
    cast ??= createCast(ctx,sheet,meta);
    const dt = previous ? Math.min(0.05,t-previous.t) : 0;
    const dx = x - (previous?.x ?? x), dy = y - (previous?.y ?? y);
    const distance = Math.hypot(dx,dy);
    gait.tick(dt);
    if (distance > 0.01 && distance <= 18) gait.move(dx,dy);
    else gait.rest(dt);
    previous = {x,y,t};

    if (weapon) {
      const key = [weapon.grade,weapon.handle,weapon.patternId,weapon.damagedGuard,weapon.itemId].join('/');
      if (key !== weaponKey) {
        weaponKey = key;
        weaponArt = Object.assign(new Image(), {src:swordURL({
          grade:weapon.grade, handle:weapon.handle, damagedGuard:weapon.damagedGuard,
          swallow:weapon.patternId === 'swallow_return', look:weapon.look,
        })});
      }
    }
    const swing = pose === 'slash';
    const drawn = swing || this.engine.smithDrawn;
    const swingTime = this.engine.sim.leader.swingT || 0;
    const strike = swing ? Math.min(1,Math.max(0,1-swingTime/0.24)) : 0;
    const turn = strike * strike * (3-2*strike);
    const who = gender === 1 ? 'ella' : 'ryan';
    const bob = gait.pose.walking ? Math.round(Math.cos(gait.pose.phase*Math.PI*4)*1.5) : 0;
    const dir = facing < 0 ? -1 : 1;
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.imageSmoothingEnabled = false;
    ctx.scale(0.74,0.74);
    cast.shadow(0,0,21);
    function blade() {
      if (!weapon || !weaponArt?.naturalWidth) return;
      ctx.save();
      ctx.scale(dir,1);
      ctx.translate(drawn ? 22 : -10,(drawn ? -45 : -51)+bob);
      ctx.rotate(swing ? -1.75 + turn*2.34 : drawn ? -0.86 : 2.23);
      ctx.scale(drawn ? 0.73 : 0.59, drawn ? 0.73 : 0.59);
      ctx.drawImage(weaponArt,-23,-20);
      ctx.restore();
    }
    if (!drawn) blade();
    cast.draw(who, swing ? { ...gait.pose, dir:'side', via:null, face:dir, still:0 } : gait.pose,0,0,t);
    if (drawn) blade();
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
