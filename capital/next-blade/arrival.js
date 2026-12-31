// The player may open the shop at any point. The four lines below the frame
// remain available even when motion is reduced, the tab is hidden or art is late.
import street from '../royal/play/art/front0.png?inline';
import { close, prop, ease, clamp } from './show.js';

export function toolbox(g, cx, y) {
  const bar = (x, z, w, h, ink) => { g.fillStyle = ink; g.fillRect(x + cx, z + y, w, h); };
  const rim = '#160f1b', steel = '#ada297';
  bar(36, -13, 44, 15, rim); bar(40, -9, 36, 9, '#332937');
  bar(35, -14, 46, 6, rim); bar(37, -13, 42, 2, '#73606a');
  bar(0, 0, 116, 58, rim); bar(3, 3, 110, 13, '#813328'); bar(4, 3, 108, 2, '#b45534');
  bar(3, 19, 110, 34, '#64232a'); bar(4, 20, 107, 2, '#923628');
  for (const x of [10, 90]) {
    bar(x, 9, 16, 20, rim); bar(x + 2, 10, 12, 16, '#635664'); bar(x + 3, 10, 10, 3, steel);
    bar(x + 1, 15, 14, 7, rim); bar(x + 2, 16, 12, 4, steel);
  }
  bar(6, 46, 10, 2, '#aa4a35'); bar(13, 44, 8, 2, '#aa4a35');
}

function streetScene(g, bg, t) {
  g.drawImage(bg, 6, 531, 340, 230, 0, 0, 340, 230);
  g.fillStyle = '#26204545'; g.fillRect(0, 0, 340, 230);
  const x = Math.round(t * 205 - 337), y = 195;
  prop(g, 'horse' + Math.floor((x + 520) / 52 * 8) % 8, x + 170, y);
  prop(g, 'wagon', x, y - (Math.floor(t * 10) % 2));
  for (const n of [-50, 52]) prop(g, 'wheel' + Math.floor((x + 540) / 4.5) % 4, x + n, y - 22);
  g.fillStyle = '#20182a'; for (let i = 0; i < 60; i++) g.fillRect(x + 84 + i, y - 62 - Math.round(i * 0.34) + Math.round(Math.sin(i / 60 * Math.PI) * 7), 1, 2);
  g.fillStyle = '#edeaf74f';
  for (let i = 0; i < 42; i++) {
    const y0 = Math.floor((i * 51 + (420 + 50 * (i % 3)) * t) % 230);
    g.fillRect((i * 99 + 355 - (y0 >> 4)) % 340, y0, 1, 4 + i % 6);
  }
  const bottom = Math.round(225 - 225 * ease(clamp(t / 1.1, 0, 1)));
  for (let y0 = bottom - 17; y0 > -17; y0 -= 17) {
    for (const [ink, off, h] of [['#27212e', 0, 17], ['#594e56', 1, 12], ['#70636a', 2, 1], ['#463945', 11, 3]]) {
      g.fillStyle = ink; g.fillRect(0, y0 + off, 340, h);
    }
  }
  g.fillStyle = '#170f19'; g.fillRect(0, 0, 18, 230); g.fillRect(315, 0, 25, 230); g.fillRect(0, 214, 340, 16);
  g.fillStyle = '#ac7454'; g.fillRect(18, 0, 2, 230); g.fillRect(313, 0, 2, 230);
  toolbox(g, 36, 185 + Math.round(ease(clamp(t - 0.55, 0, 1)) * 9));
}

export function arrival(canvas) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const bg = new Image(), g = canvas.getContext('2d');
  const card = document.createElement('div');
  card.className = 'nb-three-days';
  card.innerHTML = '<span class="px-big">三天后</span><small>晨曦王都　·　登记处</small>';
  canvas.parentNode.append(card);
  let frame, started, stopped = false;
  function tick(now) {
    if (!canvas.isConnected || stopped) return;
    started ??= now;
    const t = (now - started) / 1000;
    g.imageSmoothingEnabled = false;
    if (t < 3.2) streetScene(g, bg, t);
    else close(g, 'cover', 0, 0);
    const alpha = clamp(Math.min((t - 2.75) / 0.45, (4.9 - t) / 0.5), 0, 1);
    card.style.opacity = alpha;
    if (t > 4.9 && t < 5.45) {
      const n = Math.round(6 * Math.sin((t - 4.9) / 0.55 * Math.PI));
      g.fillStyle = '#fff6ab'; g.fillRect(201 - n, 181, 1 + n * 2, 1); g.fillRect(201, 181 - n, 1, 1 + n * 2);
    }
    if (t < 5.5) frame = requestAnimationFrame(tick);
    else card.remove();
  }
  bg.onload = () => { if (!stopped) frame = requestAnimationFrame(tick); };
  bg.src = street;
  return () => { stopped = true; cancelAnimationFrame(frame); card.remove(); };
}
