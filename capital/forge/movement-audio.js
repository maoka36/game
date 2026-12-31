import { snd } from './sound.js';
import { trails } from '../next-blade/field-ground.js';
import { createGait } from '../pixel/motion.js';

// Read the same world-space paths as the terrain painter. This is called
// at footfall only. The bridges take priority over the road below them.
const segments = trails.flatMap((path, i) => path.slice(1).map(([u, v], j) => {
  const [x, y] = path[j], dx = u - x, dy = v - y;
  return { x, y, dx, dy, length2: dx * dx + dy * dy, radius: i ? 36 : 48 };
}));
export function surfaceAt(area, x, y) {
  if (area === 'overworld') {
    if (y >= 2164 && y <= 2276) {
      if (x >= 1510 && x <= 1760) return 'wood';
      if (x >= 430 && x <= 670) return 'boot';
    }
    for (const p of segments) {
      const u = x - p.x, v = y - p.y;
      const k = Math.min(1, Math.max(0, (u * p.dx + v * p.dy) / p.length2));
      if ((u - k * p.dx) ** 2 + (v - k * p.dy) ** 2 <= p.radius ** 2) return 'road';
    }
    return y < 1180 + 36 * Math.sin(x * .01) || (y < 2180 && x >= 1100) ? 'grit' : 'grass';
  }
  if (area === 'mine') return 'mine';
  if (area === 'capital') return 'boot';
  if (area === 'royal-hall') {
    const dais = ((x - 295) / 93) ** 2 + ((y - 427) / 46) ** 2 <= 1;
    const runner = y >= 434 && y <= 574 && Math.abs(x - 300 - (y - 434) * .59) <= 32;
    return dais || runner ? 'rug' : 'floor';
  }
  if (area === 'lamp-backroom' && ((x - 170) / 52) ** 2 + ((y - 269) / 26) ** 2 <= 1) return 'rug';
  return 'wood';
}

// Keep the walking cloth, heels and boards aligned with actual strides.
// Cutscene actors already drive their steps, so an active scene is silent here.
export function movementAudio(rooms, sound = snd) {
  const indoor = area => area === 'shop' || !!rooms[area];
  // Isolated previews may not supply a stage. Use the same gait rules there,
  // including the quarter-stride start and gathering the feet on release.
  let fallback, last, px, py, beat, silence = 1, speed = 0;
  return ({ area, x, y }, paused, dt, pose) => {
    if (!paused && area === 'shop') {
      const near = Math.max(0, 1 - Math.hypot(x - 128, y - 326) / 260);
      sound.hearth?.(0.023 + 0.044 * near);
    }
    const town = area === 'capital' || indoor(area);
    const dx = x - px, dy = (y - py) / (town ? .86 : 1);
    const travel = Math.hypot(dx, dy);
    const timed = Number.isFinite(dt) && dt > 0;
    const reset = paused || travel > 24 || area !== last;
    if (!pose) {
      if (reset || !fallback) fallback = createGait();
      const scale = area === 'mine' ? .82 : town ? 1 : .75;
      if (!reset && travel > .01) fallback.move(dx / scale, dy / scale);
      else fallback.rest(timed ? dt : .04);
      pose = fallback.pose;
    }
    const foot = Math.floor(pose.phase * 2);
    if (reset) {
      speed = 0; silence = 1;
      if (!paused && ((last === 'capital' && indoor(area)) || (area === 'capital' && indoor(last)))) sound.door();
    } else if (town || area === 'overworld' || area === 'mine') {
      silence += timed ? dt : .04;
      speed = timed ? speed + (travel / dt - speed) * Math.min(1, dt * 22) : 150;
      // Frames 0 and 6 plant a boot. At full sprint accent alternate contacts
      // instead of stacking a second recording over a still-playing foot.
      if (pose.walking && travel > .01 && foot !== beat && silence >= .14) {
        sound.step(town ? .153 : .166, indoor(area), surfaceAt(area, x, y), speed);
        silence = 0;
      }
    }
    last = area; px = x; py = y; beat = foot;
  };
}
