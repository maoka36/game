import Phaser from 'phaser';

export const W = 720;
export const H = 1280;
export const INK = 0x2a1a3e;
const FONT = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei","Noto Sans SC","WenQuanYi Zen Hei",sans-serif';

/** 渲染倍率：画布按屏幕像素放大，保证手机上文字清晰 */
export const view = { scale: 1 };

export function label(s: Phaser.Scene, x: number, y: number, text: string, size = 24, color = '#ffffff', origin = 0.5) {
  return s.add.text(x, y, text, {
    fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: 'bold', align: origin === 0.5 ? 'center' : 'left',
    padding: { top: 3, bottom: 3 },
  }).setOrigin(origin, 0.5).setResolution(view.scale);
}

export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Graphics;
  readonly text: Phaser.GameObjects.Text;
  private enabled = true;
  private look = '';
  constructor(s: Phaser.Scene, x: number, y: number, readonly bw: number, readonly bh: number, text: string,
    private color: number, onClick: () => void, size = 26, private ink = '#2a1a3e') {
    super(s, x, y);
    this.bg = s.add.graphics();
    this.text = label(s, 0, -2, text, size, ink);
    this.add([this.bg, this.text]);
    this.setSize(bw, bh).setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => { if (this.enabled) this.setScale(0.95); });
    this.on('pointerout', () => this.setScale(1));
    this.on('pointerup', () => { this.setScale(1); onClick(); });
    this.paint();
    s.add.existing(this);
  }
  /** 只在外观变化时重画，避免每帧重建 */
  set(text: string, enabled: boolean, color = this.color) {
    const key = `${text}|${enabled}|${color}`;
    if (key === this.look) return this;
    this.look = key;
    this.text.setText(text).setColor(enabled ? this.ink : '#8d83a6');
    this.enabled = enabled;
    this.color = color;
    this.paint();
    return this;
  }
  private paint() {
    const { bw: w, bh: h } = this;
    const r = Math.min(16, h / 2);
    this.bg.clear()
      .fillStyle(INK).fillRoundedRect(-w / 2, -h / 2, w, h, r)
      .fillStyle(this.enabled ? this.color : 0x4b4166).fillRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 10, r - 3);
  }
}

export function panel(s: Phaser.Scene, x: number, y: number, w: number, h: number, fill: number, r = 18, line = INK) {
  return s.add.graphics().fillStyle(fill).fillRoundedRect(x, y, w, h, r).lineStyle(4, line).strokeRoundedRect(x, y, w, h, r);
}
