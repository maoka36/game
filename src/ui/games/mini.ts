import { Kind, STEPS, Step } from '../../sim/data';
import { judge, Spec } from '../../sim/craft';
import { sfx } from '../sound';

export const GW = 390, GH = 470;
export interface MiniOpts {
  step: Step; spec: Spec; hits: number;
  aid: boolean; // Boss 连输后金色区变大
  first: boolean; // 第一次做：放慢，最低合格
  ghost: boolean; // 播放示范手势
}
interface P { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; g: number; kind: 'spark' | 'puff' | 'chip' }

export abstract class Mini {
  readonly cv = document.createElement('canvas');
  protected c: CanvasRenderingContext2D;
  protected t = 0; // 本步已进行的秒数
  protected down = false; protected px = GW / 2; protected py = GH / 2;
  protected shake = 0; protected flash = 0;
  private ps: P[] = [];
  private raf = 0; private last = 0; private ended = false; private scale = 1;
  /** 画布铺满整个区域，玩法固定在中间 390×470；ox、oy 是四周多出来的部分 */
  k = 1; ox = 0; oy = 0;
  private resolve!: (score: number) => void;
  readonly result = new Promise<number>(ok => (this.resolve = ok));
  protected msg = ''; private msgT = 0; private msgColor = '#fff';
  private ro: ResizeObserver;
  protected kind: Kind;

