import { clips } from './clips.js';

// One context and one decoded buffer for the world, cutscenes and both benches.
let ac, master, bank, muted = false;
const voices = new Set();
const silent = () => muted || globalThis.document?.hidden;
export const isMuted = () => muted;
export const output = () => master;
function syncOutput() {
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
    loadBank(ac).catch(() => { /* Use the procedural cues on unsupported browsers. */ });
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
if (globalThis.document?.addEventListener) {
  for (const event of ['pointerdown', 'keydown', 'touchend']) {
    document.addEventListener(event, context, { capture: true, once: true });
  }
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

// Only a missing sample should trigger the synthesized fallback.
export function play(id, level, rate = 1, length = Infinity) {
  if (!context()) return true;
  if (!bank) return false;
  const [start, size] = clips[id], duration = Math.min(size / rate, length);
  const { source, gain } = voice(level, rate);
  const now = ac.currentTime;
  gain.setValueAtTime(level, now + duration * 0.75);
  gain.linearRampToValueAtTime(0, now + duration);
  source.start(now, start);
  source.stop(now + duration);
  return true;
}

let hit = 0;
export function strike(heavy, heat = 0.5, position = 0.5) {
  const hot = Math.min(1, Math.max(0, heat));
  const speed = (heavy ? 0.86 : 1.04) + 0.16 * position - 0.13 * hot;
  const i = hit++;
  if (!play('iron' + i % 3, (heavy ? 0.65 : 0.46) - 0.12 * hot, speed, 0.81 - 0.4 * hot)) return false;
  return play('body' + i % 2, heavy ? 0.56 : 0.12, heavy ? 0.92 : 1.19);
}

let stone;
// Each contact renews one friction sound. Without another tick it fades on its own.
export function grind(edge, hot) {
  if (!context()) return true;
  if (!bank) return false;
  const now = ac.currentTime, [start, size] = clips.wheel;
  if (!stone || !voices.has(stone.source) || now >= stone.end) {
    stone = voice(0, 1);
    stone.source.loop = true;
    stone.source.loopStart = start;
    stone.source.loopEnd = start + size;
    stone.source.start(now, start);
  }
  const { source, gain } = stone;
  source.playbackRate.setTargetAtTime(hot ? 0.83 : 1 + Math.min(0.2, edge * 0.06), now, 0.03);
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(hot ? 0.4 : 0.27, now, 0.012);
  gain.setTargetAtTime(0, now + 0.1, 0.022);
  stone.end = now + 0.2;
  source.stop(stone.end);
  return true;
}
