import { clips } from './clips.js';

// One context and one decoded buffer for the world, cutscenes and both benches.
let ac, master, bank, muted = false;
const voices = new Set();
const silent = () => muted || globalThis.document?.hidden;
export const isMuted = () => muted;
function syncOutput() {
  if (silent()) speech?.stop();
  if (!master) return;
  master.gain.value = silent() ? 0 : 0.78;
  if (silent()) {
    for (const voice of voices) voice.stop();
    voices.clear();
  }
}
export function setMuted(value) {
  muted = !!value;
  syncOutput();
  return muted;
}

async function loadBank(c) {
  // Vite replaces this URL with embedded audio in each offline build.
  const url = new URL('./workshop.mp3', import.meta.url);
  const response = await fetch(url);
  if (!response.ok) throw new Error('Audio unavailable');
  bank = await c.decodeAudioData(await response.arrayBuffer());
}
export function context() {
  if (silent() || typeof window === 'undefined') return null;
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ac = new AC(); } catch { return null; }
    master = ac.createGain();
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -6;
    limit.knee.value = 6;
    limit.ratio.value = 8;
    master.connect(limit).connect(ac.destination);
    syncOutput();
    document.addEventListener('visibilitychange', syncOutput);
    loadBank(ac).catch(() => { /* Audio is optional. Keep the game playable without a decoder. */ });
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
if (globalThis.document?.addEventListener) {
  for (const event of ['pointerdown', 'keydown', 'touchend']) {
    document.addEventListener(event, context, { capture: true, once: true });
  }
}

// Speech shares the limiter and mute switch but cannot be evicted by footsteps.
let speech;
export function playDialogue(buffer, finish) {
  if (silent() || ac?.state !== 'running') return null;
  speech?.stop();
  const source = speech = ac.createBufferSource();
  source.buffer = buffer;
  source.connect(master);
  source.onended = () => {
    if (speech === source) speech = null;
    finish();
  };
  source.start();
  return source;
}

function voice(level, rate) {
  if (voices.size >= 16) {
    const oldest = voices.values().next().value;
    oldest.stop();
    voices.delete(oldest);
  }
  const source = ac.createBufferSource(), gain = ac.createGain();
  source.buffer = bank;
  source.playbackRate.value = rate;
  gain.gain.value = level;
  source.connect(gain).connect(master);
  voices.add(source);
  source.onended = () => voices.delete(source);
  return { source, gain: gain.gain };
}

// Never queue a late strike while the bank is decoding.
export function play(id, level, rate = 1, length = Infinity) {
  if (!context() || !bank) return;
  const [start, size] = clips[id], duration = Math.min(size / rate, length);
  const { source, gain } = voice(level, rate);
  const now = ac.currentTime;
  gain.setValueAtTime(level, now + duration * 0.68);
  gain.linearRampToValueAtTime(0, now + duration);
  source.start(now, start);
  source.stop(now + duration);
}

// Preserve the pitch of the recorded anvil. Vary material, attack and damping.
let heavyHit = 0, lightHit = 0;
export function strike(heavy, heat = 0.5, position = 0.5) {
  const hot = Math.min(1, Math.max(0, heat)), tip = position > 0.72;
  const tail = 0.72 - hot * 0.34;
  if (heavy) {
    const i = heavyHit++ % 3;
    play('mass' + i, 0.55);
    play(hot > 0.52 ? 'hot' : tip ? 'plate' : 'thick', 0.47, 1, tail - i * 0.04);
    play(tip ? 'tap' + i : 'rivet' + i, 0.08 + position * 0.13, 1, 0.32);
  } else {
    const i = lightHit++;
    play('tap' + i % 4, tip ? 0.39 : 0.31);
    play(tip ? 'plate' : 'rivet' + i % 3, 0.29 - hot * 0.13, 1, tail);
  }
  if (hot < 0.42) play('ring', (0.42 - hot) * 0.35);
}

export function quench(heat = 0.6) {
  play('splash', 0.21, 1, 0.43);
  play('steam', 0.14 + heat * 0.28, 1, 0.88 + heat);
}

// A renewed contact extends one looping voice. It fades automatically when
// movement stops, the player leaves the bench or the app stops ticking.
function sustained(id, hold, release) {
  let track;
  return (level, rate = 1) => {
    if (!bank || silent() || ac.state !== 'running') return;
    const now = ac.currentTime;
    if (!track || !voices.has(track.source) || now >= track.end) {
      const [start, size] = clips[id];
      track = voice(0, rate);
      track.source.loop = true;
      track.source.loopStart = start;
      track.source.loopEnd = start + size;
      track.source.start(now, start);
    }
    const { source, gain } = track;
    source.playbackRate.setTargetAtTime(rate, now, 0.04);
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(level, now, release / 6);
    gain.setTargetAtTime(0, now + hold, release / 5);
    track.end = now + hold + release;
    source.stop(track.end);
  };
}
export const hearth = sustained('hearth', 0.23, 0.29);
export const wheel = sustained('wheel', 0.09, 0.105);
