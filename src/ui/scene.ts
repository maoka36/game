import Phaser from 'phaser';
import {
  COMBOS, FLAVORS, LEVEL_DMG, MONSTERS, MonsterId, PACK, STALLS, STALL_ORDER, StallId,
} from '../sim/data';
import { Game, GameEvent, Monster } from '../sim/game';
import { PATH, PATH_LEN, SLOTS, neighbors, pointAt } from '../sim/map';
import { loadSave, recordRun } from '../platform';
import { isMuted, sfx, toggleMute, unlockAudio } from './sound';
import { Button, H, INK, W, label, panel, view } from './widgets';

type Obj = Phaser.GameObjects.GameObject;
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const DEPTH = { slot: 5, range: 6, stall: 10, monster: 20, bar: 28, shot: 30, fx: 40, hud: 50, popup: 60, drag: 70, modal: 80 };
const PANEL_Y = 868;
const STEP = 1 / 60;
const FLASH = { like: '#ffd84d', ok: '#ffffff', hate: '#9c93b5' };

interface MonsterView { box: Phaser.GameObjects.Container; img: Phaser.GameObjects.Image; crave?: Phaser.GameObjects.Text; phase: number }
interface StallView { box: Phaser.GameObjects.Container; img: Phaser.GameObjects.Image; stars: Phaser.GameObjects.Text; empty: Phaser.GameObjects.Text }
interface Card { type: StallId; bg: Phaser.GameObjects.Graphics; img: Phaser.GameObjects.Image; stock: Phaser.GameObjects.Text; price: Phaser.GameObjects.Text; buy: Button; look: string }

export class MarketScene extends Phaser.Scene {
  private g!: Game;
  private acc = 0;
  private speed = 1;
  private paused = false;
  private monsters = new Map<number, MonsterView>();
  private shots = new Map<number, Phaser.GameObjects.Image>();
  private stalls: (StallView | null)[] = [];
  private bars!: Phaser.GameObjects.Graphics;
  private slotGfx!: Phaser.GameObjects.Graphics;
  private rangeGfx!: Phaser.GameObjects.Graphics;
  private cards: Card[] = [];
  private prepRow!: Phaser.GameObjects.Container;
  private nightRow!: Phaser.GameObjects.Container;
  private money!: Phaser.GameObjects.Text;
  private rep!: Phaser.GameObjects.Text;
  private nightText!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private restockBtn!: Button; private startBtn!: Button; private shoutBtn!: Button; private feastBtn!: Button; private speedBtn!: Button;
  private progress!: Phaser.GameObjects.Graphics;
  private progressText!: Phaser.GameObjects.Text;
  private popup: Phaser.GameObjects.Container | null = null;
  private popupSlot = -1;
  private popupRect = new Phaser.Geom.Rectangle();
  private popupAfford = false;
  private modal: Phaser.GameObjects.Container | null = null;
  private armed: StallId | null = null; // 点选了摊位卡片，等待点空地
  private aiming = false; // 正在选试吃大锅的位置
  private drag: { type: StallId; img: Phaser.GameObjects.Image; x0: number; y0: number; moved: boolean } | null = null;
  private shownPhase = '';

  constructor() { super('market'); }

  create() {
    this.g = new Game();
    this.acc = 0; this.speed = 1; this.paused = false;
    this.monsters.clear(); this.shots.clear();
    this.stalls = SLOTS.map(() => null);
    this.cards = []; this.popup = this.modal = this.drag = null;
    this.popupSlot = -1; this.armed = null; this.aiming = false; this.shownPhase = '';
    this.forecast = []; this.sayTimer = 0;
    this.cameras.main.setZoom(view.scale).centerOn(W / 2, H / 2);

    this.drawStreet();
    this.slotGfx = this.add.graphics().setDepth(DEPTH.slot);
    this.rangeGfx = this.add.graphics().setDepth(DEPTH.range);
    this.bars = this.add.graphics().setDepth(DEPTH.bar);
    this.buildHud();
    this.buildPanel();
    this.bindInput();
    this.showTitle();
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__scene = this; // 仅供自动化测试
  }

  // ---------- 场景 ----------
  private drawStreet() {
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x1b1440, 0x1b1440, 0x3a2360, 0x3a2360).fillRect(0, 0, W, PANEL_Y);
    // 远处的屋顶与月亮
    bg.fillStyle(0xfff2c4).fillCircle(610, 128, 30).fillStyle(0x1f1746).fillCircle(598, 120, 26);
    bg.fillStyle(0x150f33);
    for (const [x, w, h] of [[130, 130, 36], [250, 110, 52], [360, 150, 34], [500, 90, 46], [590, 140, 30]]) {
      bg.fillTriangle(x - 12, 182 - h, x + w + 12, 182 - h, x + w / 2, 150 - h).fillRect(x, 182 - h, w, h);
    }
    bg.fillStyle(0xffc65c, 0.8);
    for (const x of [160, 205, 285, 325, 400, 455, 535, 630, 680]) bg.fillRect(x, 160, 9, 11);

