// 每次模拟移动后只累计实际走出的距离。方向切换保留左右脚的相位。
export function createGait(stride = 52) {
  const pose = { dir: 'down', face: 1, phase: 0, walking: false };
  return {
    pose,
    move(dx, dy) {
      const distance = Math.hypot(dx, dy);
      pose.walking = distance > 0.001;
      if (!pose.walking) return;
      const side = Math.abs(dx) > Math.abs(dy) * (pose.dir === 'side' ? 0.78 : 1.05);
      pose.dir = side ? 'side' : dy < 0 ? 'up' : 'down';
      if (side) pose.face = dx > 0 ? 1 : -1;
      pose.phase = (pose.phase + distance / stride) % 1;
    },
    stop() { pose.walking = false; pose.phase = 0; }
  };
}

export function walkTracks(meta) {
  const tracks = new Map();
  return (actor, pose) => {
    if (!pose.walking) return null;
    const key = actor + '_' + pose.dir;
    if (!tracks.has(key)) {
      const frames = [];
      while (meta[key + frames.length]) frames.push(key + frames.length);
      tracks.set(key, frames);
    }
    const frames = tracks.get(key);
    return frames[Math.floor(pose.phase * frames.length)] || null;
  };
}
