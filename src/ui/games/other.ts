import { mainMaterial } from '../../sim/craft';
import { shade } from '../art';
import { sfx } from '../sound';
import { Mini } from './mini';

/** 敲形（宝石）：点发光的纹路，碎片哗啦掉下来，不限时 */
export class Carve extends Mini {
  mat = mainMaterial(this.o.spec.cells);
  marks: [number, number, number][] = [[-86, -44, 0.5], [70, -50, -0.5], [-30, 52, -0.2], [104, 40, 0.7], [-112, 30, -0.6]];
  hits: number[] = [];
  at(i: number): [number, number] { return [195 + this.marks[i][0], 238 + this.marks[i][1]]; }
  protected press() {
    const i = this.hits.length;
    if (i >= this.marks.length) return;
    const [x, y] = this.at(i), d = Math.hypot(this.px - x, this.py - y);
    if (d > 70) { this.say('敲发光的地方', '#cfeaf5', 0.5); sfx.no(); return; }
    const ok = d <= 28; this.hits.push(ok ? 100 : 70);
    sfx.shatter(); this.shake = 9; this.chip(x, y, 26, shade(this.mat.color, 0.35), 230); this.burst(x, y, 20, '#ffffff', 220);
    this.say(ok ? '清脆！' : '偏了一点', ok ? '#ffc93c' : '#6fcf6a', 0.5);
    if (this.hits.length === this.marks.length) setTimeout(() => this.finish(this.hits.reduce((a, b) => a + b, 0) / 5, '对准纹路中间敲'), 400);
  }
  protected update() {}
  protected draw(c: CanvasRenderingContext2D) {
    this.workshop(0.25); this.bench(372);
    const k = this.hits.length / this.marks.length, col = this.mat.color;
    this.glow(195, 238, 210, col, 0.35 + 0.1 * Math.sin(this.t * 2));
    c.save(); c.translate(195, 238); c.rotate(-0.12);
    if (k < 1) { // 外层原石，敲一块少一块
      const rough: [number, number][] = [[-160, 0], [-120, -76], [-40, -96], [60, -92], [138, -62], [166, 6], [128, 74], [30, 92], [-70, 88], [-134, 62]];
      c.beginPath(); rough.forEach(([x, y], i) => { const s = 1 - k * 0.42; c[i ? 'lineTo' : 'moveTo'](x * (0.93 + 0.07 * (1 - k)), y * s); }); c.closePath();
      const g = c.createLinearGradient(-140, -90, 140, 90); g.addColorStop(0, shade(col, 0.4)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.45)); c.globalAlpha = 0.8; c.fillStyle = g; c.fill(); c.globalAlpha = 1; c.lineWidth = 4; c.strokeStyle = shade(col, -0.6); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-120, -50); c.lineTo(-20, 0); c.lineTo(60, -70); c.moveTo(-20, 0); c.lineTo(20, 80); c.moveTo(-20, 0); c.lineTo(130, 40); c.stroke();
    }
    this.piece(1); c.fillStyle = k < 1 ? 'rgba(255,255,255,.28)' : shade(col, 0.25); c.fill(); if (k === 1) { c.lineWidth = 4; c.strokeStyle = shade(col, -0.5); c.stroke(); } c.restore();
    if (this.hits.length < 5) {
      const [x, y] = this.at(this.hits.length), r = this.marks[this.hits.length][2], a = 0.6 + 0.4 * Math.sin(this.t * 7);
      this.glow(x, y, 52, 'rgba(255,255,255,1)', a * 0.8);
      c.save(); c.translate(x, y); c.rotate(r); c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-30, -4); c.lineTo(-8, 5); c.lineTo(8, -5); c.lineTo(30, 4); c.stroke(); c.restore();
    }
    this.text(`${this.hits.length} / 5`, 195, 430, 22);
  }
  protected hand(_c: CanvasRenderingContext2D, k: number) { const [x, y] = this.at(0); this.finger(x, y, k > 0.5); }
}

