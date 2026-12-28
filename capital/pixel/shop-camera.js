import { ROOM } from './shop-scene.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Keep the original pixel scale. A very tall or wide viewport may exceed the
// painting by a few pixels, in which case use just enough zoom to cover it.
export function shopView({width, height}, scale) {
  const k = Math.max(scale, width / ROOM.width, height / ROOM.height);
  const vw = Math.min(ROOM.width, Math.ceil(width / k));
  const vh = Math.min(ROOM.height, Math.ceil(height / k));
  return {k, vw, vh};
}

// A single world-space crop for the painting, furniture, actors and light.
// Walking across the middle of the shop never pulls on the background.
// Only track the edges when the smith would otherwise leave the frame.
// No time-dependent lag, so stopping or resizing cannot overshoot the walls.
export function shopCamera(x, y, vw, vh) {
  const edge = Math.min(60, Math.round(vw * 0.2));
  const center = (ROOM.width - vw) / 2;
  const left = clamp(center, x - vw + edge, x - edge);
  const headroom = Math.min(164, vh - 14);
  const top = y - headroom;
  return {
    x: Math.round(clamp(left, 0, ROOM.width - vw)),
    y: Math.round(clamp(top, 0, ROOM.height - vh)),
  };
}
