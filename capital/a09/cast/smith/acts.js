// 掌柜怎么演。每一段是 [第几秒, 样子]，样子写什么就是什么，没写的部分回到平常。
// 眉 brow 眼 eyes 嘴 mouth 手 arm 肩 chest(+沉 -提) 头 head[左右,上下]。想调某一段，只改这一个文件。
const LOOK = { eyes: 'down', mouth: 'calm', arm: 'look' };
export default {
  id: 'smith',
  // 平常：不笑，隔一阵看一眼别处；专注：盯着手里的活
  base: { calm: { pose: { mouth: 'calm' }, drift: { every: 11, at: 2, steps: [[6.4, { mouth: 'calm', eyes: 'right' }], [7.5, null], [9.6, { mouth: 'calm', eyes: 'left' }], [10.3, null]] } }, focus: { pose: { eyes: 'down', mouth: 'press' } } },
  acts: {
    // 打歪：先看清楚，闭一下眼，叹口气，再盯回去。不哭丧脸
    'judge-miss': { still: { ...LOOK, brow: 'knit', mouth: 'press' }, keys: [[0, { eyes: 'down', arm: 'both' }], [0.09, LOOK], [0.75, { ...LOOK, eyes: 'shut', mouth: 'press' }], [1.0, { ...LOOK, eyes: 'shut', mouth: 'breath', chest: 1, head: [0, 1] }], [1.6, { ...LOOK, brow: 'knit', mouth: 'press', chest: 1 }], [2.7, { brow: 'knit', eyes: 'down', mouth: 'press', arm: 'both' }], [2.8, { brow: 'knit', mouth: 'press' }], [3.4, { mouth: 'calm' }], [3.6, {}]] },
    // 普通合格：掂一掂，点一下头，放下，接着干。没有笑
    'judge-plain': { still: LOOK, keys: [[0, { eyes: 'down', arm: 'both' }], [0.09, LOOK], [0.9, { ...LOOK, head: [0, 1] }], [1.08, LOOK], [1.5, { mouth: 'calm', arm: 'both' }], [1.6, { mouth: 'calm' }], [1.8, {}]] },
    // 好剑：屏住气，眼睛亮一下，嘴角才慢慢上来，最后攥一下拳
    'judge-fine': { still: { ...LOOK, brow: 'soft', mouth: 'smile' }, keys: [[0, { eyes: 'down', arm: 'both' }], [0.09, LOOK], [0.8, { ...LOOK, chest: -1, head: [0, 1] }], [1.25, { ...LOOK, brow: 'up', eyes: 'wide', mouth: 'breath', chest: -1 }], [1.75, { ...LOOK, brow: 'soft', mouth: 'corner' }], [2.35, { brow: 'soft', mouth: 'smile', arm: 'into' }], [2.43, { brow: 'soft', eyes: 'joy', mouth: 'smile', arm: 'fist' }], [2.55, { brow: 'soft', eyes: 'joy', mouth: 'smile', arm: 'fist', chest: 1 }], [3.0, { mouth: 'smile', arm: 'fist' }], [3.4, { mouth: 'corner', arm: 'into' }], [3.5, { mouth: 'corner' }], [4.4, {}]] },
    // 第一次卖出去：看着人走，松一口气，才笑；顺手擦汗
    'first-sale': { still: { mouth: 'smile' }, keys: [[0, { eyes: 'right', mouth: 'press', chest: -1 }], [1.0, { eyes: 'shut', mouth: 'breath', chest: 1 }], [1.5, { eyes: 'down', mouth: 'corner', chest: 1 }], [2.0, { mouth: 'smile', arm: 'out' }], [2.09, { mouth: 'smile', eyes: 'shut', arm: 'wipe' }], [2.35, { mouth: 'smile', arm: 'wipe', head: [1, 0] }], [2.6, { mouth: 'smile', arm: 'wipe' }], [2.85, { mouth: 'smile', arm: 'wipe', head: [1, 0] }], [3.2, { mouth: 'corner', arm: 'out' }], [3.3, { mouth: 'corner' }], [4.2, {}]] },
    'hand-over': { still: { mouth: 'corner' }, keys: [[0, { eyes: 'down', mouth: 'calm' }], [0.35, { mouth: 'calm', head: [0, 1] }], [0.55, { mouth: 'corner' }], [1.7, {}]] },
    // 退单：看回来的剑，皱眉，手到下巴，想清楚了再抬头
    'take-back': { still: { brow: 'knit', eyes: 'down', mouth: 'press', arm: 'chin' }, keys: [[0, { mouth: 'press' }], [0.4, { eyes: 'down', mouth: 'press', chest: 1 }], [0.9, { brow: 'knit', eyes: 'down', mouth: 'press', arm: 'into' }], [0.99, { brow: 'knit', eyes: 'down', mouth: 'press', arm: 'chin' }], [1.9, { brow: 'knit', eyes: 'left', mouth: 'press', arm: 'chin' }], [2.5, { eyes: 'down', mouth: 'calm', arm: 'chin', head: [0, 1] }], [2.75, { mouth: 'calm', arm: 'into' }], [2.85, { mouth: 'calm' }], [3.1, {}]] },
    // 看布兰拿回剑：不抢戏，只看过去，嘴角动一下
    'watch-bran': { still: { mouth: 'corner' }, keys: [[0, { eyes: 'left' }], [0.9, { eyes: 'left', brow: 'soft', mouth: 'corner' }], [2.3, { mouth: 'corner' }], [2.8, {}]] },
    wipe: { keys: [[0, { arm: 'out' }], [0.09, { eyes: 'shut', arm: 'wipe' }], [0.3, { arm: 'wipe', head: [1, 0] }], [0.55, { arm: 'wipe' }], [0.8, { arm: 'wipe', head: [1, 0] }], [1.05, { arm: 'out', mouth: 'breath' }], [1.15, { mouth: 'breath' }], [1.5, {}]] },
    nod: { keys: [[0, { head: [0, 1] }], [0.18, {}], [0.6, {}]] },
    notice: { keys: [[0, { eyes: 'left' }], [0.35, { brow: 'up' }], [0.9, {}], [1.0, {}]] },
    seen: { keys: [[0, { brow: 'up', eyes: 'wide' }], [0.6, { eyes: 'down', mouth: 'corner' }], [1.3, { brow: 'soft', mouth: 'smile' }], [2.4, {}]] },
    glance: { keys: [[0, { eyes: 'right' }], [0.7, {}], [0.8, {}]] }
  }
};
