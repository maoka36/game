import { fires } from '../../next-blade/road/climate.js';
import { currentAudio, mixLevels, onOutputChange, busNode, decodeSample } from '../../../docs/collab/gemini/audio/foley.js';
import { beds } from './beds.js';

const air = new URL('./air.mp3', import.meta.url);
const tracks = {
  hearth: new URL('./hearth.mp3', import.meta.url),
  passage: new URL('./passage.mp3', import.meta.url),
  northscore: new URL('./northscore.mp3', import.meta.url),
};
const falloff = (distance, radius) => Math.max(0, 1 - Math.abs(distance) / radius);

// World coordinates. Crossing a bridge should make water audible before the
// planks begin, and recede gradually on the far bank.
export function routeFor({area, x, y}, rain = false, weather) {
  if (rain) return { layers: { rain: .27 }, track: null };
  if (area === 'mine') return { layers: { mine: .18 }, track: 'northscore' };
  if (area === 'overworld') {
    const snow = Math.min(1, Math.max(0, (1360 - y) / 280));
    const river = falloff(y - 2220, 370);
    const camp = falloff(Math.min(...fires.map(p => Math.hypot(x-p.x, y-p.y))), 135);
    return { layers: {
      birds: .16 * (1 - snow) * (1 - .6 * river), gust: .04 + .14 * snow,
      stream: .29 * river, stove: .23 * camp,
      ...(weather?.rain ? { rain: .145 * weather.rain } : {}),
    }, track: y < 1220 ? 'northscore' : 'passage' };
  }
  if (area === 'capital') {
    const fountain = falloff(Math.hypot(x - 1202, y - 590), 280);
    const market = falloff(Math.hypot(x - 1750, y - 280), 500);
    const quay = x > 905 && x < 1900 ? falloff(y - (290 - .162 * (x - 915)), 138) : 0;
    const street = x > 2130 ? { tavern: .135 * falloff(x - 2721, 240), stove: .10 * falloff(x - 2257, 164) } : {};
    return { layers: { ...street, square: .084 + .086 * market, stream: .18 * fountain + .12 * quay, birds: .055 }, track: 'hearth' };
  }
  const rooms = {
    'royal-hall': { square: .082 }, 'lamp-backroom': { stove: .148, night: .048 },
    'kettle-tavern': { tavern: .157, stove: .087 }, 'bakery-front': { stove: .184, square: .058 },
    shop: { stove: .128 },
  };
  return { layers: rooms[area] || { night: .075 }, track: 'hearth' };
}

// Decode on demand. A late decode can populate the cache but cannot start a
// stale track after a door transition, a mute or a tab switch.
let ambience, music;
function buffer(key) {
  const score = !!tracks[key];
  let item = score ? music : ambience;
  if (!item || (score && item.key !== key && !item.loading)) {
    item = { key, loading: true };
    if (score) music = item;
    else ambience = item;
    decodeSample(score ? tracks[key] : air, score ? 32000 : 24000)
      .then(b => { item.buffer = b; })
      .catch(() => { /* A failed decoder must not block the game. */ })
      .finally(() => { item.loading = false; });
  }
  return !score || item.key === key ? item.buffer : null;
}

const playing = new Map(), marks = new Map(), rests = new Map(), fading = new Set();
let remaining = 0;
function stop(key, fade) {
  const entry = playing.get(key);
  if (!entry) return;
  const { source, gain, when, offset } = entry;
  const now = source.context.currentTime;
  const [start, length] = beds[key] || [0, source.buffer.duration];
  marks.set(key, start + (offset - start + now - when) % length);
  playing.delete(key);
  source.onended = null;
  if (fade) {
    gain.setTargetAtTime(0, now, .23);
    fading.add(source);
    source.onended = () => fading.delete(source);
  }
  source.stop(now + (fade ? 1.4 : 0));
}
function silence() {
  for (const key of playing.keys()) stop(key, false);
  // A suspended fade must not return under the new room after a short call.
  for (const source of fading) source.stop();
  fading.clear();
}
onOutputChange(() => {
  remaining = 0;
  if (!currentAudio()) silence();
});

function layer(c, key, volume) {
  const now = c.currentTime;
  if ((rests.get(key) || 0) > now) return;
  let entry = playing.get(key);
  if (!entry) {
    const sample = buffer(key);
    if (!sample) return;
    const source = c.createBufferSource(), node = c.createGain();
    source.buffer = sample;
    source.connect(node).connect(busNode(beds[key] ? 'ambience' : 'music'));
    const gain = node.gain;
    gain.value = 0;
    if (beds[key]) {
      const [start,length] = beds[key];
      source.loop = true;
      source.loopStart = start;
      source.loopEnd = start + length;
    }
    const offset = marks.get(key) ?? (source.loopStart || 0);
    entry = { source, gain, offset, when: now };
    playing.set(key, entry);
    source.onended = () => {
      if (playing.get(key) !== entry) return;
      playing.delete(key);
      marks.delete(key);
      rests.set(key, c.currentTime + 14);
    };
    source.start(now, offset);
  }
  if (entry.volume !== volume) {
    entry.gain.setTargetAtTime(volume, now, beds[key] ? .28 : .52);
    entry.volume = volume;
  }
}
export function updateSoundscape(location, dt, paused, weather) {
  remaining -= dt;
  if (remaining > 0) return;
  remaining = .16;
  const c = currentAudio();
  if (!c) return;
  const { layers, track } = routeFor(location, !!document.querySelector('[data-rain="on"]'), weather);
  const levels = mixLevels();
  const wanted = levels.ambience ? layers : {};
  if (track && levels.music && !document.querySelector('.fb[aria-label="锻造台"], .nb-bell')) {
    wanted[track] = (track === 'passage' ? .39 : .30) * (paused ? .68 : 1);
  }
  for (const key of playing.keys()) if (!(wanted[key] > .002)) stop(key, true);
  for (const [key, volume] of Object.entries(wanted)) if (volume > .002) layer(c,key,volume);
}
