import Phaser from 'phaser';
import { loadArt } from './ui/art';
import { MarketScene } from './ui/scene';
import { H, W, view } from './ui/widgets';

async function boot() {
  const art = await loadArt();
  const cssWidth = Math.min(innerWidth, (innerHeight * W) / H);
  view.scale = Math.min(2, Math.max(1, (cssWidth * devicePixelRatio) / W));

  class Boot extends Phaser.Scene {
    create() {
      for (const [key, img] of Object.entries(art)) this.textures.addImage(key, img);
      this.scene.start('market');
    }
  }
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#1b1440',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: Math.round(W * view.scale), height: Math.round(H * view.scale) },
    render: { antialias: true },
    scene: [Boot, MarketScene],
  });
  document.getElementById('loading')?.remove();
}

boot().catch(err => {
  console.error(err);
  const el = document.getElementById('loading');
  if (el) el.textContent = '加载失败，请刷新重试';
});
