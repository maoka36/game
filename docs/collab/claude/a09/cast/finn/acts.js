// 芬恩：十几岁，反应最快也最藏不住；但活没干好时他会先收住，不跟着笑。
export default { id: 'finn', frame: 'finn_down', base: { calm: { pose: { face: 'calm' }, drift: { every: 9, at: 5, steps: [[5, { face: 'calm', head: [1, 0] }], [6.1, null], [7.4, { face: 'calm', head: [0, 1] }], [8.2, null]] } } }, acts: {
  oops: { keys: [[0, { face: 'oh', chest: -1 }], [0.7, { face: 'oh' }], [1.0, { face: 'calm', head: [0, 1], chest: 1 }], [2.2, { face: 'calm' }], [2.4, {}]] },
  peek: { keys: [[0, { face: 'calm', head: [1, 0] }], [0.9, { face: 'calm', head: [1, 1] }], [1.2, {}], [1.3, {}]] },
  cheer: { still: { face: 'grin' }, keys: [[0, { face: 'grin', chest: 1 }], [0.12, { face: 'grin', chest: -1, head: [0, -1] }], [0.3, { face: 'grin' }], [1.5, { face: 'calm' }], [1.7, {}]] },
  'cheer~low': { keys: [[0, { face: 'calm', head: [1, 0] }], [0.8, { face: 'calm' }], [1, {}]] },
  quiet: { keys: [[0, { face: 'calm', head: [1, 0] }], [0.5, { face: 'calm', head: [0, 1], chest: 1 }], [2.0, {}], [2.1, {}]] },
  'got-job': { still: { face: 'grin' }, keys: [[0, { face: 'oh', head: [0, -1] }], [0.35, { face: 'grin', head: [0, 1] }], [0.55, { face: 'grin' }], [1.4, {}], [1.5, {}]] },
  notice: { keys: [[0, { face: 'calm', head: [1, 0] }], [0.7, {}], [0.8, {}]] }, glance: { keys: [[0, { face: 'calm', head: [1, 0] }], [0.7, {}], [0.8, {}]] } } };
