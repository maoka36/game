// 格雷文：不笑。第一次先把那一笔写完才抬头，手按住纸；再来立刻抬头，把铅笔收起来等你说。
export default { id: 'greven', frame: 'greven_write0', base: { calm: { pose: { use: 'greven_write0' }, drift: { every: 6.4, steps: [[0.34, { use: 'greven_write1' }], [0.64, null], [0.92, { use: 'greven_write1' }], [1.26, null], [3.0, { use: 'greven_write1' }], [3.3, null], [3.62, { use: 'greven_write1' }], [3.98, null]] } } }, acts: {
  'first-meet': { keys: [[0, { use: 'greven_write1' }], [0.3, { use: 'greven_write0' }], [1.0, { use: 'greven_look' }], [1.6, { use: 'greven_press' }], [3.6, { use: 'greven_look' }], [4.0, {}]] },
  again: { keys: [[0, { use: 'greven_look' }], [0.5, { use: 'greven_look', head: [0, 1] }], [0.7, { use: 'greven_stow' }], [2.8, { use: 'greven_look' }], [3.1, {}]] },
  talk: { hold: true, keys: [[0, { use: 'greven_look' }]] }, 'after-talk': { keys: [[0, { use: 'greven_look' }], [0.5, {}], [0.6, {}]] }, notice: { keys: [[0, { use: 'greven_look' }], [0.9, {}], [1, {}]] } } };
