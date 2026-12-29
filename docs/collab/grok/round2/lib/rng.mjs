/** Independent streams: seed and shard fully determine the sequence. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function streamSeed(base, group, shard = 0) {
  const g = [...String(group)].reduce((s, ch) => (s * 33 + ch.charCodeAt(0)) >>> 0, 2166136261);
  return (Math.imul(base >>> 0, 16777619) ^ g ^ Math.imul(shard + 1, 2246822519)) >>> 0;
}

export function rngFor(base, group, shard = 0) {
  return mulberry32(streamSeed(base, group, shard));
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function randInt(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}
