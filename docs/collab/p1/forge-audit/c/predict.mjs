#!/usr/bin/env node
// Apply one craft-rules gesture to a cloned craft snapshot. Reads JSON on stdin.
import * as C from '../../../gemini/world/src/craft-rules.js';

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const job = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
const c = structuredClone(job.craft);
let event = null;
if (job.op === 'strike') event = C.strike(c, job.x, job.y, !!job.heavy);
else if (job.op === 'quench') event = C.quenchBlade(c);
else if (job.op === 'reheat') event = C.reheat(c);
else if (job.op === 'fold') event = C.fold(c);
else if (job.op === 'grind') {
  const start = job.start || [...c.edge];
  event = C.grindAt(c, job.t, start);
} else if (job.op === 'drop') event = C.dropPart(c, job.x);
else throw new Error('unknown op ' + job.op);
const out = {
  event,
  craft: c,
  fit: C.fitOf(c),
  formed: C.formed(c),
  length: C.lengthOf(c),
  heavyMs: C.HEAVY_MS,
  boil: C.BOIL,
};
process.stdout.write(JSON.stringify(out));
