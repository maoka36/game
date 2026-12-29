// 粮商：等得不耐烦，时不时往桌前探头。
export default { id: 'trader', frame: 'trader', base: { calm: { pose: {}, drift: { every: 5.4, at: 1, steps: [[2.4, { head: [-1, 0] }], [3.6, { chest: 1 }], [4.4, null]] } } }, acts: {
  notice: { keys: [[0, { head: [1, 0] }], [0.8, { chest: 1 }], [1.3, {}], [1.4, {}]] }, again: { keys: [[0, { head: [1, 0] }], [0.8, { chest: 1 }], [1.3, {}], [1.4, {}]] },
  talk: { hold: true, keys: [[0, { head: [1, 0] }]] }, 'after-talk': { keys: [[0, { head: [-1, 0] }], [0.8, {}], [0.9, {}]] } } };
