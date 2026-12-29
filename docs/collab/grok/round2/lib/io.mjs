import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

export function ensureDir(p) {
  mkdirSync(p, { recursive: true });
}

export function writeJson(path, obj) {
  ensureDir(dirname(path));
  writeFileSync(path, `${JSON.stringify(obj, null, 2)}\n`);
}

export function writeText(path, text) {
  ensureDir(dirname(path));
  writeFileSync(path, text.endsWith('\n') ? text : `${text}\n`);
}

export function writeCsv(path, rows, headers) {
  const cols = headers || (rows[0] ? Object.keys(rows[0]) : []);
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cols.join(',')];
  for (const row of rows) lines.push(cols.map((c) => esc(row[c])).join(','));
  writeText(path, lines.join('\n'));
}

export function readJson(path, fallback = null) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function parseArgs(argv = process.argv.slice(2)) {
  const out = {
    mode: argv.includes('--full') ? 'full' : 'quick',
    group: null,
    seed: 104729,
    jobs: 1,
    resume: argv.includes('--resume'),
    shard: 0,
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--group') out.group = argv[++i];
    else if (argv[i] === '--seed') out.seed = Number(argv[++i]) >>> 0;
    else if (argv[i] === '--jobs') out.jobs = Math.max(1, Number(argv[++i]) || 1);
    else if (argv[i] === '--shard') out.shard = Number(argv[++i]) || 0;
  }
  return out;
}
