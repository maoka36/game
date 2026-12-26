// 全部用 WebAudio 合成，不需要音频文件
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let noiseBuf: AudioBuffer | null = null;
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.9; return muted; }
export function unlockAudio() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    void ctx.resume();
  } catch { /* 没有声音也能玩 */ }
}
function tone(f: number, to: number, dur: number, type: OscillatorType, vol: number, at = 0) {
  if (!ctx || !master || ctx.state !== 'running') return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(freq: number, q: number, dur: number, vol: number, at = 0, type: BiquadFilterType = 'bandpass') {
  if (!ctx || !master || !noiseBuf || ctx.state !== 'running') return;
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
/** 铁锤声：几个不成整数比的泛音叠起来，听着像金属 */
const clang = (base: number, vol: number, dur = 0.5) => {
  [1, 2.76, 5.4, 8.93].forEach((r, i) => tone(base * r, base * r * 0.995, dur / (1 + i * 0.5), 'sine', vol / (1 + i * 1.1)));
  noise(3500, 0.8, 0.05, vol * 0.8);
};
export const sfx = {
  tap: () => tone(520, 700, 0.06, 'triangle', 0.08),
  drawer: () => { noise(420, 1.2, 0.22, 0.25); tone(110, 80, 0.12, 'sine', 0.2, 0.16); },
  drop: () => { tone(260, 180, 0.09, 'triangle', 0.16); noise(1800, 2, 0.05, 0.1); },
  no: () => tone(170, 130, 0.14, 'square', 0.06),
  bellow: () => noise(300, 0.7, 0.35, 0.12, 0, 'lowpass'),
  gold: () => tone(880, 890, 0.08, 'sine', 0.05),
  /** 连续完美时越敲越高 */
  hammer: (combo: number, good: boolean) => (good ? clang(300 * 2 ** (Math.min(combo, 12) / 12), 0.3) : (tone(120, 70, 0.12, 'square', 0.12), noise(500, 1, 0.08, 0.2))),
  hiss: () => noise(5200, 0.5, 0.3, 0.12, 0, 'highpass'),
  crackle: () => { noise(2600, 6, 0.04, 0.35); tone(900, 300, 0.04, 'square', 0.05); },
  crack: () => { noise(1500, 1, 0.3, 0.6); tone(400, 60, 0.3, 'sawtooth', 0.2); },
  scrape: () => noise(4200 + Math.random() * 1500, 3, 0.09, 0.13),
  shing: () => { tone(1800, 3200, 0.5, 'sine', 0.12); tone(2700, 4300, 0.6, 'sine', 0.07, 0.05); },
  click: () => { noise(3000, 4, 0.03, 0.4); tone(700, 500, 0.05, 'square', 0.08); },
  squeak: (k: number) => tone(300 + k * 500, 360 + k * 560, 0.07, 'triangle', 0.09),
  lock: () => { clang(420, 0.2, 0.3); tone(840, 850, 0.2, 'triangle', 0.1, 0.04); },
  charge: (k: number) => tone(160 + k * 420, 180 + k * 460, 0.09, 'sawtooth', 0.04),
  slam: () => { tone(110, 32, 0.5, 'sine', 0.7); clang(230, 0.4, 0.9); noise(700, 0.5, 0.25, 0.5); },
  shatter: () => { for (let i = 0; i < 6; i++) tone(2200 + Math.random() * 2600, 1800, 0.18, 'sine', 0.07, i * 0.025); noise(6000, 1, 0.12, 0.2); },
  chime: (k = 0) => tone(660 * 2 ** (k / 12), 665 * 2 ** (k / 12), 0.35, 'sine', 0.12),
  thud: (k = 0) => { tone(150 + k * 26, 50, 0.22, 'sine', 0.5); noise(900, 1, 0.07, 0.25); },
  grade: (g: number) => {
    if (g === 0) return tone(900, 880, 0.3, 'sine', 0.12);
    const notes = [[], [523, 659], [523, 659, 784], [392, 523, 659, 784, 1047], [262, 392, 523, 659, 784, 1047, 1319]][g];
    if (g >= 3) { tone(60, 28, 1.2, 'sine', 0.8); noise(400, 0.4, 0.8, 0.5); }
    notes.forEach((f, i) => { tone(f, f, 0.7, 'triangle', 0.14, 0.1 + i * 0.09); tone(f * 2, f * 2, 0.6, 'sine', 0.05, 0.1 + i * 0.09); });
  },
  heartbeat: () => { tone(62, 40, 0.16, 'sine', 0.6); tone(56, 36, 0.16, 'sine', 0.45, 0.2); },
  slash: () => { noise(3800, 1.2, 0.1, 0.12); },
  crit: () => { noise(3000, 1, 0.14, 0.25); clang(520, 0.1, 0.25); },
  hurt: () => tone(190, 90, 0.12, 'square', 0.05),
  boom: () => { tone(120, 30, 0.4, 'sine', 0.6); noise(500, 0.5, 0.35, 0.5, 0, 'lowpass'); },
  coin: () => { tone(1320, 1330, 0.08, 'square', 0.05); tone(1760, 1770, 0.2, 'square', 0.05, 0.07); },
  card: (q: number) => { tone(520 + q * 130, 560 + q * 140, 0.14, 'triangle', 0.1); if (q >= 3) [0, 4, 7, 12].forEach((k, i) => tone(784 * 2 ** (k / 12), 784 * 2 ** (k / 12), 0.4, 'sine', 0.1, i * 0.06)); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.35, 'triangle', 0.13, i * 0.12)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.98, 0.4, 'triangle', 0.12, i * 0.2)),
};
