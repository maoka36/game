// 诺拉：前台，记性好。第一次先打量、低头看单子、想一下再笑；再来不用问名字，先笑开，再低头看单子。
export default { id: 'nora', frame: 'nora', base: { calm: { pose: { face: 'calm' }, drift: { every: 7, at: 1, steps: [[2.6, { face: 'low', head: [0, 1] }], [4.2, { face: 'think' }], [5.2, null]] } } }, acts: {
  'first-meet': { keys: [[0, { face: 'low', head: [0, 1] }], [0.35, { face: 'oh' }], [0.8, { face: 'glance', head: [1, 0] }], [1.5, { face: 'low', head: [0, 1] }], [2.4, { face: 'tender' }], [2.8, {}]] },
  again: { still: { face: 'smile' }, keys: [[0, { face: 'oh' }], [0.12, { face: 'grin', head: [0, -1] }], [0.3, { face: 'grin' }], [1.3, { face: 'smile', head: [0, 1] }], [1.8, { face: 'low', head: [0, 1] }], [3.0, {}]] },
  talk: { hold: true, keys: [[0, { face: 'talk' }], [1.6, { face: 'smile' }]] }, 'after-talk': { keys: [[0, { face: 'wink', head: [0, 1] }], [0.35, { face: 'wink' }], [0.8, {}], [0.9, {}]] }, notice: { keys: [[0, { face: 'glance', head: [1, 0] }], [0.7, {}], [0.8, {}]] } } };
