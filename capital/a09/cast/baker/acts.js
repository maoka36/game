// 面包师傅：热络，但炉子要紧。招呼时笑一下就转回去看面包。
export default { id: 'baker', frame: 'baker', base: { calm: { pose: { face: 'calm' }, drift: { every: 8, at: 2, steps: [[4.4, { face: 'calm', head: [0, 1] }], [6, null]] } } }, acts: {
  notice: { keys: [[0, { face: 'smile' }], [0.9, { face: 'calm', head: [0, 1] }], [1.5, {}]] }, again: { keys: [[0, { face: 'smile' }], [0.9, { face: 'calm', head: [0, 1] }], [1.5, {}]] },
  talk: { hold: true, keys: [[0, { face: 'smile' }], [1.4, { face: 'calm' }]] }, 'after-talk': { keys: [[0, { face: 'calm', head: [0, 1] }], [0.7, {}], [0.8, {}]] } } };
