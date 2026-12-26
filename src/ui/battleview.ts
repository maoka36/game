import { HEROES, MONSTERS, StageDef } from '../sim/data';
import { Battle, Unit } from '../sim/battle';
import { Forge } from '../sim/state';
import { overweight } from '../sim/craft';
import { heroSvg, monsterSvg, svgImage } from './art';
import { sfx } from './sound';
import { fullView } from './view';

const THEME: Record<number, [string, string, string]> = { 1: ['#8fc3d9', '#7fae5c', '#5d8a43'], 2: ['#7f8fb0', '#5f7d56', '#46603f'], 3: ['#8b8494', '#7d6e60', '#5d5046'], 5: ['#25304a', '#3e4a58', '#2c3541'], 6: ['#5a2520', '#5b3a34', '#3d2522'], 7: ['#3a1518', '#4f2d2a', '#2f1a1a'] };
interface Num { x: number; y: number; t: number; text: string; color: string; size: number }
export interface BattleHandle { battle: Battle; destroy(): void }

/** 自动战斗画面。规则全在 sim/battle.ts，这里只负责播放 */
export function playBattle(root: HTMLElement, forge: Forge, stage: StageDef, getSpeed: () => number, done: (won: boolean, b: Battle) => void): BattleHandle {
  const b = new Battle(stage, forge.squad(), Math.random, forge.morale(stage.id));
  const cv = document.createElement('canvas'); cv.className = 'battle-cv'; root.prepend(cv);
  const c = cv.getContext('2d')!, W = 390, H = 400, GY = 318;
  const view = fullView(root, cv, c, W, H);
  const imgs = new Map<string, HTMLImageElement>();
  b.heroes.forEach(u => { const h = HEROES.find(x => x.id === u.id)!, o = u.f!.weapon ? overweight(u.f!.weapon.weight, h.power) : 0; imgs.set(u.id, svgImage(heroSvg(u.id, u.f!, o === 0 ? 0 : o <= 3 ? 1 : 2))); });
  Object.keys(MONSTERS).forEach(id => imgs.set(id, svgImage(monsterSvg(id))));
  const nums: Num[] = [], lunge = new Map<number, number>(), hurt = new Map<number, number>();
  const parts: { x: number; y: number; vx: number; vy: number; l: number; c: string }[] = [];
  let cam = 0, raf = 0, last = performance.now(), acc = 0, shake = 0, banner = '', bannerT = 0, ended = 0, slow = 0;
  const th = THEME[stage.id] ?? THEME[1];
  const say = (s: string) => { banner = s; bannerT = 1.6; };
  const spark = (x: number, y: number, n: number, col: string) => { for (let i = 0; i < n && parts.length < 260; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 320, vy: -Math.random() * 260, l: 0.4 + Math.random() * 0.3, c: col }); };
  const offs = (u: Unit) => (u.hero ? (u.id === 'dashi' ? 4 : -58) : ((u.uid * 17) % 40) - 6), lowOf = (u: Unit) => (u.m?.boss ? -4 : u.hero ? (u.id === 'dashi' ? 0 : 16) : (u.uid * 7) % 20);
  const topOf = (u: Unit) => GY - (u.hero ? 86 : u.m!.size * 1.15);
  const loop = (now: number) => {
    const real = Math.min(0.05, (now - last) / 1000); last = now;
    const sp = getSpeed() * (slow > 0 ? 0.25 : 1); slow -= real;
    if (b.state === 'run') { acc += real * sp; while (acc > 1 / 60) { acc -= 1 / 60; b.step(1 / 60); } }
    for (const e of b.events) {
      if (e.t === 'hit') {
        lunge.set(e.from.uid, 1); hurt.set(e.to.uid, 1);
        const x = e.to.x + offs(e.to) + (Math.random() - 0.5) * 40, y = topOf(e.to) - 6 - (e.from.hero ? (e.from.id === 'dashi' ? 22 : 0) : 0);
        if (e.from.hero) {
          nums.push({ x, y, t: 0, text: `${e.dmg}${e.crit ? '!' : ''}`, color: e.crit ? '#ffc93c' : e.weak ? '#9fe6ff' : '#fff', size: e.crit ? 32 : e.weak ? 24 : 19 });
          if (e.shell) nums.push({ x, y: y - 22, t: 0, text: '壳太硬', color: '#c9bda9', size: 14 });
          const g = e.from.f?.weapon, col = g?.elem === 'ice' ? '#9fe6ff' : g?.elem === 'fire' || g?.adds.includes('chili') ? '#ff8a3c' : '#ffe9b0';
          spark(e.to.x, GY - 40, e.crit ? 16 : 5, col);
          if (e.crit) { sfx.crit(); shake = Math.max(shake, 7); } else sfx.slash();
        } else { nums.push({ x, y, t: 0, text: e.block ? '格挡' : `-${e.dmg}`, color: e.block ? '#9fe6ff' : '#ff8d7a', size: 16 }); sfx.hurt(); }
      } else if (e.t === 'die') { spark(e.unit.x, GY - 40, 24, e.unit.hero ? '#ff8d7a' : '#fff3d0'); if (e.unit.m?.boss) { slow = 1.6; shake = 26; sfx.boom(); say('巨像倒下了！'); } else if (e.unit.hero) say(`${HEROES.find(h => h.id === e.unit.id)!.name}倒下了`); }
      else if (e.t === 'wave') say(stage.kind === 'boss' ? stage.name : `第 ${e.n}/${stage.waves.length} 波`);
      else if (e.t === 'smash') { shake = 18; sfx.boom(); say('重砸！'); }
      else if (e.t === 'rage') { shake = 14; sfx.boom(); say('巨像发狂了！'); }
      else if (e.t === 'blunt') say(`${HEROES.find(h => h.id === e.unit.id)!.name}的剑磨钝了！`);
    }
    b.events.length = 0;
    const front = Math.max(...b.heroes.filter(h => !h.dead).map(h => h.x), -Infinity);
    if (front > -Infinity) cam += (Math.max(0, front - 130) - cam) * Math.min(1, real * 4 * Math.max(1, sp));
    shake = Math.max(0, shake - real * 36);
    const { ox, oy } = view, X0 = -ox - 20, WW = W + ox * 2 + 40, Y0 = -oy - 20, top = -oy + 58 / view.k;
    c.save(); c.clearRect(X0, Y0, WW, H + oy * 2 + 40); c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    const g = c.createLinearGradient(0, -oy, 0, GY); g.addColorStop(0, th[0]); g.addColorStop(1, '#f0d3a0'); c.fillStyle = stage.id >= 5 ? th[0] : g; c.fillRect(X0, Y0, WW, H + oy * 2 + 40);
    c.fillStyle = 'rgba(30,24,40,.32)'; for (let i = -1 - Math.ceil(ox / 150); i < 5 + ox / 150; i++) { const x = i * 150 - ((cam * 0.25) % 150); c.beginPath(); c.moveTo(x, GY); c.lineTo(x + 75, 120 + (i & 1) * 40); c.lineTo(x + 150, GY); c.fill(); }
    if (stage.id === 5) for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(210,255,140,.8)'; c.beginPath(); c.arc((i * 71 + 20 - cam * 0.4 + 4000) % W, ((i * 67) % (290 + oy)) - oy + Math.sin(now / 500 + i) * 8, 2.4, 0, 7); c.fill(); }
    if (stage.id >= 6) for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(255,140,50,.8)'; c.beginPath(); c.arc((i * 83 - cam * 0.5 + 4000) % W, GY - ((now / 14 + i * 40) % 280), 2.5, 0, 7); c.fill(); }
    c.fillStyle = th[1]; c.fillRect(X0, GY - 14, WW, H + oy); c.fillStyle = th[2]; c.fillRect(X0, GY + 30, WW, H + oy); c.fillStyle = 'rgba(0,0,0,.13)'; for (let i = 0; i < 14; i++) c.fillRect((((i * 97 - cam * 1.15) % 640) + 640) % 640 - 120, GY + 52 + ((i * 53) % Math.max(60, oy + 40)), 40 + (i % 3) * 16, 5);
    c.fillStyle = 'rgba(0,0,0,.14)'; for (let i = 0; i < 9; i++) c.fillRect(((i * 61 - cam) % 549 + 549) % 549 - 60, GY + 6 + (i % 3) * 8, 26, 4);
    const units = [...b.units].sort((x, y) => lowOf(x) - lowOf(y));
    for (const u of units) {
      const L = Math.max(0, (lunge.get(u.uid) ?? 0) - real * 6 * Math.max(1, sp)); lunge.set(u.uid, L);
      const Z = Math.max(0, (hurt.get(u.uid) ?? 0) - real * 7); hurt.set(u.uid, Z);
      const size = u.hero ? 112 : u.m!.size * 1.3, dir = u.hero ? 1 : -1, off = offs(u), low = lowOf(u), x = u.x - cam + off + dir * Math.sin(L * Math.PI) * 14, step = u.dead ? 0 : Math.abs(Math.sin(u.x * 0.09)) * 4;
      if (u.dead && !u.hero) continue;
      const wob = u.hero && u.f?.weapon?.tight === 2 ? Math.sin(now / 45) * 0.04 : 0; // 装松了会咯吱晃
      c.save(); c.translate(x, GY + 8 + low - step); if (u.dead) { c.globalAlpha = 0.4; c.rotate(-1.4); }
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, step, size * 0.32, 6, 0, 0, 7); c.fill();
      c.rotate(dir * Math.sin(L * Math.PI) * 0.28 + wob); if (Z > 0) c.filter = `brightness(${1 + Z * 0.9})`;
      const im = imgs.get(u.id)!; if (im.complete && im.naturalWidth) c.drawImage(im, -size / 2, -size, size, size);
      c.restore();
      if (!u.dead && !u.m?.boss) { const w = u.hero ? 54 : 40, y = GY + low - size - 2; c.fillStyle = '#1d120c'; c.fillRect(x - w / 2 - 2, y - 2, w + 4, 9); c.fillStyle = u.hero ? '#6fcf6a' : '#e8553f'; c.fillRect(x - w / 2, y, w * (u.hp / u.max), 5); if (u.hero && u.wmax !== Infinity) { c.fillStyle = '#1d120c'; c.fillRect(x - w / 2 - 2, y + 8, w + 4, 6); c.fillStyle = u.wdur > u.wmax * 0.3 ? '#d9a441' : '#ff7a3c'; c.fillRect(x - w / 2, y + 9, w * Math.max(0, u.wdur / u.wmax), 3); } }
    }
    for (const p of parts) { p.l -= real; p.vy += 700 * real; p.x += p.vx * real; p.y += p.vy * real; c.globalAlpha = Math.max(0, Math.min(1, p.l * 3)); c.fillStyle = p.c; c.fillRect(p.x - cam, p.y, 4, 4); }
    c.globalAlpha = 1; for (let i = parts.length; i--;) if (parts[i].l <= 0) parts.splice(i, 1);
    const txt = (s: string, x: number, y: number, size: number, col: string) => { c.font = `800 ${size}px "PingFang SC","Microsoft YaHei","WenQuanYi Zen Hei",sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = size / 5; c.strokeStyle = 'rgba(30,16,8,.9)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };
    if (nums.length > 40) nums.splice(0, nums.length - 40);
    for (const n of nums) { n.t += real * Math.max(1, sp * 0.7); c.globalAlpha = Math.max(0, 1 - n.t * 1.2); txt(n.text, n.x - cam, n.y - n.t * 46, n.size * (1 + Math.max(0, 0.18 - n.t) * 2.4), n.color); }
    c.globalAlpha = 1; for (let i = nums.length; i--;) if (nums[i].t > 0.9) nums.splice(i, 1);
    const boss = b.units.find(u => u.m?.boss);
    if (boss) { c.fillStyle = '#1d120c'; c.fillRect(40, top, 310, 18); c.fillStyle = boss.rage ? '#ff5a2b' : '#c9382e'; c.fillRect(43, top + 3, 304 * (boss.hp / boss.max), 12); txt(`${stage.name}  ${Math.ceil(boss.hp)}`, 195, top + 36, 15, '#ffe9b0'); }
    if (bannerT > 0) { bannerT -= real; c.globalAlpha = Math.min(1, bannerT * 2); txt(banner, 195, top + 78, 28, '#ffe9b0'); c.globalAlpha = 1; }
    c.restore();
    if (b.state !== 'run') { ended += real; if (ended > (stage.kind === 'boss' ? 1.8 : 0.8)) { cancelAnimationFrame(raf); done(b.state === 'won', b); return; } }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return { battle: b, destroy() { cancelAnimationFrame(raf); view.stop(); cv.remove(); } };
}
