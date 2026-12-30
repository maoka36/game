import { context as ctx, output, play, strike, grind } from '../../docs/collab/gemini/audio/foley.js';

let stride = 0, knock = 0;
export function tone(f, d = 0.12, v = 0.1, type = 'triangle', to = f, wait = 0) {
  const c = ctx(); if (!c) return;
  const o = c.createOscillator(), a = c.createGain(), n = c.currentTime + wait;
  o.type = type; o.frequency.setValueAtTime(f, n); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, n + d);
  a.gain.setValueAtTime(v, n); a.gain.exponentialRampToValueAtTime(0.001, n + d);
  o.connect(a).connect(output()); o.start(n); o.stop(n + d);
}
export function noise(d, f, v = 0.1, wait = 0) {
  const c = ctx(); if (!c) return;
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * d), c.sampleRate), q = b.getChannelData(0);
  for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length);
  const s = c.createBufferSource(), l = c.createBiquadFilter(), a = c.createGain(), n = c.currentTime + wait;
  l.type = 'bandpass'; l.frequency.value = f; a.gain.value = v; s.buffer = b;
  s.connect(l).connect(a).connect(output()); s.start(n);
}
export const snd = {
  wake: ctx,
  clang(heavy, heat = 0.5, position) {
    if (strike(heavy, heat, position)) return;
    const f = (heavy ? 340 : 640) + (1 - heat) * 260;
    tone(f, 0.28, 0.1, 'square', f * 0.8); tone(f * 2.7, 0.5, 0.045, 'sine'); noise(0.07, 2600, heavy ? 0.32 : 0.16);
    if (heavy) tone(92, 0.18, 0.3, 'sine', 44);
  },
  crack() { if (play('wood1', 0.56, 1.32)) return; tone(150, 0.4, 0.22, 'sawtooth', 48); noise(0.16, 900, 0.25); },
  ding() { tone(1250, 0.7, 0.08); tone(1880, 0.5, 0.05); },
  skim() { if (!play('air', 0.14, 1.68, 0.15)) noise(0.09, 700, 0.05); },
  scoop(gray) { if (play('pour', 0.22, gray ? 1.7 : 1.34, 0.19)) return; tone(gray ? 240 : 140, 0.12, 0.14, 'square', 70); },
  scrape() { if (play('paper', 0.095, 1.26, 0.11)) return; noise(0.06, 700, 0.05); },
  bellows() { if (play('air', 0.33, 1.16)) return; noise(0.4, 260, 0.22); },
  bubble() { if (play('pour', 0.13, 1.8, 0.12)) return; tone(170, 0.09, 0.1, 'sine', 90); },
  pour() { if (play('pour', 0.38, 1.24)) return; noise(1.1, 420, 0.18); },
  fire() { if (play('fire', 0.34)) return; noise(0.5, 500, 0.22); },
  hiss(v = 0.2) { if (play('steam', v, 1.5, 0.46)) return; noise(0.55, 3800, v); },
  quench(heat) { if (!play('steam', 0.24 + heat * 0.26, 1.38 - 0.26 * heat)) noise(0.73, 3800, 0.21); },
  door() { if (!play('door', 0.3)) this.knock(); },
  no() { tone(130, 0.12, 0.16, 'triangle', 90); },
  grind(v, red) { if (grind(v, red)) return; noise(0.09, red ? 1500 : 3600, 0.12); if (!red) tone(1500 + v * 350, 0.06, 0.022, 'sawtooth'); },
  drop() { if (play('wood1', 0.17, 1.52)) return; tone(700, 0.05, 0.07, 'square'); },
  crooked() { tone(150, 0.18, 0.22, 'square', 80); },
  miss() { if (play('wood0', 0.32, 0.78)) return; tone(110, 0.15, 0.18, 'square', 60); noise(0.1, 600, 0.18); },
  snug() { if (play('wood1', 0.23, 1.4)) return; tone(900, 0.1, 0.12, 'square'); },
  type(who) { tone(who === 'bran' ? 150 : who === 'finn' ? 420 : 300, 0.03, 0.01, 'square'); },
  thud() { if (play('body0', 0.54, 0.87)) return; tone(110, 0.22, 0.3, 'sine', 42); noise(0.09, 1500, 0.24); },
  ready() { tone(520, 0.05, 0.07); },
  swing(big) { if (play('swing', big ? 0.46 : 0.3, big ? 0.88 : 1.16)) return; noise(big ? 0.34 : 0.22, big ? 620 : 900, 0.24); },
  break() { noise(0.3, 520, 0.5); tone(82, 0.32, 0.34, 'sine', 36); tone(900, 0.3, 0.06, 'square', 500); },
  knock() { if (play('wood' + knock++ % 2, 0.43, 0.92)) return; tone(150, 0.1, 0.32, 'sine', 70); noise(0.05, 700, 0.2); },
  step(level = 0.2, indoors = false) { if (play('boot' + stride++ % 3, level, indoors ? 0.94 : 1.06)) return; noise(0.05, 240, 0.12); },
  coin() { if (play('coin', 0.34)) return; tone(1180, 0.11, 0.07, 'sine', 1340); tone(1560, 0.18, 0.07, 'sine', 1760, 0.07); },
  paper() { if (play('paper', 0.31)) return; noise(0.28, 3000, 0.09); },
  rain() { noise(1.3, 1500, 0.035); },
};
