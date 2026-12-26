// 用 WebAudio 合成的占位音效，不需要音频文件
let ctx: AudioContext | null = null;
let muted = false;
const last: Record<string, number> = {};

export function unlockAudio() {
  try { ctx ??= new AudioContext(); void ctx.resume(); } catch { /* 没有音频也能玩 */ }
}
export const isMuted = () => muted;
export const toggleMute = () => (muted = !muted);

function tone(freq: number, to: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur);
}
const SFX = {
  shoot: () => tone(420, 640, 0.05, 'triangle', 0.025),
  fed: () => { tone(660, 680, 0.08, 'sine', 0.09); tone(990, 1000, 0.12, 'sine', 0.08, 0.06); },
  leak: () => tone(220, 80, 0.3, 'sawtooth', 0.1),
  place: () => tone(180, 330, 0.12, 'square', 0.06),
  buy: () => tone(880, 1200, 0.07, 'sine', 0.07),
  deny: () => tone(160, 130, 0.14, 'square', 0.05),
  skill: () => { tone(330, 660, 0.18, 'sawtooth', 0.06); tone(500, 990, 0.2, 'triangle', 0.08, 0.05); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.1, i * 0.12)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.97, 0.3, 'triangle', 0.1, i * 0.18)),
};
export function sfx(name: keyof typeof SFX) {
  if (muted || !ctx || ctx.state !== 'running') return;
  const now = performance.now();
  if (now - (last[name] ?? 0) < 45) return; // 防止大量音效叠在一起
  last[name] = now;
  SFX[name]();
}
