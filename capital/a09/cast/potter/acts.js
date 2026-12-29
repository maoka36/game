// 卖陶罐的：只认罐子。看见人不换脸，把手里那只举起来给你看（不动嘴）。
export default { id: 'potter', frame: 'potter', base: { calm: { pose: { face: 'calm' }, drift: { every: 7.4, at: 3, steps: [[3, { use: 'potter_b', face: 'calm' }], [4.8, null]] } } }, acts: {
  notice: { keys: [[0, { face: 'calm', head: [1, 0] }], [0.5, { use: 'potter_b', face: 'calm' }], [1.8, {}], [1.9, {}]] }, again: { keys: [[0, { face: 'calm', head: [1, 0] }], [0.5, { use: 'potter_b', face: 'calm' }], [1.8, {}], [1.9, {}]] },
  talk: { hold: true, keys: [[0, { use: 'potter_b', face: 'calm' }], [1.6, { use: 'potter_b', face: 'calm', head: [0, 1] }]] }, 'after-talk': { keys: [[0, { face: 'calm', head: [0, 1] }], [0.4, {}], [0.5, {}]] } } };
