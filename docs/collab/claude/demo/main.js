import './sandbox.js';
import '@world/src/main.js';
import { ORDER_SLIPS } from '@world/src/forge-data.js';
import { registerLeaOrder } from './lea-order.js';
import scene from './art/lea-scene.webp?inline';
import cutout from './art/lea-cutout.webp?inline';
registerLeaOrder(window.__CLAUDE_ART_HOOKS__, { scene, cutout, order: ORDER_SLIPS.whiteFeather });
// 演示引导：把下一步要点的按钮圈出来
document.head.append(Object.assign(document.createElement('style'), { textContent: '#btn-ctx-primary[data-action="open-counter"],#cnt-take-slip:not([disabled]){animation:demo-ring 1.1s infinite}@keyframes demo-ring{0%{box-shadow:0 0 0 0 #ffe27a}100%{box-shadow:0 0 0 14px #ffe27a00}}' }));
