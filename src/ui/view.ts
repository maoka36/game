/** 画布铺满容器，玩法区 W×H 固定在正中；ox、oy 是四周多出来的部分（玩法坐标） */
export interface View { k: number; ox: number; oy: number; stop(): void }
export function fullView(root: HTMLElement, cv: HTMLCanvasElement, c: CanvasRenderingContext2D, W: number, H: number): View {
  const v: View = { k: 1, ox: 0, oy: 0, stop: () => ro.disconnect() };
  const fit = () => {
    const w = root.clientWidth, h = root.clientHeight, d = Math.min(2.5, devicePixelRatio || 1);
    v.k = Math.min(w / W, h / H) || 1; v.ox = (w / v.k - W) / 2; v.oy = (h / v.k - H) / 2;
    cv.style.width = `${w}px`; cv.style.height = `${h}px`; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    c.setTransform(v.k * d, 0, 0, v.k * d, v.ox * v.k * d, v.oy * v.k * d);
  };
  const ro = new ResizeObserver(fit); ro.observe(root); fit();
  return v;
}
