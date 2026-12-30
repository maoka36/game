import { snd } from './sound.js';

// Use actual foot travel, so pushing against a wall or holding a stick in a menu is silent.
export function movementAudio(rooms, sound = snd) {
  const indoor = area => area === 'shop' || !!rooms[area];
  let last, px, py, distance = 0;
  return ({ area, x, y }, paused) => {
    const travel = Math.hypot(x - px, y - py);
    if (paused || travel > 20 || area !== last) distance = 0;
    if (area !== last) {
      if (!paused && ((last === 'capital' && indoor(area)) || (area === 'capital' && indoor(last)))) sound.door();
    } else if (!paused && travel <= 20 && (area === 'capital' || indoor(area))) {
      distance += travel;
      if (distance >= 39) {
        distance -= 39;
        sound.step(0.135, area !== 'capital');
      }
    }
    last = area; px = x; py = y;
  };
}
