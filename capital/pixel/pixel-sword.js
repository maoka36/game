// A single forge contour for inventory, cutscenes and hand animation.
// All positions below use the half-size, horizontal sprite, blade pointing right.
import { bendAt, GY, partMiddle, swordFlat, swordHeld, swordLook } from '../forge/sword.js';

const rigs = new WeakMap(), urls = new WeakMap();

export function swordCanvas(item = {}) {
  return swordHeld(swordLook(item), item.handle || 'wood');
}

export function swordRig(item = {}) {
  const look = swordLook(item), held = swordHeld(look, item.handle || 'wood');
  if (rigs.has(held)) return rigs.get(held);
  const two = look.form === 'broad';
  const { width, height } = held;
  // Give the second hand sixteen pixels of room, with the collar between
  // the two palms. Shift the whole sprite to keep the pommel inside the frame.
  const canvas = two ? document.createElement('canvas') : held;
  if (two) {
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(held,8,0);
  }
  const main = { x: two ? 32 : 24, y: height/2 };
  const off = two ? { x: 16, y: main.y } : null;
  const point = (partMiddle(look.form)[1] - GY + look.L) / 2;
  const tip = { x: main.x + Math.ceil(point) - 1, y: main.y + Math.floor(bendAt(look,1)/2) - Math.round((look.off?.[1] || 0)/2) };
  const rig = { canvas,width,height,main,off,tip,two };
  rigs.set(held,rig);
  return rig;
}

export function swordURL(item = {}) {
  const cv = item.big ? swordFlat(swordLook(item),item.handle || 'wood',{ mark:item.mark !== false }) : swordCanvas(item);
  if (!urls.has(cv)) urls.set(cv,cv.toDataURL());
  return urls.get(cv);
}

export function registerPixelSwords(hooks) {
  for (const patternId of ['standard','swallow_return','red_weir','reed_glow','watch_light']) {
    const weapon = ({ item,grade,handle,damagedGuard,makerMark }) => ({
      ...item,patternId,grade,handle,damagedGuard:damagedGuard ?? item?.damagedGuard,mark:makerMark,
    });
    hooks.registerPatternRenderer(patternId, opts =>
      `<img class="px-sword" alt="" src="${swordURL({ ...weapon(opts),big:true })}">`);
    hooks.registerCanvasWeaponRenderer?.(patternId,(ctx,opts) => {
      const rig = swordRig(weapon(opts)), scale = (opts.scale ?? 1)*.64;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.scale(scale,scale);
      ctx.rotate(-Math.PI/2);
      ctx.drawImage(rig.canvas,-rig.main.x,-rig.main.y);
      ctx.restore();
    });
  }
}
