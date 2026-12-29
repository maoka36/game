// Pure deterministic helpers for P01 Shop Life (ZERO DOM, ZERO wall-clock progression, ZERO Math.random).

export function isPlainObj(v) {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

export function finiteOrNull(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

export function nonEmptyStrOrNull(v) {
  return typeof v === 'string' && v.trim().length > 0 ? v.trim() : null;
}

export function deepClone(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => deepClone(item));
  const out = {};
  for (const key of Object.keys(value)) {
    const v = value[key];
    if (v !== undefined && typeof v !== 'function') {
      out[key] = deepClone(v);
    }
  }
  return out;
}

export function deepFreeze(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  Object.freeze(obj);
  for (const k of Object.keys(obj)) {
    deepFreeze(obj[k]);
  }
  return obj;
}

/** Deterministic Mulberry32 PRNG (integer seed -> float in [0, 1)). */
export function createSeededRng(seed) {
  let state = (Number(seed) >>> 0) || 1;
  return function nextFloat() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 32-bit FNV-1a hash combining arbitrary string/number parts into a fixed seed. */
export function hashSeed(...parts) {
  let h = 0x811C9DC5;
  for (const part of parts) {
    const str = String(part ?? '');
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    h ^= 0x1F;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function pickDeterministic(list, seed, count) {
  if (!Array.isArray(list) || list.length === 0) return [];
  const rng = createSeededRng(seed);
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.max(0, Math.min(count, copy.length)));
}

export function utf8ByteLength(str) {
  return new TextEncoder().encode(String(str)).length;
}

export function assertSerializable(value, label = 'value') {
  const serialized = JSON.stringify(value);
  if (typeof serialized !== 'string') {
    throw new Error(`${label} is not JSON-serializable`);
  }
  return serialized;
}
