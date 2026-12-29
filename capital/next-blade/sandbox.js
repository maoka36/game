// The trial page keeps everything in memory. Nothing here can reach the player's own save.
// This module must run before the game's modules, because they read storage when they load.
const box = new Map();
export const memory = {
  get length() { return box.size; }, key: i => [...box.keys()][i] ?? null,
  getItem: k => (box.has(String(k)) ? box.get(String(k)) : null), setItem(k, v) { box.set(String(k), String(v)); }, removeItem(k) { box.delete(String(k)); }, clear() { box.clear(); },
};
for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { configurable: true, get: () => memory });
export const query = new URLSearchParams(location.search);
// main.js looks for this object. The real game never defines it.
export const sample = globalThis.__CAPITAL_SAMPLE__ = { storageKey: 'next_blade_sample' };
