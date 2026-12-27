// 仅在 ?street=1 的试样接入。世界坐标沿用引擎，位置以铁匠铺出门点为原点。
// 每块为独立的透明 PNG，1 美术像素 = 1 世界单位。仅解码视口内的块。
export const patches = [
  { id: 'threshold', x: -128, y: -128, w: 256, h: 256 },
  { id: 'corner', x: 128, y: -128, w: 256, h: 256 }
];

export function visiblePatches(tiles, view) {
  return tiles.filter(p => p.x < view.x + view.w && p.x + p.w > view.x &&
                           p.y < view.y + view.h && p.y + p.h > view.y);
}

export function installStreet(Renderer, exit, sources, guides) {
  const draw = Renderer.prototype.drawLandmarksAndSignposts;
  const images = new Map();
  Renderer.prototype.drawLandmarksAndSignposts = function(ctx, state) {
    const view = { x: Math.round(this.camX - this.viewW / 2) - exit.targetX,
      y: Math.round(this.camY - this.viewH / 2) - exit.targetY, w: this.viewW, h: this.viewH };
    const visible = visiblePatches(patches, view);
    const active = new Set(visible.map(p => p.id));
    for (const id of images.keys()) if (!active.has(id)) images.delete(id);
    ctx.save();
    ctx.translate(exit.targetX, exit.targetY);
    ctx.imageSmoothingEnabled = false;
    for (const p of visible) {
      const url = sources['./street/' + p.id + '.png'];
      if (url && !images.has(p.id)) {
        const img = new Image();
        img.src = url;
        images.set(p.id, img);
      }
      const img = images.get(p.id);
      if (img?.complete && img.naturalWidth === p.w && img.naturalHeight === p.h)
        ctx.drawImage(img, p.x, p.y);
      if (guides) {
        ctx.strokeStyle = '#ffd675';
        ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);
        ctx.font = 'bold 13px monospace';
        ctx.fillStyle = '#32202d';
        ctx.fillRect(p.x + 4, p.y + p.h - 25, 175, 21);
        ctx.fillStyle = '#fff1cd';
        ctx.fillText(p.id + ' ' + p.w + 'x' + p.h, p.x + 9, p.y + p.h - 10);
      }
    }
    ctx.restore();
    return draw.call(this, ctx, state);
  };
}
