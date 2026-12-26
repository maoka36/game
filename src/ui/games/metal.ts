import { CRACK_AT, HEAT_GOAL, HEAT_LIMIT, HIT, HITS, judgeHit, mainMaterial, scoreAssemble, scoreHammer, scoreHeat, scoreQuench } from '../../sim/craft';
import { shade } from '../art';
import { sfx } from '../sound';
import { Mini, MiniOpts } from './mini';

const widen = (z: [number, number], aid: boolean): [number, number] => (aid ? [z[0] - (z[1] - z[0]) * 0.1, z[1] + (z[1] - z[0]) * 0.1] : z);

/** 烧火：按住升温，松手降温，稳在金色区 */
export class Heat extends Mini {
  temp = 8; gold = 0; white = 0; private bellow = 0; private tick = 0;
  mat = mainMaterial(this.o.spec.cells);
  zone = widen(this.mat.heat!, this.o.aid);
  protected press() { sfx.bellow(); }
  protected update(dt: number) {
    const rate = this.mat.heatRate!;
    this.temp = Math.max(0, Math.min(100, this.temp + (this.down ? rate : -rate * 0.62) * dt));
    this.bellow += ((this.down ? 1 : 0) - this.bellow) * Math.min(1, dt * 7);
    const inZone = this.temp >= this.zone[0] && this.temp <= this.zone[1];
    if (inZone) this.gold += dt;
    if (this.temp > this.zone[1] + 4) { this.white += dt; if (Math.random() < 0.3) this.puff(195, 210, 1, 'rgba(40,36,36,.5)'); }
    this.tick += dt;
    if (this.tick > 0.16) { this.tick = 0; if (inZone) sfx.gold(); else if (this.down) sfx.bellow(); }
    if (Math.random() < 0.2 + this.bellow * 0.7) this.spark(120 + Math.random() * 150, 300, 1, '#ff9a3c', 120, 1.6);
    if (this.gold >= HEAT_GOAL || this.t >= HEAT_LIMIT) this.finish(scoreHeat(this.gold, this.white), this.white > 0.4 ? '烧白了，早点松手' : '金色区待得不够久');
  }
  protected draw(c: CanvasRenderingContext2D) {
    this.workshop(0.7);
    // 炉膛
    c.fillStyle = '#4b4440'; c.beginPath(); c.moveTo(40, 350); c.lineTo(40, 180); c.bezierCurveTo(40, 60, 330, 60, 330, 180); c.lineTo(330, 350); c.fill();
    c.strokeStyle = '#2a2422'; c.lineWidth = 5; c.stroke();
    c.fillStyle = '#170d0a'; c.beginPath(); c.moveTo(72, 340); c.lineTo(72, 200); c.bezierCurveTo(72, 105, 298, 105, 298, 200); c.lineTo(298, 340); c.fill();
    const f = 0.35 + this.temp / 130 + this.bellow * 0.2;
    this.glow(185, 290, 170, 'rgba(255,120,30,.9)', f);
    for (let i = 0; i < 9; i++) {
      const x = 92 + i * 23, h = (40 + 58 * f) * (0.7 + 0.3 * Math.sin(this.t * 9 + i * 1.9));
      c.fillStyle = i % 2 ? 'rgba(255,150,50,.75)' : 'rgba(255,96,30,.75)';
      c.beginPath(); c.moveTo(x - 17, 332); c.quadraticCurveTo(x - 10, 332 - h * 0.6, x, 332 - h); c.quadraticCurveTo(x + 12, 332 - h * 0.5, x + 17, 332); c.fill();
    }
    c.save(); c.translate(185, 262); c.scale(0.62, 0.62); this.piece(0); c.fillStyle = this.heatColor(this.temp); c.fill(); c.lineWidth = 5; c.strokeStyle = 'rgba(60,20,8,.7)'; c.stroke(); c.restore();
    this.glow(185, 262, 120, this.temp > 78 ? 'rgba(255,240,200,.8)' : 'rgba(255,120,30,.7)', this.temp / 110);
    for (let i = 0; i < 12; i++) { c.fillStyle = i % 3 ? '#2b1712' : '#b33a16'; c.beginPath(); c.arc(84 + i * 18.5, 338 + (i % 2) * 5, 13, 0, 7); c.fill(); }
    // 风箱
    c.save(); c.translate(300, 384); const sq = 1 - this.bellow * 0.45;
    c.fillStyle = '#6b4226'; c.strokeStyle = '#2b1a10'; c.lineWidth = 4; c.beginPath(); c.moveTo(-46, 0); c.lineTo(34, -34 * sq); c.lineTo(34, 34 * sq); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#9a6538'; c.fillRect(34, -38 * sq, 10, 76 * sq); c.restore();
    // 温度条
    const z: [number, number] = [this.zone[0] / 100, this.zone[1] / 100];
    this.bar(34, 432, 250, 16, this.temp / 100, z, '#fff', '');
    this.text(`${Math.round(this.temp)}°`, 316, 440, 20, this.heatColor(this.temp, '#cbb'), 'left');
    // 累计进度环
    c.lineWidth = 9; c.strokeStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.arc(350, 66, 26, 0, 7); c.stroke();
    c.strokeStyle = '#ffc93c'; c.beginPath(); c.arc(350, 66, 26, -Math.PI / 2, -Math.PI / 2 + Math.min(1, this.gold / HEAT_GOAL) * Math.PI * 2); c.stroke();
    this.text(this.gold.toFixed(1), 350, 67, 17);
    this.text(`剩 ${Math.max(0, HEAT_LIMIT - this.t).toFixed(0)} 秒`, 40, 34, 16, '#e9d3ae', 'left');
  }
  protected hand(_c: CanvasRenderingContext2D, k: number) { this.finger(195, 380, k < 0.65); }
}

