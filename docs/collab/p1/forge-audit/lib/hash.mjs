import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const AUDIT = join(HERE, '..');
export const REPO = join(AUDIT, '..', '..', '..', '..');

const RULE_FILES = [
  'docs/collab/gemini/world/src/craft-rules.js',
  'docs/collab/gemini/world/src/forge-rules.js',
  'docs/collab/gemini/world/src/forge-data.js',
  'docs/collab/gemini/world/src/forge-tx.js',
  'docs/collab/gemini/world/src/bran-commission.js',
  'docs/collab/gemini/world/src/state.js',
  'docs/collab/gemini/world/src/inventory.js',
  'docs/collab/gemini/world/src/city-life-facts.js',
  'docs/collab/gemini/world/src/recipe-book.js',
  'docs/collab/gemini/world/src/pricing.js',
  'docs/collab/gemini/data/preview.js',
];

const CODE_ROOTS = [
  'capital/forge',
  'capital/first-forge.test.mjs',
  'capital/forge.test.mjs',
  'capital/tests/bench.py',
  'capital/tests/journey.py',
  'capital/tests/preview-grip.py',
  'capital/tests/order-economy.mjs',
  'docs/collab/p1/forge-audit',
];

const GENERATED_DIRS = new Set([
  'node_modules',
  '.cache',
  'cache',
  'results',
  'screens',
  'browser-out',
  'crosscheck',
  'preview-ui',
]);

function isGeneratedFile(abs) {
  const name = abs.split('/').pop();
  return name.endsWith('.sample.json')
    || name.endsWith('-result.json')
    || name === 'browser-results.json'
    || /^suite-.*\.json$/.test(name);
}

function walk(abs, acc) {
  if (!existsSync(abs)) return acc;
  const st = statSync(abs);
  if (st.isDirectory()) {
    for (const name of readdirSync(abs).sort()) {
      if (GENERATED_DIRS.has(name)) continue;
      walk(join(abs, name), acc);
    }
    return acc;
  }
  if (isGeneratedFile(abs)) return acc;
  if (/\.(js|mjs|py|css|json|md)$/.test(abs)) acc.push(abs);
  return acc;
}

function hashPaths(absPaths) {
  const h = createHash('sha256');
  for (const abs of absPaths.slice().sort()) {
    h.update(relative(REPO, abs));
    h.update('\0');
    h.update(readFileSync(abs));
    h.update('\0');
  }
  return h.digest('hex');
}

export function rulesHash() {
  const files = RULE_FILES.map((p) => join(REPO, p)).filter((p) => existsSync(p));
  return hashPaths(files);
}

export function codeHash() {
  const files = [];
  for (const root of CODE_ROOTS) walk(join(REPO, root), files);
  return hashPaths(files);
}

export function sha256Text(text) {
  return createHash('sha256').update(text).digest('hex');
}
