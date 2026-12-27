// Repeatable script to export all 9 editable SVG vector sources into `docs/collab/gemini/art/svg/` (W15).
// Fixes Round-1 audit gap where git octal-quoted Chinese filenames skipped the 5 sword SVGs on remote push.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderFeatherSwordSVG, renderHelmetSVG, renderLeaBustSVG, SWORD_GRADES } from './weapons.js';
import { renderSmithPortraitSVG } from './characters.js';

const __dir = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dir, 'svg');
mkdirSync(outDir, { recursive: true });

const files = [];
for (const g of SWORD_GRADES) {
  const svg = renderFeatherSwordSVG({
    grade: g.grade,
    handle: g.grade === 0 ? 'wood' : 'leather',
    glow: false,
    scaleMode: 'closeup',
    makerMark: true,
  });
  const fname = `feather-sword-g${g.grade}-${g.name}.svg`;
  writeFileSync(join(outDir, fname), svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  files.push(fname);
}

const extras = [
  ['steel-helmet.svg', renderHelmetSVG('vertical')],
  ['lea-bust.svg', renderLeaBustSVG('delight')],
  ['smith-ryan.svg', renderSmithPortraitSVG(0)],
  ['smith-ella.svg', renderSmithPortraitSVG(1)],
];
for (const [fname, svg] of extras) {
  writeFileSync(join(outDir, fname), svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  files.push(fname);
}

console.log(`Exported ${files.length} editable SVG files to ${outDir}: ${files.join(', ')}`);