  constructor(host: HTMLElement, readonly o: MiniOpts) {
    this.c = this.cv.getContext('2d')!;
    this.kind = o.spec.kind;
    this.cv.className = 'mini';
    host.append(this.cv);
    this.ro = new ResizeObserver(() => this.fit(host));
    this.ro.observe(host);
    this.fit(host);
    const at = (e: PointerEvent) => { const r = this.cv.getBoundingClientRect(); this.px = (e.clientX - r.left) / this.k - this.ox; this.py = (e.clientY - r.top) / this.k - this.oy; };
    this.cv.addEventListener('pointerdown', e => { e.preventDefault(); at(e); this.down = true; try { this.cv.setPointerCapture(e.pointerId); } catch { /* 合成事件没有指针 */ } if (!this.ended) this.press(); });
    this.cv.addEventListener('pointermove', e => { const x = this.px, y = this.py; at(e); if (!this.ended) this.move(this.px - x, this.py - y); });
    const up = () => { if (!this.down) return; this.down = false; if (!this.ended) this.release(); };
    this.cv.addEventListener('pointerup', up);
    this.cv.addEventListener('pointercancel', up);
  }
  start() { this.last = performance.now(); this.raf = requestAnimationFrame(this.loop); return this.result; }
  destroy() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.cv.remove(); }
  private fit(host: HTMLElement) {
    const w = host.clientWidth, h = host.clientHeight, k = Math.min(w / GW, h / GH) || 1, dpr = Math.min(2.5, devicePixelRatio || 1);
    this.k = k; this.ox = (w / k - GW) / 2; this.oy = (h / k - GH) / 2;
    this.cv.style.width = `${w}px`; this.cv.style.height = `${h}px`;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.scale = k * dpr;
  }
  /** 标题文字的位置：屏幕高就往上放，不挡住工件 */
  protected get topY() { return 28 - Math.min(this.oy, 64); }
  private loop = (now: number) => {
    const real = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    const dt = real * (this.o.first ? 0.6 : 1);
    if (!this.ended) { this.t += dt; this.update(dt); }
    this.shake = Math.max(0, this.shake - real * 40); this.flash = Math.max(0, this.flash - real * 3); this.msgT -= real;
    for (const p of this.ps) { p.life -= real; p.vy += p.g * real; p.x += p.vx * real; p.y += p.vy * real; if (p.kind === 'puff') { p.size += 26 * real; p.vx *= 0.97; } }
    this.ps = this.ps.filter(p => p.life > 0);
    const c = this.c;
    c.setTransform(this.scale, 0, 0, this.scale, this.ox * this.scale, this.oy * this.scale);
    c.save();
    if (this.shake > 0) c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    this.draw(c);
    this.drawParticles(c);
    if (this.o.ghost && this.t < 2.6 && !this.ended && !this.down) this.hand(c, (this.t % 1.3) / 1.3);
    c.restore();
    if (this.flash > 0) { c.fillStyle = `rgba(255,240,200,${this.flash * 0.7})`; this.all(); }
    if (this.msgT > 0) this.text(this.msg, GW / 2, this.topY + 44 - (1 - Math.min(1, this.msgT * 2)) * 10, 34, this.msgColor, 'center', 7);
    this.raf = requestAnimationFrame(this.loop);
  };

  protected abstract update(dt: number): void;
  protected abstract draw(c: CanvasRenderingContext2D): void;
  /** 示范手势，k 从 0 到 1 循环 */
  protected abstract hand(c: CanvasRenderingContext2D, k: number): void;
  protected press() {}
  protected move(_dx: number, _dy: number) {}
  protected release() {}

  protected say(text: string, color = '#fff', time = 0.7) { this.msg = text; this.msgColor = color; this.msgT = time; }
  protected finish(score: number, why = '') {
    if (this.ended) return;
    this.ended = true;
    const s = Math.round(this.o.first ? Math.max(70, score) : score);
    const j = judge(s);
    this.say(`${j.name} ${s}`, j.color, 1.4);
    if (s >= 95) { sfx.shing(); this.burst(GW / 2, GH / 2, 40, '#ffd34d', 260); navigator.vibrate?.(40); } else sfx.chime(s >= 85 ? 7 : s >= 70 ? 4 : 0);
    this.why = s < 85 ? why : '';
    setTimeout(() => this.resolve(s), 1150);
  }
  why = '';
  get busy() { return this.ended; }

  // ---------- 画图工具 ----------
  protected spark(x: number, y: number, n: number, color = '#ffb347', v = 200, up = 0.6) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = v * (0.3 + Math.random() * 0.9); this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * up, life: 0.25 + Math.random() * 0.45, size: 1.2 + Math.random() * 2, color, g: 620, kind: 'spark' }); }
  }
  protected burst(x: number, y: number, n: number, color: string, v: number) { this.spark(x, y, n, color, v, 0.1); }
  protected puff(x: number, y: number, n: number, color = 'rgba(235,240,245,.35)', v = 60) {
    for (let i = 0; i < n; i++) this.add({ x: x + (Math.random() - 0.5) * 40, y, vx: (Math.random() - 0.5) * v, vy: -v * (0.6 + Math.random()), life: 0.7 + Math.random() * 0.7, size: 8 + Math.random() * 12, color, g: -20, kind: 'puff' });
  }
  protected chip(x: number, y: number, n: number, color: string, v = 160) {
    for (let i = 0; i < n; i++) this.add({ x, y, vx: (Math.random() - 0.5) * v * 2, vy: -Math.random() * v, life: 0.5 + Math.random() * 0.5, size: 3 + Math.random() * 6, color, g: 700, kind: 'chip' });
  }
  private add(p: Omit<P, 'max'>) { if (this.ps.length < 420) this.ps.push({ ...p, max: p.life }); }
  private drawParticles(c: CanvasRenderingContext2D) {
    for (const p of this.ps) {
      c.globalAlpha = Math.min(1, p.life / p.max * 1.4);
      if (p.kind === 'spark') { c.strokeStyle = p.color; c.lineWidth = p.size; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); c.stroke(); }
      else if (p.kind === 'puff') { c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size, 0, 7); c.fill(); }
      else { c.save(); c.translate(p.x, p.y); c.rotate(p.life * 9); c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); c.restore(); }
    }
    c.globalAlpha = 1;
  }
  protected text(s: string, x: number, y: number, size = 18, color = '#fff3dc', align: CanvasTextAlign = 'center', stroke = 4) {
    const c = this.c;
    c.font = `700 ${size}px "PingFang SC","HarmonyOS Sans SC","Microsoft YaHei","WenQuanYi Zen Hei",sans-serif`;
    c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (stroke) { c.strokeStyle = 'rgba(30,16,8,.85)'; c.lineWidth = stroke; c.strokeText(s, x, y); }
    c.fillStyle = color; c.fillText(s, x, y);
  }
  protected glow(x: number, y: number, r: number, color: string, a = 1) {
    const c = this.c, g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore();
  }
  protected all() { this.c.fillRect(-this.ox - 12, -this.oy - 12, GW + this.ox * 2 + 24, GH + this.oy * 2 + 24); }
  /** 铺子背景：石墙、木台和暖光 */
  protected workshop(warm = 0.5) {
    const c = this.c;
    const g = c.createLinearGradient(0, 0, 0, GH); g.addColorStop(0, '#2c2420'); g.addColorStop(1, '#3d2c22');
    c.fillStyle = g; this.all();
    c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 2;
    for (let r = -Math.ceil(this.oy / 44); r < 8; r++) {
      const y = r * 44; c.beginPath(); c.moveTo(-this.ox, y); c.lineTo(GW + this.ox, y); c.stroke();
      for (let i = -Math.ceil(this.ox / 78); i < 6 + this.ox / 78; i++) { const x = i * 78 + (r % 2 ? 39 : 0); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 44); c.stroke(); }
    }
    this.glow(GW / 2, GH * 0.62, 280, 'rgba(255,130,40,.42)', warm);
  }
  protected bench(y: number) {
    const c = this.c, L = -this.ox - 12, W = GW + this.ox * 2 + 24, B = GH + this.oy + 12;
    const g = c.createLinearGradient(0, y, 0, B); g.addColorStop(0, '#8a5a34'); g.addColorStop(0.08, '#6b4226'); g.addColorStop(1, '#42281a');
    c.fillStyle = g; c.fillRect(L, y, W, B - y);
    c.strokeStyle = 'rgba(30,15,8,.35)'; c.lineWidth = 2;
    for (let yy = y + 34; yy < B; yy += 34) { c.beginPath(); c.moveTo(L, yy); c.bezierCurveTo(120, yy + 6, 260, yy - 6, L + W, yy); c.stroke(); }
    c.fillStyle = 'rgba(255,220,160,.35)'; c.fillRect(L, y, W, 3);
  }
  protected bar(x: number, y: number, w: number, h: number, v: number, zone: [number, number] | null, color: string, label = '') {
    const c = this.c;
    c.fillStyle = '#1d120c'; this.round(x - 4, y - 4, w + 8, h + 8, 8); c.fill();
    c.fillStyle = '#4a3426'; this.round(x, y, w, h, 5); c.fill();
    if (zone) { c.fillStyle = '#ffc93c'; c.globalAlpha = 0.55 + 0.25 * Math.sin(this.t * 6); c.fillRect(x + w * zone[0], y, w * (zone[1] - zone[0]), h); c.globalAlpha = 1; }
    c.fillStyle = color;
    if (zone) { const mx = x + w * Math.min(1, v); c.beginPath(); c.moveTo(mx, y + h + 2); c.lineTo(mx - 9, y + h + 15); c.lineTo(mx + 9, y + h + 15); c.fill(); c.fillRect(mx - 2, y - 3, 4, h + 6); }
    else { this.round(x, y, Math.max(0.01, w * Math.min(1, v)), h, 5); c.fill(); }
    if (label) this.text(label, x + w / 2, y - 18, 16);
  }
  protected round(x: number, y: number, w: number, h: number, r: number) { const c = this.c; c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); }
  protected finger(x: number, y: number, pressed: boolean) {
    const c = this.c; c.save(); c.globalAlpha = 0.85; c.translate(x, y); c.scale(pressed ? 0.9 : 1, pressed ? 0.9 : 1);
    if (pressed) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.stroke(); }
    c.fillStyle = '#fff'; c.strokeStyle = '#3b2413'; c.lineWidth = 3;
    c.beginPath(); c.roundRect(-7, -4, 14, 40, 7); c.fill(); c.stroke(); c.beginPath(); c.roundRect(-12, 24, 36, 30, 10); c.fill(); c.stroke();
    c.restore();
  }
  protected mix(a: string, b: string, k: number) {
    const p = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b), t = Math.max(0, Math.min(1, k));
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
  }
  /** 温度对应的铁的颜色：暗红 → 橙 → 金黄 → 发白 */
  protected heatColor(t: number, cold = '#6e6a70') {
    if (t < 30) return this.mix(cold, '#7a2418', t / 30);
    if (t < 55) return this.mix('#7a2418', '#e2561c', (t - 30) / 25);
    if (t < 78) return this.mix('#e2561c', '#ffc53a', (t - 55) / 23);
    return this.mix('#ffc53a', '#fffbe8', (t - 78) / 18);
  }
  /** 工件轮廓。k 从 0（毛坯）到 1（成形），画在以 (0,0) 为中心、宽约 300 的范围里 */
  protected piece(k: number) {
    const c = this.c; c.beginPath();
    const n = (a: number, b: number) => a + (b - a) * k;
    if (this.kind === 'sword') {
      c.moveTo(-150, n(-26, -13)); c.quadraticCurveTo(-60, n(-34, -17), 20, n(-28, -17)); c.lineTo(n(108, 112), n(-26, -15)); c.quadraticCurveTo(n(128, 134), n(-22, -9), n(128, 158), n(0, 0));
      c.quadraticCurveTo(n(128, 134), n(22, 9), n(108, 112), n(26, 15)); c.lineTo(20, n(28, 17)); c.quadraticCurveTo(-60, n(34, 17), -150, n(26, 13));
    } else if (this.kind === 'chest') {
      c.moveTo(n(-90, -84), n(-62, -88)); c.lineTo(n(-30, -40), n(-70, -98)); c.quadraticCurveTo(0, n(-70, -66), n(30, 40), n(-70, -98)); c.lineTo(n(90, 84), n(-62, -88)); c.lineTo(n(100, 108), n(-30, -34)); c.lineTo(n(92, 74), n(-10, -18));
      c.lineTo(n(86, 68), n(64, 74)); c.quadraticCurveTo(0, n(70, 104), n(-86, -68), n(64, 74)); c.lineTo(n(-92, -74), n(-10, -18)); c.lineTo(n(-100, -108), n(-30, -34));
    } else {
      c.moveTo(-86, n(60, 78)); c.bezierCurveTo(-96, n(-60, -112), 96, n(-60, -112), 86, n(60, 78)); c.lineTo(n(50, 46), n(66, 92)); c.lineTo(n(40, 40), n(60, 18)); c.lineTo(n(-40, -40), n(60, 18)); c.lineTo(n(-50, -46), n(66, 92));
    }
    c.closePath();
  }
  protected get tip() { return STEPS[this.o.step].tip; }
}
