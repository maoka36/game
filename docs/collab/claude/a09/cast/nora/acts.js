// 诺拉：前台，记性好。第一次先打量、低头看单子；再来不用问名字，先笑，再低头看单子。
export default { id: 'nora', frame: 'nora', base: { calm: { pose: { face: 'calm' }, drift: { every: 7, at: 1, steps: [[2.6, { face: 'calm', head: [0, 1] }], [5.2, null]] } } }, acts: {
  'first-meet': { keys: [[0, { face: 'calm', head: [0, 1] }], [0.35, { face: 'calm' }], [0.8, { face: 'calm', head: [1, 0] }], [1.5, { face: 'calm', head: [0, 1] }], [2.4, { face: 'calm' }], [2.8, {}]] },
  again: { still: { face: 'smile' }, keys: [[0, { face: 'calm' }], [0.12, { face: 'smile', head: [0, -1] }], [0.3, { face: 'smile' }], [1.3, { face: 'smile', head: [0, 1] }], [1.8, { face: 'calm', head: [0, 1] }], [3.0, {}]] },
  talk: { hold: true, keys: [[0, { face: 'calm' }]] }, 'after-talk': { keys: [[0, { face: 'smile', head: [0, 1] }], [0.25, { face: 'smile' }], [0.8, {}], [0.9, {}]] }, notice: { keys: [[0, { face: 'calm', head: [1, 0] }], [0.7, {}], [0.8, {}]] } } };
