// 掌勺的：话少。点一下头算打招呼（不动嘴），说到酒才松口。
export default { id: 'barkeep', frame: 'barkeep', base: { calm: { pose: { face: 'calm' }, drift: { every: 9, at: 6, steps: [[5, { face: 'calm', head: [1, 0] }], [6.4, null]] } } }, acts: {
  notice: { keys: [[0, { face: 'calm', head: [0, -1] }], [0.2, { face: 'calm', head: [0, 1] }], [0.5, {}], [0.6, {}]] }, again: { keys: [[0, { face: 'calm', head: [0, -1] }], [0.2, { face: 'calm', head: [0, 1] }], [0.5, {}], [0.6, {}]] },
  talk: { hold: true, keys: [[0, { face: 'calm' }], [1.2, { face: 'smile' }], [2.2, { face: 'calm' }]] }, 'after-talk': { keys: [[0, { face: 'calm', head: [0, 1] }], [0.4, {}], [0.5, {}]] } } };
