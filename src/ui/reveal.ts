import { ELEMS, GRADES, KINDS, QUALITY, RANKS, TIGHT } from '../sim/data';
import { Gear, letter } from '../sim/craft';
import { gearIcon } from './art';
import { sfx } from './sound';

const TIME = [0.5, 1, 2, 4, 6]; // 各评级演出时长（秒）
export const pct = (v: number) => `${Math.round(v * 100)}%`;
export interface Row { name: string; value: string; rank: string; fill: number }
export function statRows(g: Gear): Row[] {
  const row = (name: string, value: string, t: keyof typeof RANKS, v: number): Row => ({ name, value, rank: letter(t, v), fill: Math.min(1, v / RANKS[t][RANKS[t].length - 1]) });
  const def = KINDS[g.kind].defense;
  return def
    ? [row('防御', `${g.power}`, 'power', g.power), row('耐久', `${g.dur}`, 'dur', g.dur), row('格挡率', pct(g.block), 'block', g.block)]
    : [row('攻击', `${g.power}`, 'power', g.power), row('耐久', `${g.dur}`, 'dur', g.dur), row('暴击率', pct(g.crit), 'crit', g.crit), row('暴击伤害', pct(g.critDmg), 'critDmg', g.critDmg)];
}
export const rowsHtml = (g: Gear) => statRows(g).map(r => `<div class="stat"><span>${r.name}</span><i><b style="width:${Math.round(r.fill * 100)}%"></b></i><em>${r.value}</em><u class="r${r.rank}">${r.rank}</u></div>`).join('');
export const avgQuality = (g: Gear) => Math.round(g.cells.reduce((a, c) => a + c.q, 0) / g.cells.length);

/** 出炉演出。评级越高越夸张，点一下可以跳过 */
export function reveal(root: HTMLElement, g: Gear, prev: Gear | null, buttons: { label: string; act: string; main?: boolean }[]): Promise<string> {
  return new Promise(resolve => {
    const gr = GRADES[g.grade], el = document.createElement('div');
    el.className = `reveal g${g.grade}`;
    el.style.setProperty('--gc', gr.color);
    const better = prev && prev.power ? g.power / prev.power : 0;
    el.innerHTML = `<canvas></canvas><div class="rays"></div><div class="bolt"></div>
      <div class="rv-body"><div class="rv-gear">${gearIcon(g)}</div>
      <div class="rv-stamp">${gr.name}</div><div class="rv-name">${g.name}<small>${TIGHT[g.tight].name} · 平均 ${g.avg.toFixed(0)} 分 · ${QUALITY[avgQuality(g)].name}用料</small></div>
      <div class="rv-stats">${rowsHtml(g)}</div>
      <div class="rv-hit"><b>${g.power}</b><span>${better ? (better >= 1.005 ? `比身上那件强 ${better.toFixed(1)} 倍` : g.elem ? `遇到怕${ELEMS[g.elem].name}的怪物，伤害 ×${g.elemMult}` : '没有身上那件强') : KINDS[g.kind].defense ? '扛得住！' : '一剑劈开木桩！'}</span></div>
      <div class="rv-btns">${buttons.map(b => `<button class="${b.main ? 'btn' : 'btn dark'}" data-rv="${b.act}">${b.label}</button>`).join('')}</div></div>`;
    root.append(el);
    const cv = el.querySelector('canvas')!, c = cv.getContext('2d')!;
    const W = (cv.width = el.clientWidth), H = (cv.height = el.clientHeight);
    let ps: { x: number; y: number; vx: number; vy: number; l: number; s: number }[] = [], raf = 0, last = performance.now(), over = false;
    const boom = (n: number, v: number) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = v * (0.2 + Math.random()); ps.push({ x: W / 2, y: H * 0.3, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 0.6 + Math.random() * 1.4, s: 1.5 + Math.random() * 3 }); } };
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      c.clearRect(0, 0, W, H); c.fillStyle = gr.color;
      if (over && g.grade >= 2 && Math.random() < 0.35) ps.push({ x: Math.random() * W, y: H + 5, vx: 0, vy: -60 - Math.random() * 90, l: 3, s: 1 + Math.random() * 2.5 });
      for (const p of ps) { p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!over || p.vx) p.vy += 160 * dt * (p.vx ? 1 : 0); c.globalAlpha = Math.max(0, Math.min(1, p.l)); c.beginPath(); c.arc(p.x, p.y, p.s, 0, 7); c.fill(); }
      ps = ps.filter(p => p.l > 0); c.globalAlpha = 1;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const timers: number[] = [], at = (s: number, f: () => void) => timers.push(window.setTimeout(f, s * 1000));
    const T = TIME[g.grade], rows = [...el.querySelectorAll('.stat')];
    const finish = () => { if (over) return; over = true; timers.forEach(clearTimeout); el.classList.add('p1', 'p2', 'p3', 'p4'); rows.forEach(r => r.classList.add('on')); };
    if (g.grade >= 3) { at(0.1, sfx.heartbeat); at(0.7, sfx.heartbeat); if (g.grade === 4) at(1.3, sfx.heartbeat); }
    at(T * 0.05, () => el.classList.add('p1'));
    rows.forEach((r, i) => at(T * (g.grade >= 3 ? 0.35 : 0.15) + i * Math.min(0.32, T * 0.09), () => { r.classList.add('on'); sfx.thud(i); }));
    at(T * 0.75, () => { el.classList.add('p2'); sfx.grade(g.grade); boom([6, 24, 70, 170, 280][g.grade], [80, 150, 260, 460, 620][g.grade]); navigator.vibrate?.([0, 20, 40, 120, 250][g.grade]); });
    at(T * 0.75 + 0.55, () => { el.classList.add('p3'); sfx.slash(); if (g.grade >= 2) sfx.crit(); });
    at(T * 0.75 + 1.0, finish);
    el.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-rv]');
      if (!over) { sfx.grade(g.grade); finish(); return; }
      if (b) { cancelAnimationFrame(raf); el.remove(); resolve(b.dataset.rv!); }
    });
  });
}