    // 石板路
    const road = (width: number, color: number) => {
      bg.fillStyle(color);
      PATH.forEach((p, i) => {
        bg.fillCircle(p.x, p.y, width / 2);
        const n = PATH[i + 1];
        if (n) bg.fillRect(Math.min(p.x, n.x) - (p.x === n.x ? width / 2 : 0), Math.min(p.y, n.y) - (p.y === n.y ? width / 2 : 0),
          Math.abs(p.x - n.x) || width, Math.abs(p.y - n.y) || width);
      });
    };
    road(82, INK); road(72, 0x6f5a8c); road(60, 0x7f699d);
    bg.lineStyle(3, 0x6f5a8c);
    for (let d = 60; d < PATH_LEN - 30; d += 46) {
      const a = pointAt(d - 1), b = pointAt(d + 1);
      if (a.y === b.y) bg.lineBetween(a.x, a.y - 28, a.x, a.y + 28);
      else if (a.x === b.x) bg.lineBetween(a.x - 28, a.y, a.x + 28, a.y);
    }
    // 灯笼串
    for (const y of [262, 452, 642]) {
      bg.lineStyle(2, INK).beginPath();
      for (let x = 140; x <= 580; x += 10) bg.lineTo(x, y + 10 * Math.sin(((x - 140) / 440) * Math.PI));
      bg.strokePath();
      for (let i = 0; i < 7; i++) {
        const x = 170 + i * 63, ly = y + 6 + 10 * Math.sin(((x - 140) / 440) * Math.PI);
        const c = i % 2 ? 0xffb52e : 0xf2503b;
        bg.fillStyle(c, 0.16).fillCircle(x, ly, 20).fillStyle(c).fillCircle(x, ly, 6);
      }
    }
    this.add.image(108, 788, 'gate').setDisplaySize(130, 130).setDepth(DEPTH.monster + 5);
    label(this, 108, 781, '夜市', 19, '#7a1420').setDepth(DEPTH.monster + 6);
  }

  private buildHud() {
    panel(this, 10, 10, W - 20, 64, 0x2f2154, 20).setDepth(DEPTH.hud);
    const put = <T extends Phaser.GameObjects.Components.Depth>(o: T) => { o.setDepth(DEPTH.hud); return o; };
    put(this.add.image(46, 42, 'coin').setDisplaySize(44, 44));
    this.money = put(label(this, 74, 42, '', 30, '#ffe08a', 0));
    put(this.add.image(212, 42, 'heart').setDisplaySize(42, 42));
    this.rep = put(label(this, 238, 42, '', 30, '#ffb3bd', 0));
    this.nightText = put(label(this, 400, 42, '', 28));
    const mute = put(new Button(this, 570, 44, 84, 46, isMuted() ? '静音' : '声音', 0xcdbdf0, () => mute.set(toggleMute() ? '静音' : '声音', true), 22));
    const pause = put(new Button(this, 662, 44, 84, 46, '暂停', 0xcdbdf0, () => {
      if (this.modal) return;
      if (this.g.phase !== 'night') { this.say('准备阶段不限时，慢慢来'); return; }
      this.paused = !this.paused;
      pause.set(this.paused ? '继续' : '暂停', true, this.paused ? 0xffc93c : 0xcdbdf0);
    }, 22));
    this.hint = put(label(this, W / 2, 846, '', 23, '#ffe9b0')).setStroke('#2a1a3e', 6);
  }

  private buildPanel() {
    panel(this, -4, PANEL_Y, W + 8, H - PANEL_Y + 20, 0x2f2154, 24).setDepth(DEPTH.hud);
    this.prepRow = this.add.container(0, 0).setDepth(DEPTH.hud);
    this.nightRow = this.add.container(0, 0).setDepth(DEPTH.hud);

    STALL_ORDER.forEach((type, i) => {
      const def = STALLS[type], x = 76 + i * 142, y = 1040;
      const bg = this.add.graphics().setDepth(DEPTH.hud);
      const img = this.add.image(x, y - 26, `stall-${type}`).setDisplaySize(84, 84).setDepth(DEPTH.hud);
      label(this, x, y + 30, def.name, 22).setDepth(DEPTH.hud);
      const f = FLAVORS[def.flavor];
      this.add.graphics().setDepth(DEPTH.hud).fillStyle(INK).fillCircle(x - 48, y - 58, 17).fillStyle(f.color).fillCircle(x - 48, y - 58, 14);
      label(this, x - 48, y - 58, f.name, 17, '#2a1a3e').setDepth(DEPTH.hud);
      const price = label(this, x, y + 58, '', 21, '#ffe08a').setDepth(DEPTH.hud);
      const stock = label(this, x + 60, y - 58, '', 20, '#ffffff').setOrigin(1, 0.5).setDepth(DEPTH.hud).setStroke('#2a1a3e', 5);
      const zone = this.add.zone(x, y, 134, 160).setInteractive({ useHandCursor: true }).setDepth(DEPTH.hud);
      zone.on('pointerdown', (p: Phaser.Input.Pointer) => this.beginDrag(type, p));
      const buy = new Button(this, x, 1152, 130, 52, '', 0xa8dba0, () => {
        const ok = this.g.buyPack(type);
        sfx(ok ? 'buy' : 'deny');
        if (!ok) this.say('金币不够，先喂饱几只妖怪吧');
      }, 21).setDepth(DEPTH.hud);
      this.cards.push({ type, bg, img, stock, price, buy, look: '' });
    });

    this.restockBtn = new Button(this, 180, 1224, 320, 72, '', 0xa8dba0, () => sfx(this.g.restockAll() ? 'buy' : 'deny'));
    this.startBtn = new Button(this, 530, 1224, 340, 72, '开始营业', 0xffc93c, () => this.startNight(), 30);
    this.prepRow.add([this.restockBtn, this.startBtn]);

    this.shoutBtn = new Button(this, 146, 1224, 254, 72, '', 0xffc93c, () => {
      if (this.g.shout()) { sfx('skill'); this.say('吆喝开了！出餐速度翻倍'); this.cameras.main.flash(120, 255, 200, 80); }
    });
    this.feastBtn = new Button(this, 418, 1224, 270, 72, '', 0xff9d6b, () => {
      if (this.g.feastCd > 0) return;
      this.aiming = !this.aiming;
      if (this.aiming) this.closePopup();
    });
    this.speedBtn = new Button(this, 636, 1224, 142, 72, '1 倍速', 0xcdbdf0, () => {
      this.speed = this.speed === 1 ? 2 : 1;
      this.speedBtn.set(`${this.speed} 倍速`, true);
    }, 24);
    this.progress = this.add.graphics();
    this.progressText = label(this, W / 2, 914, '', 22);
    this.nightRow.add([this.shoutBtn, this.feastBtn, this.speedBtn, this.progress, this.progressText]);
  }

  /** 准备阶段：预告今晚来客和它们的口味 */
  private forecast: Obj[] = [];
  private drawForecast() {
    this.forecast.forEach(o => o.destroy());
    this.forecast = [];
    if (this.g.phase !== 'prep') return;
    const add = <T extends Obj>(o: T) => { this.forecast.push(o); this.prepRow.add(o); return o; };
    add(label(this, 18, 914, '今晚\n来客', 21, '#cdbdf0', 0));
    const list = this.g.forecast;
    const cw = 636 / 4;
    list.forEach((f, i) => {
      const x = 78 + i * cw, def = MONSTERS[f.type];
      const box = add(panel(this, x, 882, cw - 8, 66, 0x46347a, 14));
      box.setInteractive(new Phaser.Geom.Rectangle(x, 882, cw - 8, 66), Phaser.Geom.Rectangle.Contains)
        .on('pointerup', () => this.say(`${def.name}：${def.note}`));
      add(this.add.image(x + 32, 915, f.type).setDisplaySize(52, 52));
      add(label(this, x + 60, 899, `×${f.count}`, 21, '#ffffff', 0));
      const taste = (t: string, flavor: keyof typeof FLAVORS, tx: number) =>
        add(label(this, tx, 929, `${t}${FLAVORS[flavor].name}`, 19, hex(FLAVORS[flavor].color), 0));
      if (f.type === 'boss') add(label(this, x + 60, 929, '口味多变', 18, '#ffd84d', 0));
      else {
        if (def.like) taste('爱', def.like, x + 60);
        if (def.hate) taste('厌', def.hate, x + 104);
      }
    });
  }

  // ---------- 输入 ----------
  private bindInput() {
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.drag) return;
      if (Math.hypot(p.worldX - this.drag.x0, p.worldY - this.drag.y0) > 14) this.drag.moved = true;
      const at = this.ghostAt(p);
      this.drag.img.setPosition(at.x, at.y).setVisible(this.drag.moved);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer, over: Obj[]) => {
      if (this.drag) this.endDrag(p);
      else if (!over.length) this.tapField(p); // 点在按钮上时不要穿透到街道
    });
    this.input.on('pointerupoutside', () => this.cancelDrag());
    this.input.keyboard?.on('keydown-ESC', () => { this.armed = null; this.aiming = false; this.closePopup(); });
  }
  /** 触屏时把预览抬高一点，不被手指挡住 */
  private ghostAt(p: Phaser.Input.Pointer) { return { x: p.worldX, y: p.worldY - (p.wasTouch ? 62 : 0) }; }
  private slotNear(x: number, y: number, r = 62) {
    let best = -1, bd = r;
    SLOTS.forEach((s, i) => { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  private get blocked() { return !!this.modal || (this.g.phase !== 'prep' && this.g.phase !== 'night'); }

  private beginDrag(type: StallId, p: Phaser.Input.Pointer) {
    if (this.blocked) return;
    this.closePopup();
    this.aiming = false;
    if (this.g.money < STALLS[type].cost) {
      sfx('deny');
      this.say(`${STALLS[type].name}要 ${STALLS[type].cost} 金币，还差 ${STALLS[type].cost - this.g.money}`);
      return;
    }
    const img = this.add.image(p.worldX, p.worldY, `stall-${type}`).setDisplaySize(100, 100).setAlpha(0.85).setDepth(DEPTH.drag).setVisible(false);
    this.drag = { type, img, x0: p.worldX, y0: p.worldY, moved: false };
  }
  private cancelDrag() { this.drag?.img.destroy(); this.drag = null; }
  private endDrag(p: Phaser.Input.Pointer) {
    const { type, moved } = this.drag!;
    const at = this.ghostAt(p);
    this.cancelDrag();
    if (!moved) { // 没拖动就当作点选
      this.armed = this.armed === type ? null : type;
      if (this.armed) this.say(`${STALLS[type].name}（${STALLS[type].role}）：${STALLS[type].desc}，点空地摆摊`);
      return;
    }
    this.armed = null;
    const slot = this.slotNear(at.x, at.y);
    if (slot >= 0) this.tryPlace(slot, type);
  }
  private tryPlace(slot: number, type: StallId) {
    if (!this.g.place(slot, type)) {
      sfx('deny');
      this.say(this.g.stalls[slot] ? '这里已经有摊位了' : '金币不够');
      return;
    }
    sfx('place');
    this.armed = null;
    const { x, y } = SLOTS[slot];
    const img = this.add.image(0, 0, `stall-${type}`).setDisplaySize(92, 92);
    const stars = label(this, 0, 44, '', 18, '#ffd84d').setStroke('#2a1a3e', 5);
    const empty = label(this, 0, -50, '缺货', 20, '#ffffff').setStroke('#c9252d', 8).setVisible(false);
    const box = this.add.container(x, y, [img, stars, empty]).setDepth(DEPTH.stall);
    this.stalls[slot] = { box, img, stars, empty };
    box.setScale(0.4);
    this.tweens.add({ targets: box, scale: 1, duration: 260, ease: 'Back.Out' });
    const combo = this.g.stalls[slot]!.combos[0];
    if (combo) {
      const c = COMBOS.find(k => k.name === combo)!;
      this.say(`触发搭配「${c.name}」：${c.desc}`);
      this.float(x, y - 60, c.name, '#ffd84d', 28);
      sfx('skill');
    }
  }
  private tapField(p: Phaser.Input.Pointer) {
    const x = p.worldX, y = p.worldY;
    if (this.blocked || y > PANEL_Y || y < 80) return;
    if (this.popup) {
      if (this.popupRect.contains(x, y)) return;
      this.closePopup();
      return;
    }
    if (this.aiming) {
      if (this.g.feast(x, y)) this.feastFx(x, y);
      this.aiming = false;
      return;
    }
    const slot = this.slotNear(x, y, 56);
    if (slot < 0) { this.armed = null; return; }
    if (this.g.stalls[slot]) { this.armed = null; this.openPopup(slot); }
    else if (this.armed) this.tryPlace(slot, this.armed);
    else this.say('先选下方的摊位，再点空地');
  }

  // ---------- 摊位详情 ----------
  private openPopup(slot: number) {
    this.closePopup();
    const s = this.g.stalls[slot];
    if (!s) return;
    const def = STALLS[s.type], pos = SLOTS[slot];
    const w = 340, h = 206;
    const x = Phaser.Math.Clamp(pos.x - w / 2, 12, W - w - 12);
    const y = pos.y > 420 ? pos.y - h - 58 : pos.y + 62;
    const cost = this.g.upgradeCost(s);
    const next = s.level < LEVEL_DMG.length ? s.dmg * (LEVEL_DMG[s.level] / LEVEL_DMG[s.level - 1]) : 0;
    const act = (ok: boolean, name: 'place' | 'buy', text: string) => {
      sfx(ok ? name : 'deny');
      if (ok) this.say(text); else this.say('金币不够');
    };
    this.popup = this.add.container(x, y, [
      panel(this, 0, 0, w, h, 0xfff3dc, 18),
      label(this, 18, 28, `${def.name}  ${'★'.repeat(s.level)}`, 26, '#2a1a3e', 0),
      label(this, 18, 64, `喂食量 ${s.dmg.toFixed(0)}${cost ? ` → ${next.toFixed(0)}` : ''}   每 ${s.interval.toFixed(1)} 秒一份`, 20, '#5b4a78', 0),
      label(this, 18, 96, s.combos.length ? `搭配：${s.combos.join('、')}` : '还没有搭配，试试在旁边摆别的摊', 19, s.combos.length ? '#b8480f' : '#8d7fa8', 0),
      new Button(this, 104, 158, 172, 64, '', 0xffc93c, () => {
        const ok = this.g.upgrade(slot);
        act(ok, 'place', `${def.name}升到 ${s.level} 级`);
        if (ok) this.openPopup(slot);
      }, 23).set(cost ? `升级 ${cost}` : '已满级', !!cost && this.g.money >= cost),
      new Button(this, 262, 158, 128, 64, '', 0xf4b6a6, () => {
        const v = this.g.sellValue(s);
        if (!this.g.sell(slot)) return;
        this.stalls[slot]?.box.destroy();
        this.stalls[slot] = null;
        this.closePopup();
        act(true, 'buy', `撤摊，收回 ${v} 金币`);
      }, 23).set(`撤摊 +${this.g.sellValue(s)}`, true),
    ]).setDepth(DEPTH.popup);
    this.popupSlot = slot;
    this.popupRect.setTo(x, y, w, h);
    this.popupAfford = !!cost && this.g.money >= cost;
  }
  private closePopup() { this.popup?.destroy(); this.popup = null; this.popupSlot = -1; }

  // ---------- 弹窗 ----------
  private openModal(items: Obj[]) {
    this.modal?.destroy();
    this.closePopup(); this.cancelDrag();
    this.armed = null; this.aiming = false;
    const shade = this.add.rectangle(W / 2, H / 2, W * 2, H * 2, 0x120b26, 0.86).setInteractive();
    this.modal = this.add.container(0, 0, [shade, ...items]).setDepth(DEPTH.modal).setAlpha(0);
    this.tweens.add({ targets: this.modal, alpha: 1, duration: 180 });
  }
  private closeModal() { this.modal?.destroy(); this.modal = null; }

  private showTitle() {
    const best = loadSave().best;
    const cast: MonsterId[] = ['frog', 'lantern', 'fox', 'umbrella', 'dumpling'];
    this.openModal([
      label(this, W / 2, 262, '妖怪夜市', 104, '#ffc93c').setStroke('#c9252d', 18),
      label(this, W / 2, 366, '天亮之前，喂饱它们', 32, '#ffe9b0'),
      this.add.image(W / 2, 520, 'boss').setDisplaySize(200, 200),
      ...cast.map((m, i) => this.add.image(120 + i * 120, 650, m).setDisplaySize(104, 104)),
      label(this, W / 2, 812, '把摊位拖到街边，喂饱路过的妖怪\n喂它爱吃的，饱得快、小费多\n相邻的摊位还能触发搭配', 27, '#e6dcff').setLineSpacing(12),
      new Button(this, W / 2, 988, 360, 96, '开张', 0xffc93c, () => { unlockAudio(); sfx('place'); this.closeModal(); }, 42),
      label(this, W / 2, 1082, best ? `最高营收 ${best}` : '一局大约 7 分钟', 24, '#b9a9dd'),
    ]);
  }

  private showReward() {
    const g = this.g;
    const items: Obj[] = [
      label(this, W / 2, 210, `第 ${g.night} 晚收摊`, 54, '#ffc93c').setStroke('#2a1a3e', 10),
      label(this, W / 2, 292, this.summary, 26, '#e6dcff').setLineSpacing(8),
      label(this, W / 2, 384, '选一个强化', 30, '#ffe9b0'),
    ];
    g.choices.forEach((p, i) => {
      const y = 498 + i * 176;
      const btn = new Button(this, W / 2, y, 600, 152, '', 0xfff3dc, () => {
        if (!g.choosePerk(i)) return;
        sfx('skill');
        this.closeModal();
      });
      btn.add([
        label(this, 0, -30, p.name, 34, '#2a1a3e'),
        label(this, 0, 22, p.desc, 24, '#5b4a78'),
      ]);
      items.push(btn);
    });
    this.openModal(items);
  }
  private summary = '';

  private showEnd() {
    const g = this.g, won = g.phase === 'won';
    const isBest = recordRun(g.revenue, g.night, won);
    sfx(won ? 'win' : 'lose');
    this.openModal([
      label(this, W / 2, 260, won ? '天亮了！' : '夜市被掀了', 84, won ? '#ffc93c' : '#ff8a8a').setStroke('#2a1a3e', 14),
      label(this, W / 2, 356, won ? '饕餮吃撑了，心满意足地走了' : `倒在了第 ${g.night} 晚`, 30, '#ffe9b0'),
      this.add.image(W / 2, 520, won ? 'boss' : 'lion').setDisplaySize(220, 220),
      label(this, W / 2, 700, `总营收 ${g.revenue}`, 56, '#ffffff'),
      label(this, W / 2, 768, isBest ? '新纪录！' : `最高纪录 ${loadSave().best}`, 28, '#ffd84d'),
      label(this, W / 2, 824, `喂饱了 ${g.fedCount} 只妖怪`, 26, '#e6dcff'),
      new Button(this, W / 2, 960, 360, 96, '再开一局', 0xffc93c, () => this.scene.restart(), 40),
    ]);
  }

  // ---------- 反馈 ----------
  private sayTimer = 0;
  private say(text: string) { this.hint.setText(text); this.sayTimer = 3.2; }
  private float(x: number, y: number, text: string, color: string, size = 24) {
    const t = label(this, x, y, text, size, color).setStroke('#2a1a3e', 6).setDepth(DEPTH.fx);
    this.tweens.add({ targets: t, y: y - 46, alpha: { from: 1, to: 0 }, duration: 850, ease: 'Quad.In', onComplete: () => t.destroy() });
  }
  private feastFx(x: number, y: number) {
    sfx('skill');
    const r = this.g.feastRadius;
    const ring = this.add.circle(x, y, r, 0xff9d3f, 0.4).setStrokeStyle(6, 0xffd84d).setScale(0.2).setDepth(DEPTH.fx);
    const pot = this.add.image(x, y - 10, 'pot').setDisplaySize(110, 110).setDepth(DEPTH.fx);
    this.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 520, onComplete: () => ring.destroy() });
    this.tweens.add({ targets: pot, y: y - 50, alpha: 0, delay: 350, duration: 450, onComplete: () => pot.destroy() });
  }

  private startNight() {
    if (this.modal) return;
    if (!this.g.stalls.some(Boolean)) { sfx('deny'); this.say('先摆一个摊再开张吧'); return; }
    if (this.g.startNight()) { sfx('skill'); this.closePopup(); this.say(this.g.night === this.g.totalNights ? '饕餮来了！看它头顶想吃什么' : '客人来了！'); }
  }

  private handle(e: GameEvent) {
    switch (e.t) {
      case 'shoot': {
        sfx('shoot');
        const v = this.stalls[e.slot];
        if (v && !this.tweens.isTweening(v.img)) this.tweens.add({ targets: v.img, y: { from: -7, to: 0 }, duration: 130 });
        break;
      }
      case 'hit':
        // 只提示爱吃和讨厌，普通命中不飘字，避免满屏数字
        if (e.mood !== 'ok') this.float(e.x + Phaser.Math.Between(-14, 14), e.y - 34, e.mood === 'like' ? '好吃！' : '不爱吃', FLASH[e.mood], 19);
        break;
      case 'fed': {
        sfx('fed');
        this.float(e.x, e.y - 30, `+${e.tip}`, '#ffe08a', 28);
        const v = this.monsters.get(e.uid);
        if (v) {
          this.monsters.delete(e.uid);
          v.crave?.destroy();
          this.tweens.add({ targets: v.box, y: v.box.y - 70, alpha: 0, scale: 1.25, duration: 480, onComplete: () => v.box.destroy() });
        }
        break;
      }
      case 'leak':
        sfx('leak');
        this.float(170, 700, `口碑 -${Math.min(e.damage, 10)}`, '#ff8a8a', 32);
        this.cameras.main.shake(180, 0.006);
        break;
      case 'steal':
        this.say(`饕餮偷吃了 ${e.amount} 份${STALLS[e.type].name}食材！`);
        sfx('leak');
        break;
      case 'crave':
        this.say(`饕餮现在想吃「${FLAVORS[e.flavor].name}」的`);
        break;
      case 'nightEnd':
        this.summary = `小费 ${this.g.nightTips}　摊位补贴 ${e.bonus}\n${e.spoiled ? `有 ${e.spoiled} 份食材放坏了` : '食材一点没浪费'}`;
        break;
    }
  }

  // ---------- 每帧 ----------
  update(_t: number, ms: number) {
    const dt = Math.min(ms / 1000, 0.1);
    if (!this.paused && !this.modal) {
      this.acc += dt * this.speed;
      while (this.acc >= STEP) { this.acc -= STEP; this.g.step(STEP); }
      for (const e of this.g.events) this.handle(e);
      this.g.events.length = 0;
    }
    this.sayTimer -= dt;
    if (this.g.phase !== this.shownPhase) this.onPhase();
    this.drawMonsters();
    this.drawShots();
    this.drawSlots();
    this.drawPanel();
  }

  private onPhase() {
    const p = (this.shownPhase = this.g.phase);
    this.acc = 0;
    this.prepRow.setVisible(p === 'prep');
    this.nightRow.setVisible(p !== 'prep');
    this.drawForecast();
    if (p === 'reward') this.showReward();
    if (p === 'won' || p === 'lost') this.showEnd();
  }

  private drawMonsters() {
    const g = this.g, seen = new Set<number>();
    this.bars.clear();
    for (const m of g.monsters) {
      seen.add(m.uid);
      const def = MONSTERS[m.type];
      let v = this.monsters.get(m.uid);
      if (!v) {
        const img = this.add.image(0, 0, m.type).setDisplaySize(def.radius * 2.5, def.radius * 2.5);
        v = { img, box: this.add.container(m.x, m.y, [img]).setDepth(DEPTH.monster), phase: m.uid * 1.7 };
        if (m.type === 'boss') v.crave = label(this, 0, 0, '', 24, '#2a1a3e').setDepth(DEPTH.fx).setPadding(12, 6, 12, 6);
        this.monsters.set(m.uid, v);
      }
      const hop = Math.abs(Math.sin(m.d * 0.075 + v.phase));
      v.box.setPosition(m.x, m.y - 10 - hop * 7);
      v.img.setTint(m.slow > 0 ? 0xa6e4ff : m.dotT > 0 ? 0xffb3a0 : 0xffffff);
      this.drawBar(m, def.radius);
      if (v.crave && m.crave) {
        const f = FLAVORS[m.crave];
        v.crave.setText(`想吃${f.name}的`).setBackgroundColor(hex(f.color)).setPosition(Phaser.Math.Clamp(m.x, 80, W - 80), m.y - 118);
      }
    }
    for (const [uid, v] of this.monsters) if (!seen.has(uid)) { v.box.destroy(); v.crave?.destroy(); this.monsters.delete(uid); }
  }
  /** 饱腹条：越喂越满 */
  private drawBar(m: Monster, r: number) {
    const w = r * 1.9, x = m.x - w / 2, y = m.y - r * 1.25 - 20;
    const full = Phaser.Math.Clamp(1 - m.hunger / m.max, 0, 1);
    this.bars.fillStyle(INK).fillRoundedRect(x - 3, y - 3, w + 6, 13, 6);
    if (full > 0.02) this.bars.fillStyle(full > 0.66 ? 0x9be36b : full > 0.33 ? 0xffd84d : 0xff9d6b).fillRect(x, y, w * full, 7);
  }

  private drawShots() {
    const seen = new Set<number>();
    for (const s of this.g.shots) {
      seen.add(s.uid);
      let img = this.shots.get(s.uid);
      if (!img) this.shots.set(s.uid, (img = this.add.image(s.x, s.y, `food-${s.type}`).setDisplaySize(28, 28).setDepth(DEPTH.shot)));
      img.setPosition(s.x, s.y).setAngle(img.angle + 9);
    }
    for (const [uid, img] of this.shots) if (!seen.has(uid)) { img.destroy(); this.shots.delete(uid); }
  }

  private drawSlots() {
    const g = this.g, gfx = this.slotGfx.clear(), rg = this.rangeGfx.clear();
    const placing = this.drag?.moved ? this.drag.type : this.armed;
    const pulse = 0.5 + 0.5 * Math.sin(this.time.now / 220);
    const p = this.input.activePointer;
    const at = this.drag ? this.ghostAt(p) : { x: p.worldX, y: p.worldY };
    const hover = placing ? this.slotNear(at.x, at.y) : -1;
    SLOTS.forEach((s, i) => {
      const st = g.stalls[i], v = this.stalls[i];
      if (st && v) {
        v.stars.setText('★'.repeat(st.level));
        v.empty.setVisible(g.stock[st.type] <= 0 && g.phase === 'night');
        // 有搭配的邻居之间画一条连线
        if (i % 4 < 3 && g.stalls[i + 1] && COMBOS.some(c => st.combos.includes(c.name) && g.stalls[i + 1]!.combos.includes(c.name)
          && [c.a, c.b].includes(st.type) && [c.a, c.b].includes(g.stalls[i + 1]!.type) && st.type !== g.stalls[i + 1]!.type)) {
          gfx.lineStyle(9, 0xffd84d, 0.55 + 0.35 * pulse).lineBetween(s.x + 20, s.y + 30, SLOTS[i + 1].x - 20, s.y + 30);
        }
        return;
      }
      gfx.fillStyle(0x120b26, 0.35).fillRoundedRect(s.x - 42, s.y - 42, 84, 84, 16);
      gfx.lineStyle(3, placing ? 0xffd84d : 0x8d78bd, placing ? 0.5 + 0.5 * pulse : 0.7).strokeRoundedRect(s.x - 42, s.y - 42, 84, 84, 16);
      if (!placing) gfx.lineStyle(4, 0x8d78bd, 0.7).lineBetween(s.x - 11, s.y, s.x + 11, s.y).lineBetween(s.x, s.y - 11, s.x, s.y + 11);
    });
    const ring = (x: number, y: number, r: number, c = 0xffd84d) => rg.fillStyle(c, 0.12).fillCircle(x, y, r).lineStyle(3, c, 0.7).strokeCircle(x, y, r);
    if (placing && hover >= 0 && !g.stalls[hover]) {
      const s = SLOTS[hover];
      ring(s.x, s.y, STALLS[placing].range * g.mods.range);
      // 预览会触发的搭配
      const combo = COMBOS.find(c => neighbors(hover).some(n => {
        const t = g.stalls[n]?.type;
        return (c.a === placing && c.b === t) || (c.b === placing && c.a === t);
      }));
      if (combo) this.hint.setText(`摆这里会触发「${combo.name}」：${combo.desc}`), (this.sayTimer = 0.4);
    }
    const sel = this.popupSlot >= 0 ? g.stalls[this.popupSlot] : null;
    if (sel) {
      // 打开详情时赚够了钱，升级按钮要跟着亮起来
      const cost = g.upgradeCost(sel);
      if ((!!cost && g.money >= cost) !== this.popupAfford) this.openPopup(this.popupSlot);
    }
    if (sel) ring(SLOTS[this.popupSlot].x, SLOTS[this.popupSlot].y, sel.range);
    if (this.aiming && p.worldY < PANEL_Y) ring(p.worldX, p.worldY, g.feastRadius, 0xff9d3f);
  }

  private drawPanel() {
    const g = this.g;
    this.money.setText(`${g.money}`);
    this.rep.setText(`${g.rep}`);
    this.nightText.setText(`第 ${g.night}/${g.totalNights} 晚`);
    for (const c of this.cards) {
      const def = STALLS[c.type], ok = g.money >= def.cost, sel = this.armed === c.type;
      const low = g.owned(c.type).length > 0 && g.stock[c.type] < 6;
      const look = `${ok}${sel}`;
      if (look !== c.look) {
        c.look = look;
        const x = c.img.x - 67, y = 962;
        c.bg.clear().fillStyle(sel ? 0x8a63d6 : 0x46347a).fillRoundedRect(x, y, 134, 158, 16)
          .lineStyle(4, sel ? 0xffd84d : INK).strokeRoundedRect(x, y, 134, 158, 16);
        c.img.setAlpha(ok ? 1 : 0.4);
      }
      c.price.setText(`${def.cost} 金币`).setColor(ok ? '#ffe08a' : '#8d83a6');
      c.stock.setText(`${g.stock[c.type]} 份`).setColor(low ? '#ff8a8a' : '#ffffff');
      const p = g.packPrice(c.type);
      c.buy.set(`+${PACK} 份 ¥${p}`, g.money >= p && !this.blocked && g.owned(c.type).length > 0, low ? 0xffc93c : 0xa8dba0);
    }
    if (g.phase === 'prep') {
      const cost = g.restockAll(true), ready = g.stalls.some(Boolean);
      this.restockBtn.set(cost ? `一键补货 ¥${cost}` : ready ? '食材充足' : '先摆摊再进货', cost > 0);
      this.startBtn.set('开始营业', ready);
      if (this.sayTimer <= 0) {
        this.hint.setText(this.aiming || this.armed ? '点空地摆摊' : !ready ? '把下面的摊位拖到街边空位'
          : cost && g.night === 1 ? '补点食材，然后开始营业' : '点摊位可以升级；相邻摊位能触发搭配');
      }
    } else {
      this.shoutBtn.set(g.shoutT > 0 ? `吆喝中 ${Math.ceil(g.shoutT)}` : g.shoutCd > 0 ? `吆喝 ${Math.ceil(g.shoutCd)} 秒` : '吆喝！加速', g.shoutCd <= 0 || g.shoutT > 0);
      this.feastBtn.set(g.feastCd > 0 ? `试吃大锅 ${Math.ceil(g.feastCd)} 秒` : this.aiming ? '点街道投放' : '试吃大锅', g.feastCd <= 0, this.aiming ? 0xffd84d : 0xff9d6b);
      const done = g.totalSpawns ? g.spawned / g.totalSpawns : 0;
      this.progress.clear().fillStyle(INK).fillRoundedRect(30, 896, 660, 36, 18)
        .fillStyle(0x7c4bb8).fillRoundedRect(34, 900, Math.max(28, 652 * done), 28, 14);
      this.progressText.setText(done < 1 ? `来客 ${g.spawned}/${g.totalSpawns}　今晚小费 ${g.nightTips}` : `最后几位客人　今晚小费 ${g.nightTips}`);
      if (this.sayTimer <= 0) this.hint.setText(this.aiming ? '点街道，把大锅放下去' : '');
    }
  }
}
