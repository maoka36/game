// Lightweight zero-dependency WebAudio procedural SFX for the Gemini playable prototype.
let audioCtx = null;
let muted = false;

function ensureCtx() {
  if (muted) return null;
  if (!audioCtx && typeof window !== 'undefined') {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(freq, dur, type = 'triangle', gain = 0.08, endFreq = freq, delay = 0) {
  const ctx = ensureCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
  }
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(gain, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

export const sfx = {
  isMuted() { return muted; },
  setMuted(v) { muted = !!v; },
  toggleMute() { muted = !muted; return muted; },
  tap() { tone(520, 0.06, 'triangle', 0.05, 420); },
  select() { tone(620, 0.07, 'triangle', 0.06, 760); },
  reject() { tone(240, 0.14, 'sawtooth', 0.05, 165); },
  warn() { tone(240, 0.14, 'sawtooth', 0.05, 165); },
  coin() {
    tone(1180, 0.11, 'sine', 0.07, 1340, 0);
    tone(1560, 0.18, 'sine', 0.07, 1760, 0.07);
  },
  stamp() {
    tone(140, 0.14, 'square', 0.09, 68, 0);
    tone(420, 0.08, 'triangle', 0.06, 260, 0.04);
  },
  drawSword() {
    tone(420, 0.22, 'sawtooth', 0.05, 1680, 0);
    tone(1480, 0.18, 'sine', 0.06, 2100, 0.08);
  },
  slice() {
    tone(980, 0.11, 'sawtooth', 0.07, 320, 0);
    tone(1620, 0.09, 'triangle', 0.05, 860, 0.03);
  },
  hammer(power = 0.6) {
    const base = 260 + power * 180;
    tone(base, 0.13, 'triangle', 0.08 + power * 0.04, base * 0.62, 0);
    tone(base * 2.7, 0.22, 'sine', 0.045, base * 2.5, 0.01);
  },
  hiss() {
    tone(320, 0.25, 'sawtooth', 0.03, 980, 0);
  },
  bell() {
    tone(660, 0.55, 'sine', 0.08, 654, 0);
    tone(1320, 0.42, 'sine', 0.04, 1312, 0.02);
  }
};
