// 第六轮 royal/play/scene.js 的加长版。build.mjs 把街区、屋子、铺门对它的引用都指到这里。
import * as base from '../../royal/play/scene.js'; import M from '../market.json'; import { extend } from './extend.js';
export * from '../../royal/play/scene.js';
export const MORE = extend(base, M, { alt: new URLSearchParams(globalThis.location?.search).get('props') === 'alt' });
export const { sideOf, camLimit, zone } = MORE;