/** 锻打：光圈和亮点重合时敲 */
export class Hammer extends Mini {
  mat = mainMaterial(this.o.spec.cells);
  hits: number[] = []; combo = 0; private swing = 0; private pressAt = -1; private bend = 0;
  total = this.o.hits;
  beat = this.mat.beat!; charge = !!this.mat.charge;
  spots = Array.from({ length: this.total }, (_, i) => this.spot(i));
  /** 第 i 锤的准确时刻 */
  when(i: number) { return 1.1 + (i + 1) * this.beat; }
  private spot(i: number): [number, number] {
    if (this.kind === 'sword') return [-118 + ((i * 97) % 232), i % 2 ? 7 : -7];
    if (this.kind === 'chest') return [[-52, 46, 0, -40, 42, 0, -58, 58, -20, 22][i % 10], [-44, -40, 0, 34, 38, 58, 4, 0, -20, 20][i % 10]];
    return [Math.sin(i * 1.9) * 56, -36 + (i % 3) * 14];
  }
  get next() { return this.hits.length; }
  private pos(i: number): [number, number] {
    const [x, y] = this.spots[i], k = this.kind === 'sword' ? 1 : 0.95;
    return [195 + x * k, 262 + y * k];
  }
  private strike(off: number) {
    const s = judgeHit(off * (this.o.first ? 0.6 : 1));
    this.hits.push(s); this.swing = 1;
    const [x, y] = this.pos(this.hits.length - 1);
    if (s === 100) { this.combo++; this.shake = 7 + this.combo; this.spark(x, y, 26 + this.combo * 5, '#ffd34d', 260 + this.combo * 14); this.say(this.combo > 1 ? `完美 ×${this.combo}` : '完美', '#ffc93c', 0.45); }
    else if (s === 70) { this.combo = 0; this.shake = 4; this.spark(x, y, 12, '#ff9a3c', 190); this.say('不错', '#6fcf6a', 0.4); }
    else { this.combo = 0; this.spark(x, y, 3, '#a55', 90); this.say(off < 0 ? '早了' : '晚了', '#c9bda9', 0.4); }
    sfx.hammer(this.combo, s >= 70); this.bend = 1;
    if (this.hits.length >= this.total) setTimeout(() => this.finish(scoreHammer(this.hits), '看准光圈，重合再敲'), 350);
  }
  protected press() {
    if (this.next >= this.total) return;
    this.pressAt = this.t;
    if (this.charge) { sfx.charge(0); return; }
    const off = this.t - this.when(this.next);
    if (off < -this.beat * 0.55) return; // 光圈还很大，当作误触
    this.strike(off);
  }
  protected release() {
    if (!this.charge || this.next >= this.total || this.pressAt < 0) return;
    const held = this.t - this.pressAt, off = this.t - this.when(this.next);
    this.pressAt = -1;
    if (off < -this.beat * 0.55) return;
    this.strike(held < 0.25 ? 9 : off);
  }
  protected update(dt: number) {
    this.swing = Math.max(0, this.swing - dt * 5); this.bend = Math.max(0, this.bend - dt * 6);
    if (this.next < this.total && this.t > this.when(this.next) + HIT.good + 0.03) { this.combo = 0; this.hits.push(30); this.say('没敲到', '#c9bda9', 0.4); if (this.hits.length >= this.total) this.finish(scoreHammer(this.hits), '看准光圈，重合再敲'); }
  }
  protected draw(c: CanvasRenderingContext2D) {
    this.workshop(0.6);
    // 铁砧
    c.fillStyle = '#4a4e57'; c.strokeStyle = '#1e2024'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(20, 292); c.lineTo(338, 292); c.quadraticCurveTo(384, 296, 372, 312); c.lineTo(292, 322); c.lineTo(262, 372); c.lineTo(300, 404); c.lineTo(90, 404); c.lineTo(128, 372); c.lineTo(100, 326); c.lineTo(20, 318); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(24, 294, 310, 5);
    this.bench(404);
    const k = this.hits.length ? Math.min(1, this.hits.reduce((a, b) => a + b, 0) / (HITS * 100)) : 0;
    const heat = 74 - k * 34 + Math.sin(this.t * 3) * 2;
    c.save(); c.translate(195, 262); if (this.kind === 'helmet') c.scale(Math.cos(Math.sin(this.t * 1.4) * 0.5), 1); c.scale(1 + this.bend * 0.02, 1 - this.bend * 0.05);
    if (this.kind !== 'sword') c.scale(0.95, 0.95);
    this.piece(k); c.fillStyle = this.heatColor(heat); c.fill(); c.lineWidth = 4; c.strokeStyle = 'rgba(70,24,10,.75)'; c.stroke();
    c.save(); c.clip(); c.fillStyle = 'rgba(255,250,220,.35)'; c.fillRect(-160, this.kind === 'sword' ? -10 : -84, 320, this.kind === 'sword' ? 5 : 16); c.restore(); c.restore();
    this.glow(195, 262, 190, 'rgba(255,120,30,.6)', 0.55);
    // 亮点和收缩的光圈
    if (this.next < this.total) {
      const [x, y] = this.pos(this.next), left = this.when(this.next) - this.t, r = 24 + Math.max(0, left / this.beat) * 78;
      if (left < this.beat * 1.05) {
        const near = Math.abs(left) < HIT.perfect;
        if (this.kind === 'chest') { c.fillStyle = 'rgba(255,190,90,.9)'; c.beginPath(); c.ellipse(x, y, 24, 18, 0, 0, 7); c.fill(); }
        c.fillStyle = near ? '#fff' : '#ffe9a0'; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill();
        c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(x, y, 24, 0, 7); c.stroke();
        c.lineWidth = near ? 8 : 5; c.strokeStyle = near ? '#ffc93c' : '#7fd8ff'; c.beginPath(); c.arc(x, y, Math.max(6, r), 0, 7); c.stroke();
      }
    }
    // 锤子
    const [hx, hy] = this.pos(Math.max(0, Math.min(this.total - 1, this.swing > 0 ? this.next - 1 : this.next)));
    const lift = this.swing > 0.55 ? 0 : 1 - this.swing;
    c.save(); c.translate(hx + 34 + lift * 26, hy - 26 - lift * 66); c.rotate(-0.25 + lift * 0.75);
    c.fillStyle = '#8a5a34'; c.strokeStyle = '#2b1a10'; c.lineWidth = 4; this.round(-6, -6, 118, 13, 6); c.fill(); c.stroke();
    c.fillStyle = this.charge && this.down ? '#d8b4ff' : '#9aa3b2'; this.round(-34, -26, 44, 52, 8); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-28, -20, 8, 40); c.restore();
    for (let i = 0; i < this.total; i++) { const s = this.hits[i]; c.fillStyle = s === undefined ? 'rgba(0,0,0,.45)' : s === 100 ? '#ffc93c' : s === 70 ? '#6fcf6a' : '#8d8478'; c.beginPath(); c.arc(195 + (i - (this.total - 1) / 2) * 24, 438, 8, 0, 7); c.fill(); }
    if (this.charge) this.text('按住蓄力，重合时松手', 195, this.topY, 18, '#e6d2ff');
    if (this.total > HITS) this.text(`烧得透，多送 ${this.total - HITS} 锤`, 195, 462, 15, '#ffd98a');
  }
  protected hand(_c: CanvasRenderingContext2D, k: number) { this.finger(230, 300, k > 0.55); }
}

