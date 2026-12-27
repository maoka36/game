// C14: Standalone Placeholder Scene Renderer Consumer (ZERO dependency on Claude's files!).
// Demonstrates replacing at least TWO adjacent Dawn Capital street segments (`capital-shop-corner` +
// `capital-square-guild`) live via `window.__CLAUDE_ART_HOOKS__.registerSceneRenderer`, supporting
// clean unregister + re-register on the same map without resetting position, camera, drops, or story state!

export const PLACEHOLDER_CONSUMER_MANIFEST = Object.freeze({
  consumerId: 'gemini-placeholder-capital-v1',
  isPlaceholder: true,
  note: '占位示意图层（非 Claude 终稿像素美术），用于验证双邻段热替换、卸载与重装接口。',
  segments: [
    {
      segmentId: 'capital-shop-corner',
      expectedAssetSize: { w: 576, h: 576 },
      localDoor: { x: 160, y: 356 },
      worldDoor: { x: 895, y: 3430 },
    },
    {
      segmentId: 'capital-square-guild',
      expectedAssetSize: { w: 420, h: 420 },
      worldOrigin: { x: 1120, y: 3120 },
    },
  ],
});

/**
 * Installs a read-only placeholder renderer on TWO adjacent segments (`capital-shop-corner` and `capital-square-guild`).
 * Returns `{ uninstall, getDrawCounts }` so callers can register -> verify -> uninstall -> re-install live!
 */
export function mountPlaceholderTwoSegmentConsumer(hooks = window.__CLAUDE_ART_HOOKS__) {
  if (!hooks || typeof hooks.registerSceneRenderer !== 'function') {
    throw new Error('Scene renderer API not available on __CLAUDE_ART_HOOKS__');
  }
  const counts = { 'capital-shop-corner': 0, 'capital-square-guild': 0 };

  const unsubCorner = hooks.registerSceneRenderer('capital-shop-corner', {
    name: 'placeholder-shop-corner-consumer',
    drawGround(ctx, view, helpers) {
      counts['capital-shop-corner'] += 1;
      const b = view.segment.bounds;
      ctx.save();
      // Subtle pixel-grid cobblestone placeholder respecting exact (160,356)<->(895,3430) projection!
      ctx.fillStyle = 'rgba(176, 146, 108, 0.32)';
      ctx.fillRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8);
      ctx.strokeStyle = 'rgba(72, 46, 26, 0.24)';
      ctx.lineWidth = 1;
      for (let gx = b.x + 16; gx < b.x + b.w - 12; gx += 32) {
        ctx.beginPath(); ctx.moveTo(gx, b.y + 8); ctx.lineTo(gx, b.y + b.h - 8); ctx.stroke();
      }
      // Verify alignment marker right at worldDoor computed from local (160, 356)
      const doorWorld = helpers.localToWorld(160, 356);
      ctx.fillStyle = 'rgba(22, 106, 98, 0.35)';
      ctx.beginPath();
      ctx.arc(doorWorld.x, doorWorld.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(34, 20, 12, 0.72)';
      ctx.font = '700 9.5px "PingFang SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('占位替换段A·七号铺街角', b.x + 14, b.y + 22);
      ctx.restore();
    },
  });

  const unsubSquare = hooks.registerSceneRenderer('capital-square-guild', {
    name: 'placeholder-square-guild-consumer',
    drawGround(ctx, view) {
      counts['capital-square-guild'] += 1;
      const b = view.segment.bounds;
      ctx.save();
      ctx.fillStyle = 'rgba(164, 152, 134, 0.30)';
      ctx.fillRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8);
      // Placeholder golden crest stone paving before Royal Guild steps
      ctx.strokeStyle = 'rgba(206, 160, 62, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1194, 3334, 92, 44);
      ctx.fillStyle = 'rgba(34, 20, 12, 0.72)';
      ctx.font = '700 9.5px "PingFang SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('占位替换段B·金狮门前广场', b.x + 14, b.y + 22);
      ctx.restore();
    },
  });

  return {
    manifest: PLACEHOLDER_CONSUMER_MANIFEST,
    getDrawCounts: () => ({ ...counts }),
    uninstall: () => {
      unsubCorner();
      unsubSquare();
    },
  };
}
