import { context, play, strike, quench, hearth, wheel } from '../../docs/collab/gemini/audio/foley.js';

let stride = 0, knock = 0, nail = 0, air = 0, coin = 0, skim = 0;
export const snd = {
  wake: context,
  hearth, quench, clang: strike,
  place() { play('set', 0.34); play('thick', 0.15, 1, 0.27); },
  rivet() { play('rivet' + nail++ % 3, 0.36); },
  fit() { play('latch', 0.39); play('plate', 0.15, 1, 0.24); },
  crack() { play('crack', 0.48); },
  ding() { play('ring', 0.2); },
  skim() { play('rasp', 0.09, 1, 0.21); },
  scoop(gray) {
    const i = skim++ % 3;
    play(i === 0 ? 'coal' : 'fire', gray ? 0.095 : 0.15, 1, 0.18 + i * 0.047);
    if (i === 2) play('tap2', 0.075, 1, 0.1);
  },
  scrape() { play('paper', 0.16, 1, 0.28); },
  bellows() { play('air' + air++ % 2, 0.36); },
  bubble() { play('fire', 0.14, 1, 0.22); },
  pour() { play('pour', 0.18, 1, 0.76); play('fire', 0.33, 1, 0.91); },
  fire() { play('coal', 0.35); play('fire', 0.34); },
  hiss() { play('steam', 0.13, 1, 0.35); },
  door() { play('door', 0.32); },
  latch() { play('latch', 0.33); },
  no() { play('knock1', 0.23); },
  grind(edge, red) { wheel(red ? 0.34 : 0.26, red ? 0.94 : 1 + Math.min(0.045, edge * 0.02)); },
  hone() { play('edge', 0.3); },
  drop() { play('cut', 0.13); },
  crooked() { play('set', 0.43); play('knock2', 0.19); },
  miss() { play('thud', 0.34); },
  snug() { play('book', 0.26); },
  thud() { play('thud', 0.55); },
  ready() { play('swing', 0.14, 1, 0.13); },
  swing(big) { play(big ? 'swing' : 'cut', big ? 0.46 : 0.35); },
  break() { play('crack', 0.61); play('thud', 0.37); },
  knock() { play('knock' + knock++ % 3, 0.49); },
  nail() { play('nail' + nail++ % 3, 0.42); },
  step(level = 0.2, indoors = false) { play((indoors ? 'floor' : 'boot') + stride++ % 3, level); },
  coin() { play(coin++ % 2 ? 'change' : 'coin', 0.33); },
  paper() { play('paper', 0.32); },
  rain() { play('rain', 0.14); },
};
