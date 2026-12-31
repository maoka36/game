import { clips } from './clips.js';

// One context and one decoded buffer for the world, cutscenes and both benches.
let ac, master, effects, bank, muted = false;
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
    effects = ac.createGain();
    effects.connect(master);
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -6;
    limit.knee.value = 6;
    limit.ratio.value = 8;
    master.connect(limit).connect(ac.destination);
    syncOutput();
    document.addEventListener('visibilitychange', syncOutput);
    loadBank(ac).catch(() => { /* Audio is optional. Keep the game playable without a decoder. */ });
  }
  if (ac.state === 'suspended' || ac.state === 'interrupted') ac.resume().catch(() => {});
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
  // Lower only the workshop and street beneath an actual spoken line. During
  // the trial, most lines remain silent and need no change to the mix.
  effects.gain.setTargetAtTime(0.58, ac.currentTime, 0.024);
  source.onended = () => {
    if (speech === source) {
      speech = null;
      effects.gain.setTargetAtTime(1, ac.currentTime, 0.14);
    }
    finish();
  };
  source.start();
  return source;
}

function voice(level, rate) {
  if (voices.size >= 16) {
    // Keep continuous contact sound when several metal transients overlap.
    let oldest;
    for (const v of voices) if (!v.loop) { oldest = v; break; }
    oldest ??= voices.values().next().value;
    oldest.stop();
    voices.delete(oldest);
  }
  const source = ac.createBufferSource(), gain = ac.createGain();
  source.buffer = bank;
  source.playbackRate.value = rate;
  gain.gain.value = level;
  source.connect(gain).connect(effects);
  voices.add(source);
  source.onended = () => voices.delete(source);
  return { source, gain: gain.gain };
}

// Never queue a late strike while the bank is decoding.
export function play(id, level, rate = 1, length = Infinity, delay = 0) {
  if (context()?.state !== 'running' || !bank || !(level > 0)) return;
  const [start, size] = clips[id], duration = Math.min(size / rate, length);
  const { source, gain } = voice(level, rate);
  const now = ac.currentTime + delay;
  gain.setValueAtTime(level, now + duration * 0.68);
  gain.linearRampToValueAtTime(0, now + duration);
  source.start(now, start);
  source.stop(now + duration);
}

// Preserve the pitch of the recorded anvil. Vary material, attack and damping.
let heavyHit = 0, lightHit = 0;
export function strike(heavy, heat = 0.5, position = 0.5) {
  const hot = Math.min(1, Math.max(0, heat));
  const along = Math.min(1, Math.max(0, position));
  const tip = along > 0.72;
  // Thin steel rings longer. Hot steel absorbs the blow. The recorded
  // contact leads the body by a few ms instead of stacking all three peaks.
  const tail = 0.56 + along * 0.18 - hot * 0.32;
  if (heavy) {
    const i = heavyHit++ % 3;
    play(hot > 0.52 ? 'hot' : tip ? 'plate' : 'thick', 0.49, 1, tail);
    play('mass' + i, 0.44 - along * 0.11, 1, 0.28 - hot * 0.06, 0.009);
    play(tip ? 'tap' + i : 'rivet' + i, 0.08 + along * 0.11, 1, 0.24, 0.015);
  } else {
    const i = lightHit++;
    play('tap' + i % 4, 0.3 + along * 0.075);
    play(tip ? 'plate' : 'rivet' + i % 3, 0.26 - hot * 0.13, 1, tail, 0.008);
  }
  if (hot < 0.42) play('ring', (0.42 - hot) * (0.24 + along * 0.16), 1, tail, 0.023);
}

export function quench(heat = 0.6) {
  const hot = Math.min(1, Math.max(0, heat));
  play('splash', 0.24, 1, 0.44);
  play('steam', 0.13 + hot * 0.24, 1, 0.88 + hot, 0.045);
}

// A renewed contact extends one looping voice. It fades automatically when
// movement stops, the player leaves the bench or the app stops ticking.
function sustained(id, hold, release) {
  let track;
  return (level, rate = 1) => {
    if (!bank || silent() || ac.state !== 'running') return;
    const now = ac.currentTime;
    // The roaming scene may request the hearth every frame. Refresh a
    // steady level at most twice per hold, keeping a safety margin to fade.
    if (track && voices.has(track.source) && now < track.refresh &&
        Math.abs(track.level - level) < 0.006 && track.rate === rate) return;
    if (!track || !voices.has(track.source) || now >= track.end) {
      const [start, size] = clips[id];
      track = voice(0, rate);
      track.source.loop = true;
      track.source.loopStart = start;
      track.source.loopEnd = start + size;
      track.source.start(now, start);
    }
    const { source, gain } = track;
    if (track.rate !== rate) source.playbackRate.setTargetAtTime(rate, now, 0.04);
    track.rate = rate;
    track.level = level;
    track.refresh = now + hold * 0.5;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(level, now, release / 6);
    gain.setTargetAtTime(0, now + hold, release / 5);
    track.end = now + hold + release;
    source.stop(track.end);
  };
}
export const hearth = sustained('hearth', 0.23, 0.29);
export const wheel = sustained('wheel', 0.09, 0.105);