/** 淬火：按住越久越坚韧，太贪会开裂 */
export class Quench extends Mini {
  mat = mainMaterial(this.o.spec.cells);
  held = 0; begun = false; private dip = 0; private tick = 0; cracked = false;
  target = this.mat.quench!;
  protected press() { this.begun = true; sfx.hiss(); }
  protected release() { if (this.begun) this.end(); }
  private end() { this.finish(scoreQuench(this.held, this.target), this.cracked ? '太贪了，开裂了' : '泡得不够久，再忍一忍'); if (!this.cracked && this.held > this.target * 0.95) this.puff(195, 280, 24); }
  protected update(dt: number) {
    this.dip += ((this.down ? 1 : 0) - this.dip) * Math.min(1, dt * 9);
    if (!this.down) return;
    this.held += dt; this.tick += dt;
    const k = this.held / this.target;
    if (Math.random() < 0.8) this.puff(195, 262, 1);
    if (this.tick > (k > 0.8 ? 0.16 : 0.24)) { this.tick = 0; sfx.hiss(); if (k > 0.8) { sfx.crackle(); this.shake = 3 + (k - 0.8) * 26; } }
    if (k > CRACK_AT) { this.cracked = true; sfx.crack(); this.shake = 20; this.chip(195, 300, 24, '#8d98a8'); this.end(); }
  }
  protected draw(c: CanvasRenderingContext2D) {
    this.workshop(0.35);
    const k = Math.min(1.1, this.held / this.target), y = 176 + this.dip * 134;
    c.fillStyle = '#5a3a24'; c.strokeStyle = '#2b1a10'; c.lineWidth = 5; this.round(46, 256, 298, 154, 14); c.fill(); c.stroke();
    c.fillStyle = '#173a4c'; this.round(60, 268, 270, 130, 8); c.fill();
    c.save(); c.translate(195, y); const s = this.kind === 'sword' ? 0.8 : 0.72; c.scale(s, s);
    this.piece(1); c.fillStyle = this.heatColor(72 * (1 - Math.min(1, k)), this.mat.color); c.fill(); c.lineWidth = 4; c.strokeStyle = 'rgba(30,20,20,.8)'; c.stroke();
    if (k > 0.8) { c.save(); c.clip(); c.strokeStyle = k > CRACK_AT ? '#fff' : `rgba(255,240,200,${(k - 0.8) * 3.4})`; c.lineWidth = 3; c.beginPath(); c.moveTo(-70, -60); c.lineTo(-40, -6); c.lineTo(-58, 50); c.moveTo(40, -60); c.lineTo(62, 4); c.lineTo(34, 60); c.stroke(); c.restore(); }
    c.restore();
    // 水面盖在剑上
    c.save(); c.globalAlpha = 0.62; c.fillStyle = '#2f7f9e'; c.beginPath(); c.moveTo(60, 284); for (let x = 60; x <= 330; x += 15) c.lineTo(x, 284 + Math.sin(x * 0.06 + this.t * (4 + this.dip * 8)) * (3 + this.dip * 4)); c.lineTo(330, 398); c.lineTo(60, 398); c.fill(); c.restore();
    c.fillStyle = '#d9a441'; c.fillRect(46, 324, 298, 9);
    const z: [number, number] = [0.95 / 1.15, CRACK_AT / 1.15];
    this.bar(50, 432, 290, 16, k / 1.15, z, '#fff');
    this.text(`坚韧 ${Math.round(Math.min(100, k * 100))}`, 195, 112, 30 + Math.min(1, k) * 12, k > 0.95 ? '#ffc93c' : '#cfeaf5');
    if (!this.begun) this.text('按住，把它泡进水里', 195, 152, 17, '#e9d3ae');
  }
  protected hand(_c: CanvasRenderingContext2D, k: number) { this.finger(195, 340, k < 0.75); }
}

