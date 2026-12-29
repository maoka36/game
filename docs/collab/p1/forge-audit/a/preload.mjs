const values = new Map();
if (!globalThis.window) {
  globalThis.window = {
    localStorage: {
      getItem: (k) => (values.has(k) ? values.get(k) : null),
      setItem: (k, v) => { values.set(k, String(v)); },
      removeItem: (k) => { values.delete(k); },
    },
  };
}
