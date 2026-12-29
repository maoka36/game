// 收单文书：眼睛不离纸，先抬一下头，马上又低下去。
export default { id: 'clerk', frame: 'clerk', base: { calm: { pose: {}, drift: { every: 5, at: 0, steps: [[0.5, { head: [0, 1] }], [4.2, null]] } } }, acts: {
  notice: { keys: [[0, {}], [0.7, { head: [0, 1] }], [1.4, {}], [1.5, {}]] }, again: { keys: [[0, {}], [0.7, { head: [0, 1] }], [1.4, {}], [1.5, {}]] },
  talk: { hold: true, keys: [[0, {}], [1, { head: [0, 1] }]] }, 'after-talk': { keys: [[0, { head: [0, 1] }], [1.2, {}], [1.3, {}]] } } };
