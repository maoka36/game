// 买菜的人：拿不定主意。看看果子又看看钱包，见人靠近让半步（不动嘴）。
export default { id: 'shopper', frame: 'shopper', base: { calm: { pose: {}, drift: { every: 6.8, at: 2, steps: [[2, { head: [1, 0] }], [3.2, { head: [0, 1] }], [4.6, null]] } } }, acts: {
  notice: { keys: [[0, { head: [-1, 0] }], [0.6, { head: [-1, 0], chest: 1 }], [1.2, {}], [1.3, {}]] }, again: { keys: [[0, { head: [-1, 0] }], [0.6, { head: [-1, 0], chest: 1 }], [1.2, {}], [1.3, {}]] },
  talk: { hold: true, keys: [[0, { head: [-1, 0] }], [0.8, {}]] }, 'after-talk': { keys: [[0, { head: [1, 0] }], [0.8, {}], [0.9, {}]] } } };
