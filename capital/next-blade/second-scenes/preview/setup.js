// 独立试玩的布置：谁在哪儿、走到哪里开始哪一段。正式主线不用这个文件，它只示范怎么调用。
import { query, sample } from '../../sandbox.js';
import css from '../../next-blade.css?inline';
import font from '../../font.css?inline';
import more from './preview.css?inline';
import font2 from '../font.css?inline';
import { createShow } from '../../show.js';
import { createPreview } from './world.js';

document.head.append(Object.assign(document.createElement('style'), { textContent: font + font2 + css + more }));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || query.has('calm');
const show = createShow({ calm }), world = createPreview(show, { calm, query });
globalThis.__SS_TEST__ = { show, world, get scenes() { return world.scenes; } };      // 只在试玩里有，给检查脚本用
Object.assign(sample, { storageKey: 'second_scenes_sample', stage: show.stage, seed: world.seed, install(core, scenery, extra) { show.install(core, extra); return world.join(core, scenery, extra); }, begin: world.begin });
