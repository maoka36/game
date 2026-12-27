export function mean(xs) {
  if (!xs.length) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function variance(xs) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1);
}

export function stdev(xs) {
  return Math.sqrt(variance(xs));
}

export function quantile(xs, q) {
  if (!xs.length) return null;
  const a = [...xs].sort((x, y) => x - y);
  const pos = (a.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return a[lo];
  return a[lo] * (hi - pos) + a[hi] * (pos - lo);
}

export function ci95(xs) {
  const n = xs.length;
  const m = mean(xs);
  const se = n ? stdev(xs) / Math.sqrt(n) : 0;
  return { n, mean: m, se, lo: m - 1.96 * se, hi: m + 1.96 * se };
}

export function pairedDiff(a, b) {
  const d = a.map((x, i) => x - b[i]);
  return { ...ci95(d), diffs: d };
}
