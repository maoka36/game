// 艾琳怎么演。平时冷静，不笑；情绪走得慢，先是视线，再是手，最后才是嘴角。
// arm：hilt 扶剑 / hold 握剑举起 / salute 抚胸礼。sword：hip 挂在腰上 / hand 在右手里（剑由外面画）。
export default { id: 'eileen', base: { calm: { pose: {}, drift: { every: 10, at: 3, steps: [[4.2, { eyes: 'left' }], [5.6, null], [6.2, { eyes: 'right' }], [7.4, null]] } } }, acts: {
  // 平常执勤：手搭上剑柄，看两边，放下
  'touch-hilt': { sword: 'hip', still: { arm: 'hilt' }, keys: [[0, { arm: 'reach' }], [0.1, { arm: 'hilt' }], [0.7, { arm: 'hilt', eyes: 'left' }], [1.5, { arm: 'hilt', eyes: 'right' }], [2.2, { arm: 'hilt' }], [2.8, { arm: 'reach' }], [2.9, {}], [3.0, {}]] },
  // 第一次握到新剑：先看，举起来，顺着剑身看上去，翻一下，认可了才收回腰间
  'first-grip': { still: { arm: 'hold', eyes: 'left', mouth: 'corner', sword: 'hand' }, keys: [[0, { eyes: 'down', sword: 'none' }], [0.7, { eyes: 'down', arm: 'reach', sword: 'none' }], [0.8, { eyes: 'down', arm: 'hold', sword: 'hand' }], [1.3, { eyes: 'left', arm: 'hold', sword: 'hand', chest: -1 }], [2.0, { eyes: 'left', brow: 'up', arm: 'hold', sword: 'tilt' }], [2.7, { eyes: 'left', brow: 'up', arm: 'hold', sword: 'hand' }], [3.1, { eyes: 'left', mouth: 'corner', arm: 'hold', sword: 'hand' }], [4.0, { eyes: 'down', mouth: 'corner', arm: 'reach', sword: 'hip' }], [4.1, { eyes: 'down', mouth: 'corner', arm: 'hilt', sword: 'hip' }], [4.9, { mouth: 'corner', arm: 'hilt', head: [0, 1] }], [5.15, { mouth: 'corner', arm: 'hilt' }], [5.6, { mouth: 'corner', arm: 'reach' }], [5.7, { mouth: 'corner' }], [6.3, {}]] },
  // 认出炉印：摸到剑柄上的印，低头确认，抬头看见你，嘴角松开，抚胸点头
  'know-mark': { sword: 'hip', still: { mouth: 'smile', arm: 'salute' }, keys: [[0, { eyes: 'right' }], [0.5, { eyes: 'right', arm: 'reach' }], [0.6, { eyes: 'right', arm: 'hilt' }], [0.9, { eyes: 'down', arm: 'hilt', head: [0, 1] }], [1.8, { brow: 'up', eyes: 'wide', arm: 'hilt' }], [2.4, { brow: 'soft', mouth: 'corner', arm: 'hilt' }], [2.9, { brow: 'soft', mouth: 'smile', arm: 'reach' }], [3.0, { brow: 'soft', mouth: 'smile', arm: 'salute' }], [3.35, { brow: 'soft', eyes: 'shut', mouth: 'smile', arm: 'salute', head: [0, 1] }], [3.8, { brow: 'soft', mouth: 'smile', arm: 'salute' }], [4.5, { mouth: 'corner', arm: 'reach' }], [4.6, { mouth: 'corner' }], [5.4, {}]] },
  notice: { keys: [[0, { eyes: 'right' }], [0.5, { head: [0, 1] }], [0.7, {}], [0.8, {}]] },
  again: { keys: [[0, { eyes: 'right' }], [0.4, { mouth: 'corner', head: [0, 1] }], [0.65, { mouth: 'corner' }], [1.6, {}]] },
  talk: { hold: true, keys: [[0, {}]] }, 'after-talk': { keys: [[0, { head: [0, 1] }], [0.25, {}], [0.4, {}]] },
  glance: { keys: [[0, { eyes: 'left' }], [0.8, {}], [0.9, {}]] } } };
