// 酒客：喝到一半。听见动静只抬个头，懒得起身。
export default { id: 'patron', frame: 'patron', base: { calm: { pose: {}, drift: { every: 10, at: 4, steps: [[6, { head: [0, 1] }], [8.2, null]] } } }, acts: {
  notice: { keys: [[0, { head: [0, -1] }], [0.9, {}], [1, {}]] }, again: { keys: [[0, { head: [0, -1] }], [0.9, {}], [1, {}]] },
  talk: { hold: true, keys: [[0, { head: [0, -1] }], [0.4, {}]] }, 'after-talk': { keys: [[0, { head: [0, 1] }], [0.9, {}], [1, {}]] } } };
