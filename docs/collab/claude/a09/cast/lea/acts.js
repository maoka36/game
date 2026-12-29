// 莉雅：来取剑的客人。等的时候会看柜台，拿到剑先看剑，再看人。
export default { id: 'lea', frame: 'lea', base: { calm: { pose: { face: 'calm' }, drift: { every: 8, at: 3, steps: [[4.6, { face: 'calm', head: [0, 1] }], [5.8, null]] } } }, acts: {
  receive: { still: { face: 'smile' }, keys: [[0, { face: 'calm', head: [0, 1] }], [0.9, { face: 'calm', head: [0, 1], chest: 1 }], [1.3, { face: 'smile', chest: -1 }], [1.7, { face: 'joy' }], [2.5, { face: 'smile', head: [0, 1] }], [2.75, { face: 'smile' }], [3.6, {}]] },
  'receive~low': { keys: [[0, { face: 'calm', head: [0, 1] }], [1.2, { face: 'calm' }], [1.5, { face: 'smile' }], [2.1, {}]] },
  awkward: { keys: [[0, { face: 'frown', head: [0, 1] }], [0.9, { face: 'frown' }], [1.6, { face: 'calm', head: [1, 0] }], [2.4, {}]] },
  wait: { keys: [[0, { face: 'calm', head: [-1, 0] }], [0.8, { face: 'frown' }], [1.4, { face: 'calm' }], [2, {}]] }, peek: { keys: [[0, { face: 'calm', head: [-1, 1] }], [1, {}], [1.1, {}]] },
  'lean-in': { keys: [[0, { face: 'calm', head: [-1, 0] }], [0.9, { face: 'calm', head: [-1, 1] }], [1.9, { face: 'calm', chest: -1 }], [2.3, { face: 'calm' }], [2.4, {}]] },
  notice: { keys: [[0, { face: 'calm', head: [-1, 0] }], [0.6, { face: 'smile' }], [1.3, {}]] }, glance: { keys: [[0, { face: 'calm', head: [-1, 0] }], [0.7, {}], [0.8, {}]] } } };
