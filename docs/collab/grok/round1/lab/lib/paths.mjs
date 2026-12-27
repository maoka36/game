import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const ROUND1 = join(here, '..', '..');
export const LAB = join(ROUND1, 'lab');
export const RESULTS = join(ROUND1, 'results');
export const REPO = join(ROUND1, '..', '..', '..', '..');
export const SRC = join(REPO, 'docs', 'collab', 'gemini', 'world', 'src');
export const VERSION = 'grok-round1-x01-x06-v1';
export const BASELINE_SHA = '24d58a8de96c93366249ab941bce0687c528e125';
export const TASK_SHA_NOTE = 'bb5b752244cbd1d4407e28f408f0df6125016cb1';
export const SEEDS = {
  primary: 104729,
  altA: 130363,
  altB: 155921,
  holdout: 196613,
};
