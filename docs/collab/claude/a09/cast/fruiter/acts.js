// 水果摊主：手快嘴快。忙时在摆果子；看见你先停手；说话时才笑。
export default { id: 'fruiter', frame: 'fruiter', base: { calm: { pose: { face: 'calm' }, drift: { every: 6, at: 1, steps: [[2.2, { use: 'fruiter_b', face: 'calm' }], [3.6, null]] } } }, acts: {
  notice: { keys: [[0, { face: 'calm' }], [0.7, { face: 'smile' }], [1.3, {}]] }, again: { keys: [[0, { face: 'calm' }], [0.7, { face: 'smile' }], [1.3, {}]] },
  talk: { hold: true, keys: [[0, { face: 'smile' }], [1.2, { use: 'fruiter_b', face: 'calm' }], [2, { face: 'calm' }]] }, 'after-talk': { keys: [[0, { use: 'fruiter_b', face: 'calm' }], [0.9, {}], [1, {}]] } } };
