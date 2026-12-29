// 公会卫兵：站得直。人走近先收下巴，确认没事再放松。
export default { id: 'guard', frame: 'guard', base: { calm: { pose: {}, drift: { every: 12, at: 8, steps: [[7, { head: [1, 0] }], [8, null]] } } }, acts: {
  notice: { keys: [[0, { chest: -1 }], [0.8, { head: [0, 1] }], [1, {}], [1.1, {}]] }, again: { keys: [[0, { chest: -1 }], [0.8, { head: [0, 1] }], [1, {}], [1.1, {}]] },
  talk: { hold: true, keys: [[0, { chest: -1 }], [0.5, {}]] }, 'after-talk': { keys: [[0, { head: [0, 1] }], [0.25, {}], [0.4, {}]] } } };
