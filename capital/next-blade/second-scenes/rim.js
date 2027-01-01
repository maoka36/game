// 盾沿机位。F 段芬恩用桶盖示范、H 段艾琳用真盾，都从这一个位置看：同样的取景、腰带高度、盾沿和拔剑的路线。
// 坐标是近景画布 340×230 里的像素。改一处，两段一起变。
// 道理：剑挂在左胯，柄朝上。长柄直着就顶到盾沿；短柄能先侧过来，从盾沿底下过去，再往外抽。

export const RIM = {
  frame: [340, 230],
  hip: [186, 205],            // 剑鞘口，挂在她左胯
  up: [0.332, -0.943],        // 没动时柄朝的方向：往上，正对着盾沿
  out: [-0.6, -0.8],          // 侧过来以后往外抽的方向：朝画面左上
  edge: [217, 117],           // 盾沿最低、最靠里的那一点，长柄会顶到这里
  long: 82, short: 54,        // 两种柄从护手到柄头的长度。顶到盾沿要 93，长柄提起来一点就碰
  elbow: [70, 158],           // 右手肘，前臂从这里接到手上
  hold: 24,                   // 手握在护手后面多远
  shot: { shop: [204, 330], patrol: [-26, -36] },   // 全景机位：铺里的固定点；街上相对艾琳脚下
};
// 剑尖离开鞘口后方可转腕。锻造成品的刃长为 90–180 像素。
export const travel = length => Math.ceil(length) + 7;
const unit = turn => { const u = RIM.up[0] * (1 - turn) + RIM.out[0] * turn, v = RIM.up[1] * (1 - turn) + RIM.out[1] * turn, d = Math.hypot(u, v); return [u / d, v / d]; };
// 离鞘口 d 远的点；turn 0 是柄竖着，1 是侧过来
export const along = (d, turn = 0) => { const [u, v] = unit(turn); return [RIM.hip[0] + u * d, RIM.hip[1] + v * d]; };
export const slant = turn => { const [u, v] = unit(turn); return Math.atan2(-v, -u); };      // 剑尖朝哪边
