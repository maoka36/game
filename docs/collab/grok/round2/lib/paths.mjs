import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROUND2 = join(HERE, '..');
export const REPO = join(ROUND2, '..', '..', '..', '..');
// ROUND2 = docs/collab/grok/round2 → repo root is four levels up.
export const RESULTS = join(ROUND2, 'results');
export const GROUPS = join(ROUND2, 'groups');
export const SCENARIO = join(ROUND2, 'scenario');
export const REPLAY = join(ROUND2, 'replay');
export const WORLD_SRC = join(REPO, 'docs/collab/gemini/world/src');
export const BASELINE_SHA = '0fd0a2a';
export const RUNTIME_SHA = '9ab0700';
export const COMPARE_SHA = 'bc02009';