/** 点亮（宝石）：按住放大镜，把光聚到晶核上，不会过头 */
export class Light extends Mini {
  mat = mainMaterial(this.o.spec.cells); fill = 0; private tick = 0; limit = 7;
  get core(): [number, number] { return [195 + Math.sin(this.t * 0.9) * 78, 250 + Math.sin(this.t * 1.7) * 14]; }
  protected update(dt: number) {
    const [x, y] = this.core;
    if (this.down) {
      const d = Math.hypot(this.px - x, this.py - y), rate = Math.max(0, 1 - Math.max(0, d - 26) / 90);
      this.fill = Math.min(1, this.fill + (rate * dt) / 2.4);
      this.tick += dt; if (this.tick > 0.22 && rate > 0.4) { this.tick = 0; sfx.chime(Math.round(this.fill * 14)); this.burst(x, y, 5, shade(this.mat.color, 0.6), 120); }
    }
    if (this.fill >= 1) { this.flash = 0.8; this.finish(100); } else if (this.t > this.limit) this.finish(this.fill * 100, '让光跟着晶核走');
  }
  protected draw(c: CanvasRenderingContext2D) {
    const col = this.mat.color, [x, y] = this.core;
    this.workshop(0.12); c.fillStyle = 'rgba(8,8,20,.45)'; this.all();
    this.glow(195, 250, 230, col, this.fill * 0.9);
    c.save(); c.translate(195, 250); this.piece(1); c.globalAlpha = 0.35 + 0.65 * this.fill; c.fillStyle = shade(col, this.fill * 0.5 - 0.35); c.fill(); c.globalAlpha = 1; c.lineWidth = 4; c.strokeStyle = shade(col, 0.2); c.stroke(); c.restore();
    this.glow(x, y, 26 + this.fill * 60, 'rgba(255,255,255,1)', 0.9);
    if (this.down) {
      c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,240,180,.22)'; c.beginPath(); c.moveTo(this.px - 46, -this.oy); c.lineTo(this.px + 46, -this.oy); c.lineTo(this.px + 34, this.py); c.lineTo(this.px - 34, this.py); c.fill(); c.restore();
      this.glow(this.px, this.py, 60, 'rgba(255,230,150,.9)', 0.8);
      c.lineWidth = 8; c.strokeStyle = '#d9a441'; c.beginPath(); c.arc(this.px, this.py, 42, 0, 7); c.stroke(); c.lineWidth = 11; c.beginPath(); c.moveTo(this.px + 30, this.py + 30); c.lineTo(this.px + 62, this.py + 62); c.stroke();
    }
    this.bar(75, 432, 240, 16, this.fill, null, shade(col, 0.2), `点亮 ${Math.round(this.fill * 100)}%`);
    this.text(`剩 ${Math.max(0, this.limit - this.t).toFixed(0)} 秒`, 40, 34, 16, '#cfe', 'left');
  }
  protected hand(_c: CanvasRenderingContext2D) { const [x, y] = this.core; this.finger(x, y, true); }
}

