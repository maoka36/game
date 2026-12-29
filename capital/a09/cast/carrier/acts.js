// 送矛的脚夫：扛着东西，累。换肩的时候身子沉一下。
export default { id: 'carrier', frame: 'carrier', base: { calm: { pose: {}, drift: { every: 8.6, at: 5, steps: [[4, { chest: 1, head: [0, 1] }], [4.5, { chest: -1 }], [4.8, null]] } } }, acts: {
  notice: { keys: [[0, { head: [1, 0] }], [0.7, {}], [0.8, {}]] }, again: { keys: [[0, { head: [1, 0] }], [0.7, {}], [0.8, {}]] },
  talk: { hold: true, keys: [[0, { head: [1, 0] }], [0.6, {}]] }, 'after-talk': { keys: [[0, { chest: 1 }], [0.5, {}], [0.6, {}]] } } };
