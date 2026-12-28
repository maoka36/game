// Stitch the two walkable planes once; no demo query strings or simulated deliveries.
import * as base from '../../royal/play/scene.js';
import M from '../market.json' with { type: 'json' };
import { extend } from './extend.js';
export * from '../../royal/play/scene.js';
export const MORE = extend(base, M);
export const { sideOf, camLimit, zone } = MORE;
