import { isMuted, setMuted, play, strike, quench } from './foley.js';

const warn = () => play('knock2', 0.24);
export const sfx = {
  isMuted, setMuted, quench, warn, reject: warn,
  toggleMute() { return setMuted(!isMuted()); },
  tap() { play('nail0', 0.095); },
  select() { play('latch', 0.14, 1, 0.2); },
  coin() { play('coin', 0.33); },
  stamp() { play('book', 0.38); play('nail2', 0.2); },
  drawSword() { play('draw', 0.28); },
  slice() { play('cut', 0.36); },
  hammer(power = 0.6) { strike(power >= 0.7); },
  hiss() { play('fire', 0.26, 1, 0.7); },
  bell() { play('ring', 0.24); },
};
