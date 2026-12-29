// 布兰怎么演。他话少，情绪先到眼睛和手，嘴被胡子挡着，笑也只露一点。
export default {
  id: 'bran',
  base: { calm: { pose: { mouth: 'calm' }, drift: { every: 13, at: 7, steps: [[5.2, { mouth: 'calm', eyes: 'left' }], [6.6, null], [10.8, { mouth: 'calm', eyes: 'down' }], [11.9, null]] } }, wait: { pose: { mouth: 'calm', arm: 'cross' }, drift: { every: 9, at: 1, steps: [[4, { mouth: 'calm', arm: 'cross', eyes: 'right' }], [5.1, null]] } } },
  acts: {
    // 断剑修好：双手接，眉头松开，抿住，闭一下眼，抬头才咧嘴；笑完去拽围巾遮一遮
    'own-sword': { still: { brow: 'soft', eyes: 'down', mouth: 'hide', arm: 'look' }, keys: [[0, { brow: 'up', eyes: 'down', arm: 'both' }], [0.1, { brow: 'up', eyes: 'down', arm: 'look' }], [0.7, { brow: 'soft', eyes: 'down', mouth: 'press', arm: 'look', head: [0, 1] }], [1.5, { brow: 'soft', eyes: 'shut', mouth: 'press', arm: 'look', chest: 1 }], [2.0, { brow: 'soft', eyes: 'down', mouth: 'hide', arm: 'look' }], [2.6, { brow: 'up', mouth: 'grin', arm: 'both' }], [2.7, { brow: 'up', mouth: 'grin', chest: -1 }], [3.5, { brow: 'soft', eyes: 'right', mouth: 'hide', arm: 'into' }], [3.6, { brow: 'soft', eyes: 'right', mouth: 'hide', arm: 'scarf' }], [4.5, { mouth: 'corner', arm: 'into' }], [4.6, { mouth: 'corner' }], [5.3, {}]] },
    'try-weight': { still: { eyes: 'down', mouth: 'corner', arm: 'look' }, keys: [[0, { eyes: 'down', arm: 'both' }], [0.1, { eyes: 'down', arm: 'look' }], [0.55, { eyes: 'down', arm: 'look', chest: 1 }], [0.7, { eyes: 'down', arm: 'look' }], [1.0, { mouth: 'corner', head: [0, 1], arm: 'look' }], [1.3, { mouth: 'corner', arm: 'both' }], [1.4, { mouth: 'corner' }], [2.2, {}]] },
    'too-heavy': { still: { brow: 'knit', mouth: 'press' }, keys: [[0, { eyes: 'down', arm: 'both' }], [0.1, { eyes: 'down', arm: 'look', chest: 1 }], [0.5, { brow: 'grit', eyes: 'grit', mouth: 'grit', arm: 'look', chest: 2 }], [1.3, { brow: 'knit', eyes: 'right', mouth: 'press', arm: 'look', chest: 1 }], [1.9, { mouth: 'press', arm: 'both' }], [2.0, { mouth: 'press' }], [2.6, {}]] },
    // 别人打歪了：他看一眼就把头别开，给人留面子
    'look-away': { still: { eyes: 'right' }, keys: [[0, { eyes: 'left', brow: 'up' }], [0.6, { eyes: 'down' }], [0.9, { eyes: 'right', arm: 'out' }], [1.0, { eyes: 'right', arm: 'neck', head: [1, 0] }], [1.3, { eyes: 'right', arm: 'neck' }], [1.6, { eyes: 'right', arm: 'neck', head: [1, 0] }], [2.1, { eyes: 'right', arm: 'out' }], [2.2, { eyes: 'right' }], [2.7, {}]] },
    approve: { still: { mouth: 'corner' }, keys: [[0, { eyes: 'left', brow: 'up' }], [0.7, { eyes: 'left', mouth: 'hide' }], [1.1, { mouth: 'corner', head: [0, 1] }], [1.3, { mouth: 'corner' }], [2.1, {}]] },
    notice: { keys: [[0, { eyes: 'left' }], [0.6, { eyes: 'left', head: [0, 1] }], [0.78, { eyes: 'left' }], [1.1, {}]] },
    talk: { hold: true, keys: [[0, { brow: 'up' }], [0.5, { mouth: 'calm' }]] }, 'after-talk': { keys: [[0, { head: [0, 1] }], [0.2, {}], [0.5, {}]] },
    glance: { keys: [[0, { eyes: 'left' }], [0.8, {}], [0.9, {}]] }
  }
};
