// Puts the staging in place before ../main.js starts the game.
import { query, sample } from './sandbox.js';
import css from './next-blade.css?inline';
import font from './font.css?inline';
import { createShow } from './show.js';
import { createTale } from './story.js';

document.head.append(Object.assign(document.createElement('style'), { textContent: font + css }));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || query.has('calm');
const show = createShow({ calm }), tale = createTale(show, { calm, query });
globalThis.__NB_TEST__ = { show, tale };      // 只在样片里有，给走位检查用
Object.assign(sample, { stage: show.stage, seed: tale.seed, install(core, scenery, more) { show.install(core, more); return tale.join(core, scenery, more); }, begin: tale.begin });
