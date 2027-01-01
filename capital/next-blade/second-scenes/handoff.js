// 三人共用世界坐标的握点。掌柜面朝右时，手臂会把局部的剑角镜像一次。
export const SMITH = [178, 402], HARK = [248, 404];
export const STEP_BACK = [169, 425], WAIT = [314, 444];
export const PALM = [-32, -64, 1.88]; // hark_take 的掌心
export const OFFER = [HARK[0] + PALM[0], HARK[1] + PALM[1]];
export const OFFER_ANGLE = Math.PI - PALM[2];
export const PRESENT = -1.74, EXAMINE = -1.84;

export function receiveAt([hx, hy]) {
  return [Math.round(HARK[0] - PALM[0] - hx), Math.round(HARK[1] + PALM[1] - hy)];
}
