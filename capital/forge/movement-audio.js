import { snd } from './sound.js';
import { trails } from '../next-blade/field-ground.js';
import { STRIDE } from '../pixel/motion.js';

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
  let last, px, py, distance = 0, silence = 1, speed = 0;
  return ({ area, x, y }, paused, dt) => {
    if (!paused && area === 'shop') {
      const near = Math.max(0, 1 - Math.hypot(x - 128, y - 326) / 260);
      sound.hearth?.(0.023 + 0.044 * near);
    }
    const town = area === 'capital' || indoor(area);
    const travel = Math.hypot(x - px, (y - py) / (town ? .86 : 1));
    const timed = Number.isFinite(dt) && dt > 0;
    if (paused || travel > 24 || area !== last) {
      distance = speed = 0; silence = 1;
      if (!paused && ((last === 'capital' && indoor(area)) || (area === 'capital' && indoor(last)))) sound.door();
    } else if (town || area === 'overworld' || area === 'mine') {
      const half = STRIDE * .5 * (area === 'mine' ? .82 : town ? 1 : .75);
      silence += timed ? dt : .04;
      speed = timed ? speed + (travel / dt - speed) * Math.min(1, dt * 22) : 150;
      if (travel < .001 && silence > .28) distance = 0;
      distance += travel;
      if (distance >= half) {
        distance %= half;
        // At full sprint both contacts occur inside one recording. Accent
        // the next planted foot rather than doubling a still-playing boot.
        if (silence >= .14) {
          sound.step(town ? .153 : .166, indoor(area), surfaceAt(area, x, y), speed);
          silence = 0;
        }
      }
    }
    last = area; px = x; py = y;
  };
}
