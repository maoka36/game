// Forge sounds, made on the spot. They follow the game's own mute switch.
import { sfx } from '../../docs/collab/gemini/audio/sfx.js';
let ac = null;
const ctx = () => {
  if (sfx.isMuted()) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!ac && AC) ac = new AC();
  if (ac?.state === 'suspended') ac.resume().catch(() => {});
  return ac;
};
export function tone(f, d = 0.12, v = 0.1, type = 'triangle', to = f, wait = 0) {
  const c = ctx(); if (!c) return;
  const o = c.createOscillator(), a = c.createGain(), n = c.currentTime + wait;
  o.type = type; o.frequency.setValueAtTime(f, n); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, n + d);
  a.gain.setValueAtTime(v, n); a.gain.exponentialRampToValueAtTime(0.001, n + d);
  o.connect(a).connect(c.destination); o.start(n); o.stop(n + d);
}
export function noise(d, f, v = 0.1, wait = 0) {
  const c = ctx(); if (!c) return;
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * d), c.sampleRate), q = b.getChannelData(0);
  for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length);
  const s = c.createBufferSource(), l = c.createBiquadFilter(), a = c.createGain(), n = c.currentTime + wait;
  l.type = 'bandpass'; l.frequency.value = f; a.gain.value = v; s.buffer = b;
  s.connect(l).connect(a).connect(c.destination); s.start(n);
}
export const snd = {
  wake: ctx,
  clang(heavy, heat) {
    const f = (heavy ? 340 : 640) + (1 - heat) * 260;
    tone(f, 0.28, 0.1, 'square', f * 0.8); tone(f * 2.7, 0.5, 0.045, 'sine'); noise(0.07, 2600, heavy ? 0.32 : 0.16);
    if (heavy) tone(92, 0.18, 0.3, 'sine', 44);
  },
  crack() { tone(150, 0.4, 0.22, 'sawtooth', 48); noise(0.16, 900, 0.25); },
  ding() { tone(1250, 0.7, 0.08); tone(1880, 0.5, 0.05); },
  scoop(gray) { tone(gray ? 240 : 140, 0.12, 0.14, 'square', 70); },
  scrape() { noise(0.06, 700, 0.05); },
  bellows() { noise(0.4, 260, 0.22); },
  bubble() { tone(170, 0.09, 0.1, 'sine', 90); },
  pour() { noise(1.1, 420, 0.18); },
  fire() { noise(0.5, 500, 0.22); },
  hiss(v = 0.2) { noise(0.55, 3800, v); },
  no() { tone(130, 0.12, 0.16, 'triangle', 90); },
  grind(v, red) { noise(0.09, red ? 1500 : 3600, 0.12); if (!red) tone(1500 + v * 350, 0.06, 0.022, 'sawtooth'); },
  drop() { tone(700, 0.05, 0.07, 'square'); },
  crooked() { tone(150, 0.18, 0.22, 'square', 80); },
  miss() { tone(110, 0.15, 0.18, 'square', 60); noise(0.1, 600, 0.18); },
  snug() { tone(900, 0.1, 0.12, 'square'); },
  type(who) { tone(who === 'bran' ? 150 : who === 'finn' ? 420 : 300, 0.03, 0.018, 'square'); },
  thud() { tone(110, 0.22, 0.3, 'sine', 42); noise(0.09, 1500, 0.24); },
  ready() { tone(520, 0.05, 0.07); },
  swing(big) { noise(big ? 0.34 : 0.22, big ? 620 : 900, 0.24); },
  break() { noise(0.3, 520, 0.5); tone(82, 0.32, 0.34, 'sine', 36); tone(900, 0.3, 0.06, 'square', 500); },
  knock() { tone(150, 0.1, 0.32, 'sine', 70); noise(0.05, 700, 0.2); },
  step() { noise(0.05, 240, 0.12); },
  coin() { tone(1180, 0.11, 0.07, 'sine', 1340); tone(1560, 0.18, 0.07, 'sine', 1760, 0.07); },
  paper() { noise(0.28, 3000, 0.09); },
  rain() { noise(1.3, 1500, 0.035); },
};
