export function quantile(sorted, q) {
  if (!sorted.length) return null;
  const idx = (sorted.length - 1) * q;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] * (hi - idx) + sorted[hi] * (idx - lo);
}

export function summarize(values) {
  const xs = values.filter((x) => Number.isFinite(x)).slice().sort((a, b) => a - b);
  const n = xs.length;
  if (!n) return { n: 0 };
  const mean = xs.reduce((s, x) => s + x, 0) / n;
  const varSum = xs.reduce((s, x) => s + (x - mean) ** 2, 0);
  const sd = n > 1 ? Math.sqrt(varSum / (n - 1)) : 0;
  const se = n ? sd / Math.sqrt(n) : 0;
  return {
    n,
    mean: round4(mean),
    sd: round4(sd),
    min: xs[0],
    p10: round4(quantile(xs, 0.1)),
    p25: round4(quantile(xs, 0.25)),
    p50: round4(quantile(xs, 0.5)),
    p75: round4(quantile(xs, 0.75)),
    p90: round4(quantile(xs, 0.9)),
    max: xs[n - 1],
    ci95: [round4(mean - 1.96 * se), round4(mean + 1.96 * se)],
  };
}

export function round4(x) {
  return Math.round(x * 10000) / 10000;
}

export function round2(x) {
  return Math.round(x * 100) / 100;
}