/** 拼接（兽材）：把骨头拖到形状相同的空位，会自动吸附 */
type Shape = 'long' | 'round' | 'claw' | 'plate';
export class Fit extends Mini {
  slots: { x: number; y: number; s: Shape; got: number }[] = [{ x: 82, y: 190, s: 'round', got: -1 }, { x: 160, y: 190, s: 'plate', got: -1 }, { x: 240, y: 190, s: 'long', got: -1 }, { x: 320, y: 190, s: 'claw', got: -1 }];
  bones: { x: number; y: number; hx: number; hy: number; s: Shape; in: number }[] = (['claw', 'long', 'round', 'plate'] as Shape[]).map((s, i) => ({ s, x: 70 + i * 84, y: 408, hx: 70 + i * 84, hy: 408, in: -1 }));
  grab = -1;
  protected press() { this.grab = this.bones.findIndex(b => b.in < 0 && Math.hypot(b.x - this.px, b.y - this.py) < 46); if (this.grab >= 0) sfx.tap(); }
  protected update(dt: number) {
    this.bones.forEach((b, i) => {
      if (i === this.grab && this.down) { b.x = this.px; b.y = this.py - 10; return; }
      const [tx, ty] = b.in >= 0 ? [this.slots[b.in].x, this.slots[b.in].y] : [b.hx, b.hy];
      b.x += (tx - b.x) * Math.min(1, dt * 14); b.y += (ty - b.y) * Math.min(1, dt * 14);
    });
  }
  protected release() {
    const b = this.bones[this.grab]; if (!b) return;
    const i = this.slots.findIndex(s => s.got < 0 && Math.hypot(s.x - b.x, s.y - b.y) < 62);
    if (i >= 0) {
      const ok = this.slots[i].s === b.s; this.slots[i].got = ok ? 100 : 70; b.in = i;
      sfx.click(); this.shake = 6; this.chip(this.slots[i].x, this.slots[i].y, 10, '#eadfc4', 110); this.say(ok ? '严丝合缝' : '凑合能用', ok ? '#ffc93c' : '#6fcf6a', 0.5);
      if (this.slots.every(s => s.got >= 0)) setTimeout(() => this.finish(this.slots.reduce((a, s) => a + s.got, 0) / 4, '看清形状再放'), 500);
    }
    this.grab = -1;
  }
  private bone(s: Shape, ghost: boolean) {
    const c = this.c; c.beginPath();
    if (s === 'long') { c.roundRect(-9, -40, 18, 80, 8); c.roundRect(-16, -48, 32, 18, 9); c.roundRect(-16, 30, 32, 18, 9); }
    else if (s === 'round') c.arc(0, 0, 32, 0, 7);
    else if (s === 'claw') { c.moveTo(-24, 36); c.quadraticCurveTo(-26, -34, 28, -44); c.quadraticCurveTo(4, -8, 20, 36); c.closePath(); }
    else { c.moveTo(-32, -34); c.lineTo(32, -26); c.lineTo(26, 36); c.lineTo(-26, 32); c.closePath(); }
    if (ghost) { c.fillStyle = 'rgba(0,0,0,.42)'; c.fill(); c.setLineDash([7, 6]); c.lineWidth = 3; c.strokeStyle = '#ffd98a'; c.stroke(); c.setLineDash([]); }
    else { c.fillStyle = '#eadfc4'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#5a4630'; c.stroke(); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-6, -14, 5, 22); }
  }
  protected draw(c: CanvasRenderingContext2D) {
    this.workshop(0.4); this.bench(338);
    c.fillStyle = 'rgba(120,80,45,.5)'; this.round(24, 118, 342, 146, 18); c.fill(); c.lineWidth = 3; c.strokeStyle = '#d9a441'; c.stroke();
    this.slots.forEach(s => { if (s.got < 0) { c.save(); c.translate(s.x, s.y); this.bone(s.s, true); c.restore(); } });
    this.bones.forEach((b, i) => { c.save(); c.translate(b.x, b.y); if (i === this.grab) c.scale(1.12, 1.12); this.bone(b.s, false); c.restore(); });
    this.text(`${this.slots.filter(s => s.got >= 0).length} / 4`, 195, 300, 20);
  }
  protected hand(_c: CanvasRenderingContext2D, k: number) { this.finger(70 + 250 * k, 408 - 218 * k, true); }
}

/** 绑紧（兽材）：手指转圈缠绳子 */
export class Bind extends Mini {
  wrap = 0; private ang = NaN; private tick = 0; limit = 9;
  protected press() { this.ang = NaN; }
  protected move() {
    if (!this.down) return;
    const a = Math.atan2(this.py - 240, this.px - 195);
    if (!Number.isNaN(this.ang)) {
      let d = a - this.ang; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      this.wrap = Math.min(1, this.wrap + Math.abs(d) / (Math.PI * 2 * 5));
      if (this.wrap - this.tick > 0.04) { this.tick = this.wrap; sfx.squeak(this.wrap); this.puff(this.px, this.py, 1, 'rgba(230,205,160,.3)', 20); }
      if (this.wrap >= 1) { sfx.lock(); this.shake = 10; this.finish(100); }
    }
    this.ang = a;
  }
  protected update() { if (this.t > this.limit) this.finish(this.wrap * 100, '转大圈缠得更快'); }
  protected draw(c: CanvasRenderingContext2D) {
    this.workshop(0.4); this.bench(372);
    c.save(); c.translate(195, 240); this.piece(1); c.fillStyle = '#eadfc4'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#5a4630'; c.stroke(); c.save(); c.clip();
    const n = Math.floor(this.wrap * 26); c.lineWidth = 9; for (let i = 0; i < n; i++) { const x = -146 + i * 11.4; c.strokeStyle = i % 2 ? '#a8713e' : '#8c5a2e'; c.beginPath(); c.moveTo(x, -130); c.lineTo(x + 14, 130); c.stroke(); } c.restore(); c.restore();
    c.lineWidth = 12; c.strokeStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(195, 240, 150, 0, 7); c.stroke(); c.strokeStyle = this.wrap > 0.95 ? '#ffc93c' : '#6fcf6a'; c.beginPath(); c.arc(195, 240, 150, -Math.PI / 2, -Math.PI / 2 + this.wrap * Math.PI * 2); c.stroke();
    if (this.down) { c.fillStyle = '#a8713e'; c.beginPath(); c.arc(this.px, this.py, 15, 0, 7); c.fill(); }
    this.text(`绑紧 ${Math.round(this.wrap * 100)}%`, 195, 430, 22);
    this.text(`剩 ${Math.max(0, this.limit - this.t).toFixed(0)} 秒`, 40, 34, 16, '#e9d3ae', 'left');
  }
  protected hand(_c: CanvasRenderingContext2D, k: number) { this.finger(195 + Math.cos(k * 6.28) * 150, 240 + Math.sin(k * 6.28) * 150, true); }
}
