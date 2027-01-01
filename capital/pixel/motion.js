// 步态。只累计实际走出的距离，所以顶墙时脚会停；方向切换保留左右脚的相位。
// createGait / walkTracks 是 Codex 定的接口，这一版加了三件事：转身先过一个中间朝向、松手后把脚收回来再站定、站定计时。
export const STRIDE = 64;        // 走完左右两步的水平像素，必须和 tools/rig.py 出图时的 stride 一致，否则会滑步
const TURN = 0.07;               // 转身时中间朝向停留的秒数
export function createGait(stride = STRIDE) {
  const pose = { dir: 'down', face: 1, phase: 0, walking: false, via: null, still: 9 };
  let turn = 0;
  return {
    pose,
    move(dx, dy) {
      const distance = Math.hypot(dx, dy);
      if (distance <= 0.001) return;
      const { dir, face } = pose;
      const side = Math.abs(dx) > Math.abs(dy) * (dir === 'side' ? 0.78 : 1.05);
      pose.dir = side ? 'side' : dy < 0 ? 'up' : 'down';
      // During a forward/back pivot, keep the same cheek in view despite
      // horizontal stick jitter. A new axis cancels the unfinished pivot.
      if (side || (!pose.via && Math.abs(dx) > Math.abs(dy) * .3)) pose.face = dx > 0 ? 1 : -1;
      if (dir !== pose.dir) pose.via = null;
      if (dir === 'side' && side && face !== pose.face) { pose.via = 'down'; turn = TURN; }        // 左右掉头：经过正面
      else if (dir !== 'side' && !side && dir !== pose.dir) { pose.via = 'side'; turn = TURN; }     // 前后掉头：经过侧面
      if (!pose.walking && pose.still > 0.12) pose.phase = pose.phase < 0.5 ? 0.25 : 0.75;          // 从并脚的一帧起步
      pose.walking = true; pose.still = 0;
      pose.phase = (pose.phase + distance / stride) % 1;
    },
    // 没有位移的那一帧调用：先走到最近的并脚姿势，再站定
    rest(dt) {
      if (pose.walking) {
        const goal = pose.phase < 0.5 ? 0.25 : 0.75, d = goal - pose.phase, s = dt * 2.4;
        if (Math.abs(d) <= s) { pose.phase = goal; pose.walking = false; pose.via = null; } else pose.phase += Math.sign(d) * s;
      } else pose.still += dt;
    },
    tick(dt) { if (pose.via && (turn -= dt) <= 0) pose.via = null; },
    stop() { pose.walking = false; pose.via = null; }
  };
}

export function walkTracks(meta) {
  const tracks = new Map();
  const list = (key) => {
    if (!tracks.has(key)) { const f = []; while (meta[key + f.length]) f.push(key + f.length); tracks.set(key, f); }
    return tracks.get(key);
  };
  return (actor, pose) => {
    if (!pose.walking) return null;
    let frames = list(actor + '_' + (pose.via || pose.dir));
    if (!frames.length) frames = list(actor + '_side');
    return frames[Math.floor(pose.phase * frames.length + 1e-6) % frames.length] || null;
  };
}
