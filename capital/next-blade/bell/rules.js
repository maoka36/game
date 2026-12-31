// These are workshop samples, not inventory. Castings remelt until the three
// listeners can all use the same bell and the connection can be maintained.
export const supplies = [
  ['brace', '布兰的撑架', '稳住铃身，校准更容易'],
  ['shaft', '矿营耐热轴', '替换弯轴，不用调铃'],
  ['water', '薇拉的冷水', '压住杂音，长响更快'],
];
export const materials = ['陨铁', '星银', '赤晶'];
export const joints = ['整块浇铸', '轻铁衬套', '分段连接'];

export function testCasting([iron, silver, crystal], joint) {
  const notes = [
    ['贝克 · 井下', iron < 2 ? '一震就弯了。陨铁至少放两份。'
      : joint === joints[0] ? '整块浇的又裂了。接缝得留点余地。'
        : '绞盘转着，接缝也没松。'],
    ['米拉 · 村口', silver < 2 ? '麦子一磨就听不见了。多放星银，凑够两份。'
      : '隔着两条街，我听见了！'],
    ['凯恩 · 前哨', crystal < 1 ? '响一下就散了。放一份赤晶试试。'
      : crystal > 2 ? '回音糊在一起。赤晶别超过两份。'
        : '最后一响过了山口。'],
  ];
  const passes = [
    iron >= 2 && [joints[1], joints[2]].includes(joint),
    silver >= 2, crystal >= 1 && crystal <= 2,
  ];
  const valid = [iron, silver, crystal].every(n => Number.isInteger(n) && n >= 0) &&
    iron + silver + crystal === 6;
  return {
    ok: valid && passes.every(Boolean),
    letters: notes.map(([who, text], i) => ({ who, text, pass: passes[i] })),
  };
}

// Duty uses hold lengths, never the spacing between cues. Time spent
// reading the notebook or finding the button cannot fail the signal.
export function sendBeat(index, heldMs, water) {
  const long = heldMs >= (water ? 420 : 600);
  if (long !== (index === 2)) return { long, next: 0, correct: false };
  return { long, next: index + 1, correct: true };
}

export function pumpStroke({ handle, strokes }, target) {
  // A stroke must cross the full travel. Wiggles in the middle don't pump.
  const next = Math.max(0, Math.min(1, target));
  const complete = strokes % 2 === 0 ? handle < 0.9 && next >= 0.9 : handle > 0.1 && next <= 0.1;
  return { handle: next, strokes: strokes + Number(complete) };
}
