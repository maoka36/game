import { Cannon, JUNK, Junk, RULES, WORLD } from '../sim/cannon';
import { monsterSvg, svgImage } from './art';
import { sfx } from './sound';
import { fullView } from './view';

/** 废品大炮：按住往后拉瞄准，松手开炮 */
export function playCannon(root: HTMLElement, scrap: number, extraGate: number, done: (won: boolean, c: Cannon) => void) {
  const s = new Cannon(scrap, Math.random, extraGate), { w: W, h: H, ground: GY, gun } = WORLD;
  const cv = document.createElement('canvas'); cv.className = 'battle-cv'; root.prepend(cv);
  const c = cv.getContext('2d')!;
  const view = fullView(root, cv, c, W, H);
  let drag: { x: number; y: number } | null = null, px = 0, py = 0, ang = 0.6, pow = 0.7, raf = 0, last = performance.now(), shake = 0, recoil = 0, ended = 0, msg = '', msgT = 0;
  const parts: { x: number; y: number; vx: number; vy: number; l: number; c: string; r: number }[] = [];
  const at = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); px = (e.clientX - r.left) / view.k - view.ox; py = (e.clientY - r.top) / view.k - view.oy; };
  const aim = () => { if (!drag) return; const dx = drag.x - px, dy = py - drag.y, l = Math.hypot(dx, dy); if (l > 8) { ang = Math.max(0.02, Math.min(1.35, Math.atan2(dy, Math.max(1, dx)))); pow = Math.min(1, l / 150); } };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); at(e); drag = { x: px, y: py }; try { cv.setPointerCapture(e.pointerId); } catch { /* 忽略 */ } });
  cv.addEventListener('pointermove', e => { at(e); aim(); });
  const up = () => { if (!drag) return; drag = null; if (s.fire(ang, pow)) { recoil = 1; shake = 6; sfx.boom(); puff(gun.x + 40, gun.y - 20, 8, '#d8cbb8'); } else if (!s.ammo.length) sfx.no(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => (drag = null));
  const puff = (x: number, y: number, n: number, col: string) => { for (let i = 0; i < n && parts.length < 240; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 230, l: 0.4 + Math.random() * 0.4, c: col, r: 2 + Math.random() * 5 }); };
  const junk = (t: Junk, own: boolean, x: number, y: number, a: number, k = 1) => {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.lineWidth = 3; c.strokeStyle = own ? '#ffc93c' : '#2b1a10';
    if (t === 'blade') { c.fillStyle = '#c3cbd6'; c.beginPath(); c.moveTo(24, 0); c.lineTo(10, -6); c.lineTo(-12, -6); c.lineTo(-8, 0); c.lineTo(-14, 6); c.lineTo(10, 6); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#7a4a2b'; c.fillRect(-24, -4, 10, 8); }
    else if (t === 'pot') { c.fillStyle = '#5d6068'; c.beginPath(); c.arc(0, 0, 14, 0, Math.PI); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-18, 0); c.lineTo(18, 0); c.stroke(); }
    else { c.fillStyle = '#474b54'; c.beginPath(); c.moveTo(-18, -12); c.lineTo(16, -12); c.lineTo(8, 0); c.lineTo(12, 12); c.lineTo(-12, 12); c.lineTo(-8, 0); c.closePath(); c.fill(); c.stroke(); }
    c.restore();
  };
  const txt = (t: string, x: number, y: number, size: number, col: string, al: CanvasTextAlign = 'center') => { c.font = `800 ${size}px "PingFang SC","Microsoft YaHei","WenQuanYi Zen Hei",sans-serif`; c.textAlign = al; c.lineJoin = 'round'; c.lineWidth = size / 5; c.strokeStyle = 'rgba(30,16,8,.9)'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    s.step(dt);
    for (const e of s.events) {
      if (e.t === 'boom') { shake = 14; sfx.boom(); puff(e.x, e.y, 24, '#ffb347'); }
      else if (e.t === 'bonk') { sfx.drop(); puff(e.x, e.y, e.dead ? 14 : 5, e.dead ? '#fff3d0' : '#ffd98a'); if (e.dead) sfx.coin(); }
      else if (e.t === 'gate') { shake = 16; sfx.lose(); msg = '城门被撞了！'; msgT = 1; }
      else if (e.t === 'gift') { msg = '镇民又扔来一堆破烂！'; msgT = 1.4; sfx.coin(); }
    }
    s.events.length = 0; shake = Math.max(0, shake - dt * 34); recoil = Math.max(0, recoil - dt * 5);
    const { ox, oy } = view, X0 = -ox - 20, WW = W + ox * 2 + 40, HH = H + oy * 2 + 40, top = -oy + 72 / view.k;
    c.save(); c.clearRect(X0, -oy - 20, WW, HH); c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    const g = c.createLinearGradient(0, -oy, 0, GY); g.addColorStop(0, '#5a6f95'); g.addColorStop(1, '#f2bd83'); c.fillStyle = g; c.fillRect(X0, -oy - 20, WW, HH); c.fillStyle = '#4b4a63'; c.fillRect(X0, GY + 60, WW, HH);
    c.fillStyle = 'rgba(60,50,80,.45)'; c.beginPath(); c.moveTo(X0, GY); c.lineTo(X0, 250); [[60, 210], [130, 270], [210, 180], [300, 260], [390, 200]].forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(X0 + WW, 250); c.lineTo(X0 + WW, GY); c.fill();
    c.fillStyle = '#7b7166'; c.fillRect(X0, GY, WW, 30); c.strokeStyle = '#4a433c'; c.lineWidth = 2; for (let i = -Math.ceil(ox / 46); i < 9 + ox / 46; i++) c.strokeRect(i * 46 - 10, GY, 46, 30);
    c.fillStyle = '#5e554b'; for (let i = 0; i < 4; i++) c.fillRect(30 + i * 105, GY + 30, 34, 60 + oy);
    c.fillStyle = '#6a6058'; c.fillRect(X0, 210, 24 - X0, GY - 210); c.fillStyle = '#7a5230'; c.fillRect(60, 300, 20, GY - 300); c.fillStyle = '#d9a441'; c.fillRect(58, 296, 24, 6);
    for (const f of s.foes) { const im = svgImage(monsterSvg(f.kind)), z = f.size * 1.25, hop = Math.abs(Math.sin(now / 160 + f.x * 0.05)) * 5; if (im.complete && im.naturalWidth) c.drawImage(im, f.x - z / 2, GY - z - hop + 4, z, z); if (f.max > 1) { c.fillStyle = '#1d120c'; c.fillRect(f.x - 17, GY - z - 10, 34, 7); c.fillStyle = '#e8553f'; c.fillRect(f.x - 15, GY - z - 8, 30 * (f.hp / f.max), 3); } }
    for (const b of s.balls) junk(b.type, b.own, b.x, b.y, b.type === 'blade' ? Math.atan2(b.vy, b.vx) : b.a);
    if (drag) { const v = RULES.power * Math.max(0.35, pow); c.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 1; i < 16; i++) { const t = i * 0.075, x = gun.x + Math.cos(ang) * v * t, y = gun.y - 10 - Math.sin(ang) * v * t + 0.5 * RULES.g * t * t; if (y > GY) break; c.beginPath(); c.arc(x, y, 4 - i * 0.16, 0, 7); c.fill(); } }
    c.save(); c.translate(gun.x, gun.y); c.rotate(-ang); c.fillStyle = '#3f434c'; c.strokeStyle = '#1e2024'; c.lineWidth = 4; c.beginPath(); c.roundRect(-20 - recoil * 12, -17, 66, 34, 10); c.fill(); c.stroke(); c.fillStyle = '#d9a441'; c.fillRect(34 - recoil * 12, -19, 10, 38); c.restore();
    c.fillStyle = '#7a4a2b'; c.strokeStyle = '#2b1a10'; c.lineWidth = 4; c.beginPath(); c.arc(gun.x, gun.y + 22, 20, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(gun.x - 20, gun.y + 22); c.lineTo(gun.x + 20, gun.y + 22); c.moveTo(gun.x, gun.y + 2); c.lineTo(gun.x, gun.y + 42); c.stroke();
    for (const p of parts) { p.l -= dt; p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.globalAlpha = Math.max(0, Math.min(1, p.l * 2.5)); c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); } c.globalAlpha = 1; for (let i = parts.length; i--;) if (parts[i].l <= 0) parts.splice(i, 1);
    txt(`城门 ${'♥'.repeat(Math.max(0, s.gate))}`, 14, top, 18, '#ff8d7a', 'left'); txt(`剩 ${Math.max(0, Math.ceil(RULES.time - s.time))} 秒`, 376, top, 18, '#fff3dc', 'right'); txt(`轰飞 ${s.killed}`, 205, top, 18, '#ffe9b0');
    s.ammo.slice(0, 6).forEach((a, i) => { c.globalAlpha = i ? 0.75 : 1; junk(a.type, a.own, 34 + i * 44 + (i ? 14 : 0), top + 36, -0.3, i ? 0.8 : 1.15); }); c.globalAlpha = 1; txt(`×${s.ammo.length}`, 346, top + 42, 17, '#fff3dc');
    if (s.ammo[0]) txt(`${s.ammo[0].own ? '你的' : ''}${JUNK[s.ammo[0].type].name}：${JUNK[s.ammo[0].type].note}`, 195, top + 74, 15, s.ammo[0].own ? '#ffc93c' : '#e9d3ae');
    if (!s.balls.length && s.time < 5 && !drag) txt('按住往左下拉，松手开炮', 205, 170, 20, '#fff');
    if (msgT > 0) { msgT -= dt; txt(msg, 195, top + 112, 22, '#ffe9b0'); }
    c.restore();
    if (s.state !== 'run') { ended += dt; if (ended > 0.9) { cancelAnimationFrame(raf); done(s.state === 'won', s); return; } }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return { cannon: s, destroy() { cancelAnimationFrame(raf); view.stop(); cv.remove(); } };
}