/** 开刃：拿磨刀石来回磨，看着刃口从厚变薄、从暗变亮 */
export class Grind extends Mini {
  static N = 44;
  mat = mainMaterial(this.o.spec.cells); gem = this.mat.route === 'gem';
  need = Array.from({ length: Grind.N }, (_, i) => 1 + [9, 22, 35].reduce((a, b) => a + 1.1 * Math.exp(-((i - b) ** 2) / 5), 0));
  left = [...this.need]; private tick = 0; sweep = -1; private near = 0; limit = 10;
  get coverage() { return this.left.reduce((a, l, i) => a + 1 - Math.max(0, l) / this.need[i], 0) / Grind.N; }
  private ex(i: number) { return 34 + (i / (Grind.N - 1)) * 322; }
  protected move(dx: number, dy: number) {
    if (!this.down || this.sweep >= 0 || this.py < 150 || this.py > 400) return;
    const dist = Math.min(60, Math.hypot(dx, dy));
    let worked = false;
    // 指针移动很快时，沿途都要磨到
    const steps = Math.max(1, Math.ceil(Math.abs(dx) / 12));
    for (let st = 0; st < steps; st++) {
      const x = this.px - (dx * st) / steps;
      for (let i = 0; i < Grind.N; i++) {
        const d = Math.abs(this.ex(i) - x);
        if (d > 34 || this.left[i] <= 0) continue;
        this.left[i] = Math.max(0, this.left[i] - (dist / steps) * 0.0021 * (1 - d / 60)); worked = true;
      }
    }
    const i = Math.round(((this.px - 34) / 322) * (Grind.N - 1)); this.near = Math.max(0, Math.min(Grind.N - 1, i));
    this.tick += dist;
    if (this.tick > 26) { this.tick = 0; sfx.scrape(); if (worked) { this.spark(this.px, 292, this.gem ? 4 : 9, this.gem ? shade(this.mat.color, 0.5) : '#ffcf5a', 210); if (Math.random() < 0.5) this.chip(this.px, 294, 1, this.gem ? this.mat.color : '#4a4442', 70); } }
  }
  protected update(dt: number) {
    if (this.sweep >= 0) { this.sweep += dt * 1.5; if (this.sweep > 1.15) this.finish(this.coverage * 100); return; }
    if (this.coverage > 0.992) { this.sweep = 0; sfx.shing(); this.left.fill(0); return; }
    if (this.t > this.limit) this.finish(this.coverage * 100, '鼓包的地方要多磨几下');
  }
  protected draw(c: CanvasRenderingContext2D) {
    this.workshop(0.35); this.bench(372);
    const base = this.mat.color, N = Grind.N;
    // 刀身特写：上半是剑脊，下缘是刃口
    c.save(); c.globalAlpha = this.gem ? 0.55 + 0.4 * this.coverage : 1;
    const g = c.createLinearGradient(0, 150, 0, 300); g.addColorStop(0, shade(base, -0.35)); g.addColorStop(0.5, base); g.addColorStop(1, shade(base, -0.15));
    c.fillStyle = g; c.fillRect(-this.ox - 12, 150, 414 + this.ox * 2, 112);
    c.restore();
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-this.ox - 12, 176, 414 + this.ox * 2, 8);
    c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(-this.ox - 12, 184, 414 + this.ox * 2, 3);
    // 刃口逐段画：没磨的又厚又暗，磨好的又薄又亮
    const w = 330 / (N - 1);
    for (let i = 0; i < N; i++) {
      const l = Math.max(0, this.left[i]), k = 1 - l / this.need[i], thick = 16 + l * 15, x = i ? this.ex(i) - w / 2 : -this.ox - 12, ww = i && i < N - 1 ? w + 1.2 : 54 + this.ox;
      c.fillStyle = this.mix('#4b4340', this.gem ? '#ffffff' : '#eef4fa', k * k);
      c.fillRect(x - 0.6, 258, ww, 18 + thick);
      if (l > 0.05) { c.fillStyle = `rgba(30,22,18,${0.5 * (l / this.need[i])})`; c.fillRect(x + ((i * 7) % 5), 262 + ((i * 13) % 14), 3, 5); }
      else { c.fillStyle = '#fff'; c.fillRect(x - 0.6, 288, ww, 4); }
    }
    // 反光跟着手指走
    const rx = this.down ? this.px : 195 + Math.sin(this.t) * 120, cov = this.coverage;
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.15 + cov * 0.6; const h = c.createLinearGradient(rx - 70, 0, rx + 70, 0); h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(0.5, 'rgba(255,255,255,.9)'); h.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = h; c.beginPath(); c.moveTo(rx - 40, 150); c.lineTo(rx + 40, 150); c.lineTo(rx + 70, 292); c.lineTo(rx - 10, 292); c.fill(); c.restore();
    if (this.sweep >= 0) { const sx = -40 + this.sweep * 460; this.glow(sx, 270, 90, 'rgba(255,255,255,1)', 1); this.glow(sx, 270, 34, 'rgba(255,240,180,1)', 1); }
    // 磨刀石
    if (this.sweep < 0) {
      const sx = this.down ? this.px : 195, sy = 300 + (this.down ? 0 : 26);
      c.save(); c.translate(sx, sy); c.rotate(-0.1); c.fillStyle = '#8c8f93'; c.strokeStyle = '#2b2a2a'; c.lineWidth = 4; this.round(-42, -6, 84, 36, 7); c.fill(); c.stroke(); c.fillStyle = '#b5b9bd'; this.round(-38, -3, 76, 10, 4); c.fill();
      c.fillStyle = '#5f6266'; for (let i = 0; i < 8; i++) c.fillRect(-32 + i * 9, 14 + (i % 3) * 4, 3, 3); c.restore();
    }
    // 剖面图：现在这一处有多厚
    const nk = Math.max(0, this.left[this.near]) / 2.1;
    c.fillStyle = 'rgba(24,14,8,.75)'; this.round(16, 40, 92, 92, 12); c.fill();
    c.fillStyle = this.mix('#eef4fa', '#7a706a', nk); c.beginPath(); c.moveTo(38, 54); c.lineTo(86, 54); c.lineTo(62 + 3 + nk * 20, 116); c.lineTo(62 - 3 - nk * 20, 116); c.fill();
    this.text('刃口剖面', 62, 142, 14, '#e9d3ae');
    this.bar(134, 86, 226, 14, cov, null, cov > 0.95 ? '#ffc93c' : '#9fd6ff', `锋利 ${Math.round(cov * 100)}%`);
    this.text(`剩 ${Math.max(0, this.limit - this.t).toFixed(0)} 秒`, 247, 124, 15, '#e9d3ae');
  }
  protected hand(_c: CanvasRenderingContext2D, k: number) { this.finger(195 + Math.sin(k * Math.PI * 2) * 120, 306, true); }
}

