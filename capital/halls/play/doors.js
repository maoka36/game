// Dissolve between two fully painted views only on crossing the shop door.
// Never pan a cropped frame. Each scene owns its camera, even during the fade.
export function installDoors({ WorldRenderer: Renderer, WorldEngine: Engine, getWorldState }) {
  const previous = document.createElement('canvas');
  const p = previous.getContext('2d');
  let renderer, trans;
  const enter = Engine.prototype.enterArea;
  Engine.prototype.enterArea = function (to, ...args) {
    const s = getWorldState(), from = s.location.area;
    const crossing = (from === 'shop' && to === 'capital') || (from === 'capital' && to === 'shop');
    trans = null;
    if (crossing && renderer && !s.settings.skipAnim) {
      const {cv} = renderer;
      previous.width = cv.width;
      previous.height = cv.height;
      p.drawImage(cv, 0, 0);
      trans = {to, start:this.time, duration:s.settings.reduceFlash ? 0.09 : 0.24};
    }
    return enter.call(this, to, ...args);
  };

  const render = Renderer.prototype.render;
  Renderer.prototype.render = function (moving) {
    renderer = this;
    render.call(this, moving);
    if (!trans) return;
    const t = Math.max(0, (this.engine.time - trans.start) / trans.duration);
    if (t >= 1 || getWorldState().location.area !== trans.to ||
        previous.width !== this.cv.width || previous.height !== this.cv.height) {
      trans = null;
      return;
    }
    const c = this.ctx;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1 - t * t * (3 - 2 * t);
    c.drawImage(previous, 0, 0);
    c.restore();
  };
  return { state: () => ({ trans: trans && { ...trans } }) };
}
