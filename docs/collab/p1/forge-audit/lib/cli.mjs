export const KNOWN_GROUPS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
export const BASELINE = 'fde67bc33ad215f4eb2ee3d029e78796e7668d90';
export const DEFAULT_SEED = 104729;
export const RESUME_SEED = 196613;
export const HOLDOUT_SEED = 271828;
export const DEFAULT_STRATEGY_VERSION = 'four-process-v1';

export function parseArgs(argv = process.argv.slice(2)) {
  const out = {
    mode: argv.includes('--full') ? 'full' : 'quick',
    group: null,
    seed: DEFAULT_SEED,
    samples: null,
    jobs: 1,
    resume: argv.includes('--resume'),
    chunk: 0,
    chunks: 1,
    strategyVersion: DEFAULT_STRATEGY_VERSION,
    strategyParams: {},
    cacheDir: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--group') out.group = String(argv[++i] ?? '');
    else if (a === '--seed') out.seed = Number(argv[++i]) >>> 0;
    else if (a === '--samples') out.samples = Number(argv[++i]);
    else if (a === '--jobs') out.jobs = Math.max(1, Number(argv[++i]) || 1);
    else if (a === '--chunk') out.chunk = Number(argv[++i]) || 0;
    else if (a === '--chunks') out.chunks = Math.max(1, Number(argv[++i]) || 1);
    else if (a === '--strategy-version') out.strategyVersion = String(argv[++i] ?? DEFAULT_STRATEGY_VERSION);
    else if (a === '--strategy-params') {
      const raw = argv[++i] ?? '{}';
      out.strategyParams = JSON.parse(raw);
    } else if (a === '--cache-dir') out.cacheDir = String(argv[++i] ?? '');
  }
  if (out.samples == null || !Number.isFinite(out.samples)) {
    out.samples = out.mode === 'full' ? 64 : 8;
  }
  return out;
}

export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}