/** 组装：自动吸附、转圈拧紧、最后一锤 */
export class Assemble extends Mini {
  stage: 'guard' | 'handle' | 'twist' | 'slam' | 'done' = 'guard';
  twist = 0; slam = 0; private ang = NaN; private turned = 0; private sq = 0; private fly = 0; private part = { x: 195, y: 402 };
  private hold = false; private lastTick = 0;
  mat = mainMaterial(this.o.spec.cells);
  static TURNS = 3;
  private names = this.kind === 'sword' ? ['护手', '手柄', '拧紧手柄'] : this.kind === 'chest' ? ['护肩', '皮带', '收紧皮带'] : ['帽缨', '内衬', '收紧系带'];
  private skip = { x: 300, y: 436, w: 76, h: 26 };
  constructor(host: HTMLElement, o: MiniOpts) { super(host, o); }
  protected press() {
    if (this.stage === 'twist') {
      const s = this.skip;
      if (Math.abs(this.px - s.x) < s.w / 2 + 6 && Math.abs(this.py - s.y) < s.h / 2 + 8) { this.toSlam(); return; }
      this.ang = NaN;
    }
    if (this.stage === 'slam') this.hold = true;
  }
  protected move() {
    if (this.stage !== 'twist' || !this.down) return;
    const a = Math.atan2(this.py - 300, this.px - 195);
    if (!Number.isNaN(this.ang)) {
      let d = a - this.ang; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      this.turned += Math.abs(d); this.twist = Math.min(1, this.turned / (Assemble.TURNS * Math.PI * 2));
      if (this.twist - this.lastTick > 0.045) { this.lastTick = this.twist; sfx.squeak(this.twist); this.spark(195, 300, 3, '#ffd98a', 90); }
      if (this.twist >= 1) { sfx.lock(); this.shake = 8; this.burst(195, 300, 30, '#ffd34d', 200); this.say('锁死！', '#ffc93c'); this.toSlam(); }
    }
    this.ang = a;
  }
  private toSlam() { this.stage = 'slam'; this.hold = false; }
  protected release() {
    if (this.stage === 'guard' || this.stage === 'handle') { this.snap(); return; }
    if (this.stage === 'slam' && this.hold) {
      if (this.slam < 0.12) { this.slam = 0; this.hold = false; return; } // 误触不算
      this.stage = 'done'; this.flash = 1; this.shake = 34; sfx.slam(); this.sq = 1;
      this.spark(195, 300, 90, '#ffd34d', 420); this.puff(195, 330, 10, 'rgba(255,220,170,.35)', 120); navigator.vibrate?.(80);
      const s = scoreAssemble(this.twist, this.slam);
      setTimeout(() => this.finish(s, this.twist < 0.9 ? '还能再拧紧一点' : '最后一锤蓄满更结实'), 260);
    }
  }
  /** 往上拖一点就会自动吸过去，不考准头 */
  private snap() {
    if (this.py > 380 && Math.hypot(this.px - 195, this.py - 402) > 60) return;
    this.fly = 0.001;
  }
  protected update(dt: number) {
    if (this.stage === 'guard' || this.stage === 'handle') {
      if (this.fly) {
        this.fly += dt * 5; const ty = this.stage === 'guard' ? 250 : 312;
        this.part.x += (195 - this.part.x) * Math.min(1, dt * 18); this.part.y += (ty - this.part.y) * Math.min(1, dt * 18);
        if (this.fly > 1.2) { sfx.click(); this.shake = 6; this.spark(195, ty, 14, '#ffe9a0', 150); this.fly = 0; this.part = { x: 195, y: 402 }; this.stage = this.stage === 'guard' ? 'handle' : 'twist'; this.say('咔哒', '#fff', 0.4); }
      } else if (this.down) {
        this.part = { x: this.px, y: this.py };
        if (Math.hypot(this.px - 195, this.py - (this.stage === 'guard' ? 250 : 312)) < 80) this.fly = 0.001; // 磁吸
      }
    }
    if (this.stage === 'slam' && this.hold && this.down) {
      const was = this.slam; this.slam = Math.min(1, this.slam + dt / 1.1);
      if (Math.floor(was * 10) !== Math.floor(this.slam * 10)) sfx.charge(this.slam);
      if (this.slam >= 1) this.shake = Math.max(this.shake, 3);
    }
    this.sq = Math.max(0, this.sq - dt * 2);
  }
  protected draw(c: CanvasRenderingContext2D) {
    this.workshop(0.5); this.bench(372);
    const cx = 195, gap = this.stage === 'done' ? 0 : (1 - this.twist) * 12;
    if (this.twist >= 1 || this.stage === 'done') this.glow(cx, 240, 190, 'rgba(255,210,110,.6)', 0.7);
    const col = this.mat.color, hc = this.o.spec.handle === 'copper' ? '#c77b3a' : this.o.spec.handle === 'leather' ? '#6b3f2a' : this.o.spec.handle === 'bone' ? '#eadfc4' : '#9a6b3f';
    const metal = (fill: string, path: () => void) => { path(); c.fillStyle = fill; c.fill(); c.lineWidth = 4; c.strokeStyle = '#2b1a10'; c.stroke(); };
    const has = (i: number) => (['guard', 'handle', 'twist', 'slam', 'done'].indexOf(this.stage) > i);
    const guard = (x: number, y: number) => {
      if (this.kind === 'sword') metal('#d9a441', () => this.round(x - 46, y - 9, 92, 18, 9));
      else if (this.kind === 'chest') { metal('#d9a441', () => { c.beginPath(); c.ellipse(x - 84, y - 92, 34, 22, -0.3, 0, 7); }); metal('#d9a441', () => { c.beginPath(); c.ellipse(x + 84, y - 92, 34, 22, 0.3, 0, 7); }); }
      else metal('#c9382e', () => { c.beginPath(); c.moveTo(x - 6, y - 92); c.quadraticCurveTo(x - 6, y - 150, x + 54, y - 134); c.quadraticCurveTo(x + 24, y - 120, x + 12, y - 90); });
    };
    const handle = (x: number, y: number, rot: number) => {
      c.save(); c.translate(x, y);
      if (this.kind === 'sword') { metal(hc, () => this.round(-13, -52, 26, 92, 9)); c.lineWidth = 3; c.strokeStyle = 'rgba(30,15,8,.5)'; for (let i = 0; i < 5; i++) { const yy = -44 + ((i * 18 + rot * 14) % 84); c.beginPath(); c.moveTo(-12, yy); c.lineTo(12, yy + 8); c.stroke(); } metal('#d9a441', () => { c.beginPath(); c.arc(0, 48, 15, 0, 7); }); }
      else { metal('#7a4a2b', () => this.round(-92, -10, 184, 22, 8)); metal('#d9a441', () => this.round(-18, -16, 36, 34, 6)); c.fillStyle = '#3b2413'; c.fillRect(-4 + Math.sin(rot) * 5, -8, 6, 18); }
      c.restore();
    };
    c.save(); c.translate(cx, this.kind === 'sword' ? 130 : 208);
    if (this.kind === 'sword') { c.rotate(-Math.PI / 2); c.scale(0.72, 0.95); c.translate(20, 0); }
    this.piece(1); const g = this.kind === 'sword' ? c.createLinearGradient(0, -16, 0, 16) : c.createLinearGradient(-90, 0, 90, 0); g.addColorStop(0, shade(col, 0.55)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.35)); c.fillStyle = g; c.fill(); c.lineWidth = 4; c.strokeStyle = '#2b1a10'; c.stroke(); c.restore();
    if (has(1)) handle(cx, (this.kind === 'sword' ? 302 : 262) + gap, this.turned);
    if (has(0)) guard(cx, 250 + gap * 0.4);
    if (this.o.spec.inlay && has(1)) { c.fillStyle = this.o.spec.inlay === 'icegem' ? '#7fd8ff' : '#ff7a3c'; c.beginPath(); const y = 250 + gap * 0.4; c.moveTo(cx, y - 10); c.lineTo(cx + 9, y); c.lineTo(cx, y + 10); c.lineTo(cx - 9, y); c.fill(); this.glow(cx, y, 34, c.fillStyle as string, 0.7); }
    if (this.stage === 'guard') guard(this.part.x, this.part.y + (this.kind === 'sword' ? 0 : this.kind === 'chest' ? 60 : 100));
    if (this.stage === 'handle') handle(this.part.x, this.part.y, 0);
    if (this.stage === 'guard' || this.stage === 'handle') this.text(`把${this.names[this.stage === 'guard' ? 0 : 1]}拖上去，会自动吸住`, cx, this.topY, 18, '#ffe9b0');
    if (this.stage === 'twist') {
      c.lineWidth = 16; c.strokeStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.arc(cx, 300, 98, 0, 7); c.stroke();
      c.strokeStyle = this.mix('#6fcf6a', '#ffc93c', this.twist); c.beginPath(); c.arc(cx, 300, 98, -Math.PI / 2, -Math.PI / 2 + this.twist * Math.PI * 2); c.stroke();
      const a = this.t * 3; for (let i = 0; i < 3; i++) { const b = a + (i * Math.PI * 2) / 3; c.fillStyle = 'rgba(255,255,255,.8)'; c.save(); c.translate(cx + Math.cos(b) * 98, 300 + Math.sin(b) * 98); c.rotate(b + Math.PI / 2); c.beginPath(); c.moveTo(8, 0); c.lineTo(-6, -7); c.lineTo(-6, 7); c.fill(); c.restore(); }
      this.text(`转圈，${this.names[2]}  ${Math.round(this.twist * 100)}%`, cx, this.topY, 18, '#ffe9b0');
      const s = this.skip; c.fillStyle = 'rgba(24,14,8,.7)'; this.round(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h, 13); c.fill(); this.text('这样就行', s.x, s.y, 14, '#e9d3ae', 'center', 0);
    }
    if (this.stage === 'slam' || this.stage === 'done') {
      const up = this.stage === 'done' ? 0 : 0.25 + this.slam * 0.75;
      c.save(); c.translate(cx + 96, 300 - up * 120); c.rotate(-0.1 + up * 0.6); c.fillStyle = '#8a5a34'; c.strokeStyle = '#2b1a10'; c.lineWidth = 5; this.round(-6, -8, 130, 17, 7); c.fill(); c.stroke(); c.fillStyle = this.mix('#9aa3b2', '#ffd34d', this.slam); this.round(-70, -38, 74, 76, 12); c.fill(); c.stroke(); c.restore();
      if (this.slam > 0) this.glow(cx + 40, 300 - up * 120, 90 * this.slam, 'rgba(255,200,80,.9)', this.slam);
      if (this.stage === 'slam') { this.bar(75, 432, 240, 18, this.slam, null, this.slam >= 1 ? '#ffc93c' : '#ff9a3c'); this.text(this.slam >= 1 ? '松手，砸！' : '最后一锤：按住蓄力', cx, this.topY, 20, this.slam >= 1 ? '#ffc93c' : '#ffe9b0'); }
    }
  }
  protected hand(_c: CanvasRenderingContext2D, k: number) { this.finger(195, 402 - k * 130, true); }
}
