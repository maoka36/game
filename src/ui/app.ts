import {
  ADDITIVES, ADD_SLOT_PRICE, ELEMS, HANDLES, HEROES, INLAYS, KINDS, Kind, LEVEL, LINE, MACHINES, MACHINE_SCORE, MATERIALS, MAT, MONSTERS, PITY, QUALITY, Route,
  STAGES, STEPS, StageDef, Step, GRADES, TIGHT,
} from '../sim/data';
import { Cell, Gear, Spec, attackSpeed, baseOf, forge as forgeGear, hitCount, judge, letter, mainMaterial, might, neededCells, overweight, slowdown } from '../sim/craft';
import { Forge, Loot, matKey, newSave } from '../sim/state';
import { clearGame, loadGame, saveGame } from '../platform';
import { Burden, addIcon, gearIcon, handleIcon, heroSvg, inlayIcon, matIcon, monsterSvg, townSvg } from './art';
import { BattleHandle, playBattle } from './battleview';
import { playCannon } from './cannonview';
import { Mini, createMini } from './games';
import { pct, reveal } from './reveal';
import { isMuted, sfx, toggleMute, unlockAudio } from './sound';

type Tab = 'home' | 'craft' | 'map' | 'squad' | 'store';
type Drawer = 'metal' | 'gem' | 'beast' | 'adds';
const esc = (s: string) => s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

export class App {
  readonly f = new Forge(loadGame());
  mini: Mini | null = null;
  battle: BattleHandle | ReturnType<typeof playCannon> | null = null;
  private tab: Tab = 'home';
  private storeTab: 'gear' | 'mats' | 'codex' = 'gear';
  private drawer: Drawer = 'metal'; private drawerOpen = true;
  private kind: Kind = 'sword'; private hero = 'dashi';
  private cells: Cell[] = []; private adds: string[] = [];
  private slide = true; private shown = 0; private speed = 1; private toastT = 0; private busy = false;
  private screen: HTMLElement; private layer: HTMLElement;

  constructor(private root: HTMLElement) {
    root.innerHTML = '<div class="top"></div><main class="screen"></main><nav class="nav"></nav><div class="layer"></div><div class="toast"></div>';
    this.screen = root.querySelector('.screen')!; this.layer = root.querySelector('.layer')!;
    root.addEventListener('pointerdown', unlockAudio, { capture: true });
    root.addEventListener('click', e => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
      if (!el || el.hasAttribute('disabled')) return;
      const [name, ...args] = el.dataset.a!.split('|');
      (this.actions[name] as (...a: string[]) => void)(...args);
    });
    setInterval(() => { const n = this.f.s.lineStock; this.f.tick(1); if (this.f.s.lineStock !== n && this.tab === 'home' && !this.layer.innerHTML) this.commit(); }, 1000);
    if (this.f.charity()) this.toast('镇民送来一筐轻铁');
    this.render();
  }
  // ---------- 基础 ----------
  private commit() { saveGame(this.f.s); this.render(); }
  private toast(s: string) { const t = this.root.querySelector<HTMLElement>('.toast')!; t.textContent = s; t.classList.add('on'); clearTimeout(this.toastT); this.toastT = window.setTimeout(() => t.classList.remove('on'), 2200); }
  private sheet(html: string, cls = '') { this.layer.innerHTML = `<div class="shade" data-a="close"></div><section class="sheet ${cls}">${html}</section>`; }
  private close() { this.layer.innerHTML = ''; }
  private heroDef(id: string) { return HEROES.find(h => h.id === id)!; }
  private worn(id: string) { const h = this.f.s.heroes.find(x => x.id === id)!; return { weapon: this.f.item(h.sword), chest: this.f.item(h.chest), helmet: this.f.item(h.helmet) }; }
  private burdenOf(id: string, weapon: Gear | null): Burden { const o = weapon ? overweight(weapon.weight, this.heroDef(id).power) : 0; return o === 0 ? 0 : o <= 3 ? 1 : 2; }

  private quest(): { text: string; go: string } {
    const f = this.f, s = f.s, h = s.heroes;
    if (!s.items.length) return { text: '给大石打第一把剑', go: 'tab|craft' };
    const naked = h.find(x => !x.sword);
    if (naked) return { text: s.items.some(g => g.kind === 'sword' && !f.wearer(g.uid)) ? `仓库里有剑，给${this.heroDef(naked.id).name}装上` : `给${this.heroDef(naked.id).name}打一把剑`, go: s.items.some(g => g.kind === 'sword' && !f.wearer(g.uid)) ? 'tab|squad' : `craftFor|sword|${naked.id}` };
    if (f.has(4) && !f.has(7)) { const bare = h.find(x => !x.chest); if (bare) return { text: `给${this.heroDef(bare.id).name}做一件胸甲`, go: `craftFor|chest|${bare.id}` }; }
    const next = STAGES.find(x => !f.has(x.id));
    return next ? { text: `讨伐第 ${next.id} 关：${next.name}`, go: 'tab|map' } : { text: '青石矿山已通关，试试打一把传说', go: 'tab|craft' };
  }

  render() {
    const s = this.f.s, q = this.quest();
    this.root.querySelector('.top')!.innerHTML = `<b class="badge ${this.f.has(7) ? 'silver' : ''}">${this.f.has(7) ? '银牌' : '铜牌'}小队</b><button class="quest" data-a="${q.go}">${q.text}</button><span class="gold">${s.gold}</span><button class="ico" data-a="mute" aria-label="声音开关">${isMuted() ? '静音' : '声音'}</button>`;
    const tabs: [Tab, string][] = [['home', '铺子'], ['craft', '打造'], ['map', '讨伐'], ['squad', '小队'], ['store', '仓库']];
    this.root.querySelector('.nav')!.innerHTML = tabs.map(([t, n]) => `<button data-a="tab|${t}" class="${t === this.tab ? 'on' : ''}">${n}</button>`).join('');
    const keep = this.screen.scrollTop, same = this.screen.dataset.tab === this.tab;
    const inner = this.screen.querySelector('.boxes')?.scrollTop ?? 0;
    this.screen.dataset.tab = this.tab;
    this.screen.innerHTML = { home: () => this.home(), craft: () => this.craft(), map: () => this.map(), squad: () => this.squad(), store: () => this.store() }[this.tab]();
    this.screen.scrollTop = same ? keep : 0; this.slide = false;
    this.shown = this.cells.length;
    const bx = this.screen.querySelector('.boxes'); if (bx && same) bx.scrollTop = inner;
  }

  // ---------- 铺子 ----------
  private home() {
    const f = this.f, s = f.s;
    const heroes = s.heroes.map((h, i) => `<div class="hs h${i}">${heroSvg(h.id, this.worn(h.id), this.burdenOf(h.id, this.worn(h.id).weapon))}</div>`).join('');
    const machines = MACHINES.map(m => {
      const st = f.machineState(m.step);
      return `<li><div><b>${m.name}${st.level ? ` ${'★'.repeat(st.level)}` : ''}</b><small>代替“${STEPS[m.step].name}”，稳定 ${st.level ? st.score : MACHINE_SCORE[1]} 分${st.level === 1 && f.has(7) ? ` → ${MACHINE_SCORE[2]} 分` : ''}</small></div>${st.lock ? `<em class="lock">${st.lock}</em>` : `<button class="btn sm" data-a="machine|${m.step}" ${s.gold < st.price ? 'disabled' : ''}>${st.price} 金</button>`}</li>`;
    }).join('');
    const line = s.line
      ? `<li><div><b>量产线</b><small>每 ${LINE.seconds} 秒出一把${GRADES[f.lineGrade].name}，每把 ${LINE.gold[f.lineGrade]} 金，柜台已有 ${s.lineStock}/${LINE.cap}</small></div><button class="btn sm" data-a="collect" ${s.lineStock ? '' : 'disabled'}>收 ${s.lineStock * LINE.gold[f.lineGrade]} 金</button></li>`
      : `<li><div><b>量产线</b><small>机器自动打剑，卖给别的冒险队</small></div>${f.lineReady ? `<button class="btn sm" data-a="line" ${s.gold < LINE.price ? 'disabled' : ''}>${LINE.price} 金</button>` : '<em class="lock">先买齐四台机器</em>'}</li>`;
    const handles = HANDLES.slice(1).map(h => `<li><i class="ic">${handleIcon(h.id)}</i><div><b>${h.name}</b><small>${h.desc}，买一次一直能用</small></div>${s.handles.includes(h.id) ? '<em class="ok">已有</em>' : h.stage && !f.has(h.stage) ? `<em class="lock">通关第 ${h.stage} 关开放</em>` : `<button class="btn sm" data-a="handle|${h.id}" ${s.gold < h.price ? 'disabled' : ''}>${h.price} 金</button>`}</li>`).join('');
    const slot = `<li><div><b>添加槽</b><small>往锅里丢怪物掉的小东西，只有好处没有坏处</small></div>${s.addSlots ? '<em class="ok">已装</em>' : !f.has(3) ? '<em class="lock">通关第 3 关开放</em>' : `<button class="btn sm" data-a="slot" ${s.gold < ADD_SLOT_PRICE ? 'disabled' : ''}>${ADD_SLOT_PRICE} 金</button>`}</li>`;
    const market = ['iron', 'steel'].map(id => `<li><i class="ic">${matIcon(id)}</i><div><b>${MAT[id].name}（普通）</b><small>${MAT[id].desc}</small></div>${id === 'steel' && !f.has(2) ? '<em class="lock">通关第 2 关开放</em>' : `<button class="btn sm" data-a="buy|${id}" ${s.gold < MAT[id].price * 5 ? 'disabled' : ''}>5 块 ${MAT[id].price * 5} 金</button>`}</li>`).join('');
    return `<div class="scene">${townSvg(true)}<div class="crew">${heroes}</div><div class="bucket"><b>废料桶</b>${s.scrap}</div><button class="btn big" data-a="tab|craft">开炉打造</button></div>
      <div class="board"><h3>设备</h3><ul class="list">${machines}${line}${slot}</ul><h3>集市</h3><ul class="list">${market}</ul><h3>手柄</h3><ul class="list">${handles}</ul><button class="link" data-a="reset">重新开始</button></div>`;
  }

  // ---------- 打造：配料 ----------
  private get route(): Route { return this.cells.length ? (MAT[this.cells[0].mat].route as Route) : 'metal'; }
  private get need() { return this.cells.length ? neededCells(this.kind, MAT[this.cells[0].mat]) : KINDS[this.kind].cells; }
  private used(id: string, q: number) { return this.cells.filter(c => c.mat === id && c.q === q).length; }
  private spec(scores: Spec['scores'] = {}): Spec { return { kind: this.kind, route: this.route, cells: this.cells, scores, handle: 'wood', inlay: null, adds: this.adds }; }
  private craft() {
    const f = this.f, s = f.s, h = this.heroDef(this.hero), w = this.worn(this.hero), def = KINDS[this.kind].defense;
    const base = baseOf(this.spec()), full = this.cells.length === this.need;
    const other = this.kind === 'chest' ? w.helmet : this.kind === 'helmet' ? w.chest : null;
    const load = base.weight + (other?.weight ?? 0), cap = def ? h.armor : h.power, over = overweight(load, cap), slow = slowdown(load, cap);
    const ghost = this.cells.length ? forgeGear({ ...this.spec({ assemble: 95 }) }) : null;
    const shown = { ...w, ...(ghost ? { [this.kind === 'sword' ? 'weapon' : this.kind]: ghost } : {}) };
    const bur: Burden = over === 0 ? 0 : over <= 3 ? 1 : 2;
    const kinds = (Object.keys(KINDS) as Kind[]).map(k => { const open = f.kindOpen(k); return `<button data-a="kind|${k}" class="plaque ${k === this.kind ? 'on' : ''}" ${open ? '' : 'disabled'}>${KINDS[k].name}${open ? '' : `<small>${k === 'chest' ? '第 4 关后' : '打败巨像后'}</small>`}</button>`; }).join('');
    const who = s.heroes.map(x => `<button data-a="who|${x.id}" class="chip ${x.id === this.hero ? 'on' : ''}">给${this.heroDef(x.id).name}</button>`).join('');
    const slots = Array.from({ length: this.need }, (_, i) => { const c = this.cells[i]; return c ? `<button class="cell ${i >= this.shown ? 'new' : ''}" data-a="uncell|${i}" style="--q:${QUALITY[c.q].color}" aria-label="取出${MAT[c.mat].name}">${matIcon(c.mat)}</button>` : '<span class="cell"></span>'; }).join('');
    const state = !this.cells.length ? '从抽屉里选材料' : bur === 0 ? `${h.name}拿得很轻松` : bur === 1 ? `${h.name}有点吃力，${def ? '移速' : '攻速'} -${Math.round((1 - slow) * 100)}%` : `太重了，${h.name}${def ? '走不动' : '只能拖着走'}，${def ? '移速' : '攻速'} -${Math.round((1 - slow) * 100)}%`;
    const need = this.need;
    return `<div class="craft"><div class="plaques">${kinds}</div>
      <div class="bench"><div class="who">${who}</div><div class="fig">${heroSvg(this.hero, shown, def ? 0 : bur)}</div>
        <div class="pot"><div class="cells n${need}">${slots}</div>${s.addSlots ? `<button class="addslot" data-a="unadd">${this.adds[0] ? addIcon(this.adds[0]) : '添加槽'}</button>` : ''}</div>
        <div class="read"><div><span>基础${def ? '防御' : '攻击'}</span><b>${Math.round(base.power)}</b></div><div class="w b${bur}"><span>${def ? '防具总重' : '重量'}</span><b>${load}/${cap}</b><i><u style="width:${Math.min(100, (load / cap) * 100)}%"></u></i></div>${def ? '' : `<div><span>攻速</span><b>${this.cells.length ? (h.atkSpeed * slow).toFixed(1) : h.atkSpeed.toFixed(1)}</b></div>`}</div>
        <p class="state b${bur}">${state}</p></div>
      ${this.drawerHtml()}
      <div class="cta"><button class="btn dark" data-a="recipe" ${s.recipe[this.kind] ? '' : 'disabled'}>上次配方</button><button class="btn dark" data-a="clear" ${this.cells.length ? '' : 'disabled'}>清空</button><button class="btn go" data-a="forge" ${full ? '' : 'disabled'}>${full ? '开炉' : `还差 ${need - this.cells.length} 份`}</button></div></div>`;
  }
  private drawerHtml() {
    const f = this.f, s = f.s;
    const tabs: [Drawer, string][] = [['metal', '金属'], ['gem', '宝石'], ['beast', '兽材'], ['adds', '添加物']];
    let boxes = '', note = '';
    if (this.drawer === 'adds') {
      note = s.addSlots ? '第一次丢进去才知道有什么效果' : '添加槽在铺子里买，通关第 3 关后开放';
      boxes = ADDITIVES.filter(a => (s.adds[a.id] ?? 0) > 0).map(a => `<div class="box"><button data-a="add|${a.id}" ${s.addSlots ? '' : 'disabled'}><i>${addIcon(a.id)}</i><b>${a.name}</b><small>${s.known.includes(a.id) ? a.desc : '效果未知'}</small><em>${s.adds[a.id] - this.adds.filter(x => x === a.id).length}</em></button></div>`).join('');
    } else {
      const route = this.drawer;
      note = route === 'metal' ? '哪种最多，就按哪种的方式打' : route === 'gem' ? '一整块做一把剑，不用烧' : '6 块骨头拼一件';
      if (route === 'gem' && this.kind !== 'sword') note = '宝石目前只能做剑';
      for (const m of MATERIALS.filter(x => x.open && x.route === route)) for (let q = QUALITY.length - 1; q >= 0; q--) {
        const n = f.count(m.id, q) - this.used(m.id, q); if (n <= 0 && !this.used(m.id, q)) continue;
        const off = (route === 'gem' && this.kind !== 'sword') || (m.id === 'steel' && !f.has(2));
        boxes += `<div class="box" style="--q:${QUALITY[q].color}"><button data-a="cell|${m.id}|${q}" ${n > 0 && !off ? '' : 'disabled'}><i>${matIcon(m.id)}</i><b>${m.name}</b><small class="q">${QUALITY[q].name}</small><em>${n}</em></button>${route !== 'gem' ? `<button class="fill" data-a="fill|${m.id}|${q}" ${n > 0 && !off ? '' : 'disabled'}>填满</button>` : ''}</div>`;
      }
    }
    return `<section class="drawer ${this.drawerOpen ? '' : 'shut'} ${this.slide ? 'slide' : ''}"><button class="pull" data-a="drawer" aria-label="拉开或合上抽屉"><span></span></button><div class="dtabs">${tabs.map(([t, n]) => `<button data-a="dtab|${t}" class="${t === this.drawer ? 'on' : ''}">${n}</button>`).join('')}</div><p>${note}</p><div class="boxes">${boxes || '<div class="empty">这一格还是空的，去讨伐怪物能掉</div>'}</div></section>`;
  }
  private canAdd(id: string) {
    if (this.cells.length && MAT[this.cells[0].mat].route !== MAT[id].route) this.cells = [];
    if (this.cells.length && MAT[id].route === 'gem') this.cells = [];
    return !this.cells.length || this.cells.length < this.need;
  }

  // ---------- 打造：小游戏流程 ----------
  private async runForge(spec: Spec, only: Step[] | null = null): Promise<{ spec: Spec; byHand: Step[] } | null> {
    const f = this.f, steps = only ?? f.steps(spec.route), byHand: Step[] = [], scores: Spec['scores'] = { ...spec.scores };
    const el = document.createElement('div'); el.className = 'forging'; this.root.append(el);
    let quit!: () => void; const quitP = new Promise<null>(ok => (quit = () => ok(null)));
    const chips = (cur: number) => steps.map((st, i) => `<li class="${i === cur ? 'cur' : ''}" style="${scores[st] !== undefined && i < cur ? `--j:${judge(scores[st]!).color}` : ''}">${STEPS[st].name}${scores[st] !== undefined && i < cur ? `<b>${scores[st]}</b>` : ''}</li>`).join('');
    try {
      for (let i = 0; i < steps.length; i++) {
        const st = steps[i];
        el.innerHTML = `<header><ol>${chips(i)}</ol><button class="ico" data-q="quit">退出</button></header><div class="stagebox"></div><footer><b>${STEPS[st].name}</b><span>${STEPS[st].tip}</span><button class="ico" data-q="help" aria-label="再看一次示范">?</button></footer>`;
        const box = el.querySelector<HTMLElement>('.stagebox')!;
        el.onclick = e => { const q = (e.target as HTMLElement).closest<HTMLElement>('[data-q]')?.dataset.q; if (q === 'quit') quit(); if (q === 'help') this.stepHelp(el, st); };
        if (st === 'assemble' && spec.kind === 'sword' && !only) { const parts = await Promise.race([this.pickParts(box, spec), quitP]); if (!parts) return null; Object.assign(spec, parts); }
        const machine = MACHINES.some(m => m.step === st) && spec.route === 'metal' ? f.s.machines[st] ?? 0 : 0;
        const times = f.s.done[st] ?? 0;
        if (machine || !times) {
          const go = await Promise.race([this.stepCard(box, st, spec, machine, !times), quitP]);
          if (!go) return null;
          if (go === 'machine') { scores[st] = MACHINE_SCORE[machine]; sfx.lock(); continue; }
        }
        const mini = (this.mini = createMini(box, { step: st, spec, hits: hitCount(scores.heat ?? 70), aid: f.aid, first: !times, ghost: times < 3 }));
        const score = await Promise.race([mini.start(), quitP]);
        const why = mini.why; mini.destroy(); this.mini = null;
        if (score === null) return null;
        scores[st] = score; byHand.push(st);
        if (why) this.toast(why);
      }
      return { spec: { ...spec, scores }, byHand };
    } finally { this.mini?.destroy(); this.mini = null; el.remove(); }
  }
  private stepAffects(st: Step, kind: Kind) {
    const d = KINDS[kind].defense;
    return ({ heat: '烧得透，锻打多送 2 锤', hammer: d ? '决定防御' : '决定攻击', carve: '决定攻击', fit: d ? '决定防御' : '决定攻击', quench: '决定耐久', light: '决定耐久', bind: '决定耐久', grind: d ? '决定格挡率' : '决定暴击率', assemble: '装得越紧，装备越结实' } as Record<Step, string>)[st];
  }
  private stepCard(box: HTMLElement, st: Step, spec: Spec, machine: number, first: boolean): Promise<'hand' | 'machine'> {
    return new Promise(ok => {
      const m = mainMaterial(spec.cells), special = st === 'heat' && m.id === 'mithril' ? '秘银怕烫，小火慢慢来' : st === 'hammer' && m.charge ? '黑曜钢要按住蓄力，重合时松手' : '';
      const d = document.createElement('div'); d.className = 'stepcard';
      d.innerHTML = `<h2>${STEPS[st].name}</h2><p>${STEPS[st].tip}</p><p class="af">${this.stepAffects(st, spec.kind)}${special ? `<br>${special}` : ''}</p>${first ? '<p class="soft">第一次会放慢，随便试，最低也算合格</p>' : ''}<button class="btn" data-g="hand">${first ? '试一试' : '亲手做'}</button>${machine ? `<button class="btn dark" data-g="machine">交给机器（固定 ${MACHINE_SCORE[machine]} 分）</button>` : ''}`;
      box.append(d);
      d.onclick = e => { const g = (e.target as HTMLElement).dataset.g; if (g) { sfx.tap(); d.remove(); ok(g as 'hand' | 'machine'); } };
    });
  }
  private stepHelp(el: HTMLElement, st: Step) {
    el.querySelector('.tips')?.remove();
    const d = document.createElement('div'); d.className = 'tips';
    const how: Record<Step, string> = {
      heat: '按住屏幕，温度上升；松手，温度下降。让白色指针停在金色区，累计 3 秒就是满分。', hammer: '蓝色光圈缩到和白圈重合的瞬间点一下。黑曜钢要先按住，重合时松手。', quench: '按住泡在水里，指针进金色区就松手。超过金色区会开裂。', grind: '按住磨刀石，沿着刃口来回拖。暗的地方多磨几下，10 秒内磨亮。',
      carve: '点发光的纹路正中间，不限时。', light: '按住屏幕，让光圈一直罩住发亮的晶核。', fit: '把下面的骨头拖到形状相同的虚线位置，靠近会自动吸住。', bind: '按住屏幕，绕着装备转大圈。', assemble: '零件往上拖会自动吸住；然后按住屏幕转圈拧紧；最后按住蓄力，蓄满松手。',
    };
    d.innerHTML = `<p>${how[st]}</p>`; el.querySelector('.stagebox')!.append(d); setTimeout(() => d.remove(), 4200);
  }
  private pickParts(box: HTMLElement, spec: Spec): Promise<{ handle: string; inlay: string | null }> {
    return new Promise(ok => {
      const f = this.f; let handle = f.s.handles[f.s.handles.length - 1], inlay: string | null = null;
      const own = MAT[spec.cells[0].mat].elem, d = document.createElement('div'); d.className = 'parts drawer';
      const draw = () => {
        d.innerHTML = `<div class="pull"><span></span></div><h2>挑零件</h2><p>手柄</p><div class="boxes">${HANDLES.filter(h => f.s.handles.includes(h.id)).map(h => `<div class="box ${h.id === handle ? 'sel' : ''}"><button data-h="${h.id}"><i>${handleIcon(h.id)}</i><b>${h.name}</b><small>${h.desc}</small></button></div>`).join('')}</div>
          ${own ? `<p>晶石：这把剑自带${ELEMS[own].name}元素，不用镶</p>` : f.inlayOpen ? `<p>晶石（可以不镶）</p><div class="boxes"><div class="box ${inlay ? '' : 'sel'}"><button data-i=""><b>不镶</b></button></div>${INLAYS.filter(x => (f.s.gems[x.id] ?? 0) > 0).map(x => `<div class="box ${x.id === inlay ? 'sel' : ''}"><button data-i="${x.id}"><i>${inlayIcon(x.id)}</i><b>${x.name}</b><small>${x.desc}</small><em>${f.s.gems[x.id]}</em></button></div>`).join('')}</div>` : ''}<button class="btn" data-ok>装上</button>`;
      };
      draw(); box.append(d);
      d.onclick = e => { const t = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!t) return; if (t.dataset.h) { handle = t.dataset.h; sfx.drop(); draw(); } else if (t.dataset.i !== undefined) { inlay = t.dataset.i || null; sfx.drop(); draw(); } else if (t.hasAttribute('data-ok')) { sfx.drawer(); d.remove(); ok({ handle, inlay }); } };
    });
  }
  private async doForge() {
    if (this.busy || this.cells.length !== this.need) return;
    const spec = this.spec();
    if (!this.f.canCraft(spec)) { this.toast('材料不够了'); return; }
    this.busy = true; sfx.drawer();
    const hero = this.hero, news = this.adds.filter(a => !this.f.s.known.includes(a));
    const r = await this.runForge(spec);
    this.busy = false;
    if (!r) { this.toast('退出了，材料都还在'); return; }
    const g = this.f.craft(r.spec, r.byHand);
    if (!g) { this.toast('材料不够了'); return; }
    this.cells = []; this.adds = [];
    this.commit();
    await this.showGear(g, hero);
    if (news.length) this.toast(`图鉴 +1：${ADDITIVES.find(a => a.id === news[0])!.name}，${ADDITIVES.find(a => a.id === news[0])!.desc}`);
  }
  private async showGear(g: Gear, hero: string): Promise<void> {
    const w = this.worn(hero), cur = g.kind === 'sword' ? w.weapon : w[g.kind], prev = cur?.uid === g.uid ? null : cur;
    const btns = [{ label: `给${this.heroDef(hero).name}装上`, act: 'equip', main: true }, { label: '放进仓库', act: 'keep' }];
    if (g.tight > 0) btns.splice(1, 0, { label: `${TIGHT[g.tight].name}，再拧紧`, act: 'tight' });
    const act = await reveal(this.root, g, prev, btns);
    if (act === 'equip') { this.f.equip(hero, g.uid); sfx.lock(); }
    if (act === 'tight') { const n = await this.doTight(g.uid); this.commit(); return this.showGear(n ?? g, hero); }
    this.commit();
  }
  private async doTight(uid: number) {
    const g = this.f.item(uid); if (!g || this.busy) return null;
    this.busy = true; const r = await this.runForge({ ...g }, ['assemble']); this.busy = false;
    return r ? this.f.retighten(uid, r.spec.scores.assemble!) : g;
  }

  // ---------- 讨伐 ----------
  private map() {
    const f = this.f, pts = STAGES.map(s => `${s.x},${s.y}`), next = STAGES.find(s => !f.has(s.id));
    const nodes = STAGES.map(s => { const st = f.has(s.id) ? 'done' : f.stageOpen(s.id) ? 'now' : 'lock'; return `<button class="node ${st} ${s.kind}" style="left:${s.x}%;top:${s.y}%" data-a="stage|${s.id}" ${st === 'lock' ? 'disabled' : ''}><i>${s.kind === 'boss' ? monsterSvg('colossus') : s.kind === 'cannon' ? '炮' : s.id}</i><b>${s.name}</b></button>`; }).join('');
    return `<div class="map"><h2>青石矿山</h2><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts.join(' ')}"/><polyline class="d" points="${pts.slice(0, next ? next.id : 7).join(' ')}"/></svg>
      <svg class="deco" viewBox="0 0 390 600" preserveAspectRatio="none"><g fill="none" stroke="#a98a5a" stroke-width="3" stroke-linejoin="round"><path d="M250 90l30-50 26 40 18-26 34 56M20 170l26-44 24 34 16-20 26 40M300 330l20-30 22 30M150 420l14-22 16 22M40 470q10-26 20 0M62 474q10-30 22 0M250 540q10-26 20 0M190 240l24-34 26 38"/><path d="M280 110q12 12 0 26t0 26" stroke="#c9562e"/></g></svg>${nodes}
      <div class="next"><b>雪原</b>下个地区，敬请期待</div></div>`;
  }
  private stageSheet(st: StageDef) {
    const f = this.f, sum = st.drops.reduce((a, d) => a + d.w, 0), qs = st.quality.reduce((a, b) => a + b, 0);
    const foes = [...new Set(st.waves.flat())].map(id => `<div>${monsterSvg(id)}<b>${MONSTERS[id].name}</b><small>${[MONSTERS[id].shell >= 100 ? '壳硬' : '', MONSTERS[id].weak ? `怕${ELEMS[MONSTERS[id].weak!].name}` : '', MONSTERS[id].range > 100 ? '远程' : ''].filter(Boolean).join('、') || '普通'}</small></div>`).join('');
    const drops = [...st.drops].sort((a, b) => b.w - a.w).map(d => { const m = MAT[d.id], add = ADDITIVES.find(a => a.id === d.id); return `<li><i>${m ? matIcon(d.id) : add ? addIcon(d.id) : inlayIcon(d.id)}</i>${m?.name ?? add?.name ?? INLAYS.find(x => x.id === d.id)!.name}<b>${((d.w / sum) * 100).toFixed(0)}%</b></li>`; }).join('');
    const q = st.quality.map((w, i) => `<span style="flex:${Math.max(w, w ? 7 : 0)};background:${QUALITY[i].color}">${w ? `${QUALITY[i].name}<br>${((w / qs) * 100).toFixed(0)}%` : ''}</span>`).join('');
    const morale = f.morale(st.id), noSword = f.s.heroes.filter(h => !h.sword).map(h => this.heroDef(h.id).name);
    this.sheet(`<h2>${st.id}. ${st.name}</h2><p class="hint">${st.hint}</p>${foes ? `<div class="foes">${foes}</div>` : `<p class="hint">废料桶里有 ${f.s.scrap} 份自己的废品，最多带 12 份，威力更大</p>`}
      <h3>可能掉落 <small>每次 ${st.rolls[0]}～${st.rolls[1]} 件</small></h3><ul class="drops">${drops}</ul><h3>材料成色 <small>再开 ${PITY - f.s.pity} 件内必出极品以上</small></h3><div class="qbar">${q}</div>
      ${f.has(st.id) ? '' : `<p class="first">首次通关：${st.reward}，金币翻倍</p>`}${morale && st.kind !== 'cannon' ? `<p class="first">摸清了套路：攻击和体力 +${Math.round(morale * 100)}%${st.id === 7 && f.aid ? '，打造时金色区变大' : ''}</p>` : ''}${st.kind !== 'cannon' && noSword.length ? `<p class="warn">${noSword.join('、')}还空着手</p>` : ''}
      <button class="btn big" data-a="fight|${st.id}">出征</button>`, 'paper');
  }
  private fight(st: StageDef) {
    this.close();
    const el = document.createElement('div'); el.className = 'fight';
    el.innerHTML = `<div class="fhud"><b>${st.name}</b>${st.kind === 'cannon' ? '' : `<button class="btn sm" data-s>${this.speed} 倍速</button>`}<button class="btn sm dark" data-x>撤退</button></div><p class="fintro">${st.intro}</p>`;
    this.root.append(el);
    const end = () => { this.battle?.destroy(); this.battle = null; };
    el.querySelector<HTMLElement>('[data-s]')?.addEventListener('click', e => { this.speed = this.speed === 4 ? 1 : this.speed * 2; (e.target as HTMLElement).textContent = `${this.speed} 倍速`; sfx.tap(); });
    el.querySelector('[data-x]')!.addEventListener('click', () => { end(); el.remove(); this.render(); });
    if (st.kind === 'cannon') {
      this.battle = playCannon(el, this.f.s.scrap, this.f.s.losses[4] ?? 0, (won, c) => { end(); if (won) this.f.s.scrap -= c.ownUsed; this.result(el, st, won, [`轰飞 ${c.killed} 只，城门还剩 ${Math.max(0, c.gate)} 点`]); });
    } else this.battle = playBattle(el, this.f, st, () => this.speed, (won, b) => { end(); this.result(el, st, won, won ? [`用时 ${Math.round(b.time)} 秒`] : b.reasons()); });
  }
  private result(el: HTMLElement, st: StageDef, won: boolean, lines: string[]) {
    const f = this.f;
    if (!won) {
      f.lose(st.id); saveGame(f.s); sfx.lose();
      const tips = st.kind === 'cannon' ? ['让铁砧砸密集的地方，断剑平着打一排'] : lines;
      el.innerHTML = `<div class="res lose"><h1>撤回来了</h1><p>没损失东西，差在这里：</p><ul>${tips.map(t => `<li>${t}</li>`).join('')}</ul><p class="soft">${st.kind === 'cannon' ? `镇民加固了城门，下次多 ${f.s.losses[4]} 点血` : `摸清了套路，下次攻击和体力 +${Math.round(f.morale(st.id) * 100)}%`}</p><div class="rv-btns"><button class="btn" data-r="craft">回去打造</button><button class="btn dark" data-r="again">再试一次</button></div></div>`;
    } else {
      const r = f.win(st.id); saveGame(f.s); sfx.win();
      const card = (l: Loot) => `<div class="card q${l.q ?? 'x'}" style="--q:${l.q === null ? '#d9a441' : QUALITY[l.q].color}"><div class="back"></div><div class="face">${l.q === null ? (ADDITIVES.some(a => a.id === l.id) ? addIcon(l.id) : inlayIcon(l.id)) : matIcon(l.id)}<b>${l.name}</b><small>${l.q === null ? '小东西' : QUALITY[l.q].name}</small>${l.isNew ? '<u>新</u>' : ''}</div></div>`;
      el.innerHTML = `<div class="res"><h1>${st.kind === 'boss' ? '讨伐成功！' : '胜利'}</h1><p>${lines[0]}　金币 +${r.gold}</p>${r.levelUps.length ? `<p class="up">${[...new Set(r.levelUps)].join('、')}升级了</p>` : ''}${r.first ? `<p class="first">首次通关：${r.reward}</p>` : ''}<div class="loot">${r.loot.map(card).join('')}</div><div class="rv-btns"><button class="btn" data-r="${r.first && st.id < 7 ? 'home' : 'map'}">收下</button><button class="btn dark" data-r="again">再打一次</button></div></div>`;
      const cards = [...el.querySelectorAll('.card')]; let i = 0;
      const flip = () => { if (i >= cards.length || !el.isConnected) return; cards[i].classList.add('on'); sfx.card(r.loot[i].q ?? 1); const wait = (r.loot[i].q ?? 0) >= 3 ? 420 : 130; i++; setTimeout(flip, wait); };
      setTimeout(flip, 450);
    }
    el.addEventListener('click', e => {
      const a = (e.target as HTMLElement).dataset.r; if (!a) return;
      el.remove(); if (f.charity()) this.toast('镇民送来一筐轻铁');
      if (a === 'again') { this.fight(st); return; }
      this.tab = a as Tab; this.commit();
    });
    this.render();
  }

  // ---------- 小队 ----------
  private squad() {
    const f = this.f;
    return `<div class="squad">${f.s.heroes.map(h => {
      const d = this.heroDef(h.id), w = this.worn(h.id), aw = (w.chest?.weight ?? 0) + (w.helmet?.weight ?? 0), need = h.level * LEVEL.exp;
      const spd = attackSpeed(d, w.weapon), mv = Math.round(d.move * slowdown(aw, d.armor));
      const slot = (k: Kind, g: Gear | null) => { const open = f.kindOpen(k); return `<button class="slot" data-a="slotSheet|${h.id}|${k}" ${open ? '' : 'disabled'} style="${g ? `--gc:${GRADES[g.grade].color}` : ''}">${g ? `${gearIcon(g)}<b>${GRADES[g.grade].name}</b>` : `<span>${KINDS[k].name}</span><b>${open ? '空' : '未解锁'}</b>`}</button>`; };
      return `<article class="hero"><div class="fig">${heroSvg(h.id, w, this.burdenOf(h.id, w.weapon))}</div><div class="info"><h2>${d.name} <small>${h.level} 级</small></h2><p>${d.look}</p><i class="exp"><u style="width:${h.level >= LEVEL.max ? 100 : (h.exp / need) * 100}%"></u></i>
        <dl><dt>战力</dt><dd class="big">${w.weapon ? might(d, w.weapon) : 0}</dd><dt>体力</dt><dd>${Math.round(d.hp * (1 + LEVEL.hp * (h.level - 1)))}</dd><dt>攻速</dt><dd>${spd.toFixed(1)}（${letter('speed', spd)}）</dd><dt>移速</dt><dd>${mv}</dd><dt>剑重</dt><dd class="${w.weapon && overweight(w.weapon.weight, d.power) ? 'bad' : ''}">${w.weapon?.weight ?? 0}/${d.power}</dd><dt>甲重</dt><dd class="${overweight(aw, d.armor) ? 'bad' : ''}">${aw}/${d.armor}</dd></dl></div>
        <div class="slots">${slot('sword', w.weapon)}${slot('chest', w.chest)}${slot('helmet', w.helmet)}</div></article>`;
    }).join('')}</div>`;
  }
  private gearRow(g: Gear, btns: string, extra = '') {
    return `<li class="gear" style="--gc:${GRADES[g.grade].color}"><i>${gearIcon(g)}</i><div><b>${esc(g.name)}</b> <em>${GRADES[g.grade].name}</em><small>${KINDS[g.kind].defense ? `防御 ${g.power}　格挡 ${pct(g.block)}${g.kind === 'helmet' ? '　挡视线，暴击 -5%' : ''}` : `攻击 ${g.power}　暴击 ${pct(g.crit)}${g.elem ? `　${ELEMS[g.elem].name}×${g.elemMult}` : ''}`}<br>重 ${g.weight}　耐久 ${g.dur}　${TIGHT[g.tight].name}${extra}</small></div><span>${btns}</span></li>`;
  }

  // ---------- 仓库 ----------
  private store() {
    const f = this.f, s = f.s, t = this.storeTab;
    const tabs = ([['gear', '装备'], ['mats', '材料'], ['codex', '图鉴']] as const).map(([k, n]) => `<button data-a="stab|${k}" class="${k === t ? 'on' : ''}">${n}</button>`).join('');
    let body = '';
    if (t === 'gear') {
      const items = [...s.items].sort((a, b) => b.uid - a.uid);
      body = `<ul class="list gears">${items.map(g => { const w = f.wearer(g.uid); const tight = g.tight > 0 ? `<button class="btn sm dark" data-a="tight|${g.uid}">拧紧</button>` : ''; return this.gearRow(g, w ? `<em class="ok">${this.heroDef(w.id).name}在用</em>${tight}` : `${tight}<button class="btn sm" data-a="sell|${g.uid}">卖 ${f.sellPrice(g)}</button><button class="btn sm dark" data-a="scrap|${g.uid}">扔废料桶</button>`); }).join('') || '<li class="empty">还没有装备</li>'}</ul>`;
    } else if (t === 'mats') {
      const mats = MATERIALS.filter(m => m.open).flatMap(m => QUALITY.map((q, i) => ({ m, q, i, n: s.mats[matKey(m.id, i)] ?? 0 })).filter(x => x.n > 0).reverse());
      body = `<div class="boxes">${mats.map(x => `<div class="box" style="--q:${x.q.color}"><button disabled><i>${matIcon(x.m.id)}</i><b>${x.m.name}</b><small class="q">${x.q.name}</small><em>${x.n}</em></button></div>`).join('')}${ADDITIVES.filter(a => s.adds[a.id]).map(a => `<div class="box"><button disabled><i>${addIcon(a.id)}</i><b>${a.name}</b><em>${s.adds[a.id]}</em></button></div>`).join('')}${INLAYS.filter(a => s.gems[a.id]).map(a => `<div class="box"><button disabled><i>${inlayIcon(a.id)}</i><b>${a.name}</b><em>${s.gems[a.id]}</em></button></div>`).join('')}</div>`;
    } else {
      const route = { metal: '金属', gem: '宝石', beast: '兽材', wonder: '奇物' };
      body = [1, 2, 3, 4, 5].map(star => `<h3>${'★'.repeat(star)}</h3><div class="boxes">${MATERIALS.filter(m => m.star === star).map(m => { const k = m.open && s.seen.includes(m.id); return `<div class="box ${k ? '' : 'dim'}"><button disabled><i>${matIcon(m.id, !k)}</i><b>${m.open ? (k ? m.name : '？？？') : m.name}</b><small>${m.open ? (k ? m.desc : '还没见过') : `${route[m.route]}，后续地区`}</small></button></div>`; }).join('')}</div>`).join('')
        + `<h3>添加物</h3><div class="boxes">${ADDITIVES.map(a => { const k = s.known.includes(a.id); return `<div class="box ${k ? '' : 'dim'}"><button disabled><i>${addIcon(a.id)}</i><b>${k || s.adds[a.id] !== undefined ? a.name : '？？？'}</b><small>${k ? a.desc : '丢进锅里试试'}</small></button></div>`; }).join('')}</div>`;
    }
    return `<div class="store"><div class="dtabs">${tabs}</div>${body}</div>`;
  }

  // ---------- 点击 ----------
  private actions: Record<string, (...a: never[]) => void> = {
    tab: (t: Tab) => { this.slide = true; this.tab = t; sfx.tap(); this.close(); this.render(); },
    mute: () => { toggleMute(); this.render(); },
    close: () => { this.close(); },
    craftFor: (k: Kind, h: string) => { this.tab = 'craft'; this.kind = k; this.hero = h; this.cells = []; sfx.tap(); this.render(); },
    kind: (k: Kind) => { if (k !== this.kind) { this.kind = k; this.cells = []; } sfx.tap(); this.render(); },
    who: (h: string) => { this.hero = h; sfx.tap(); this.render(); },
    drawer: () => { this.drawerOpen = !this.drawerOpen; sfx.drawer(); this.slide = true; this.render(); },
    dtab: (t: Drawer) => { this.drawer = t; this.drawerOpen = true; sfx.drawer(); this.render(); },
    cell: (id: string, q: string) => { if (this.canAdd(id) && this.f.count(id, +q) > this.used(id, +q)) { this.cells.push({ mat: id, q: +q }); sfx.drop(); } else { sfx.no(); this.toast('锅满了，点锅里的材料可以拿出来'); } this.render(); },
    fill: (id: string, q: string) => { this.canAdd(id); let n = 0; while (this.cells.length < (this.cells.length ? this.need : 99) && this.f.count(id, +q) > this.used(id, +q)) { this.cells.push({ mat: id, q: +q }); n++; } if (n) sfx.drop(); else { sfx.no(); this.toast('锅满了，点锅里的材料可以拿出来'); } this.render(); },
    uncell: (i: string) => { this.cells.splice(+i, 1); sfx.tap(); this.render(); },
    clear: () => { this.cells = []; this.adds = []; sfx.tap(); this.render(); },
    recipe: () => { const want = this.f.s.recipe[this.kind] ?? []; this.cells = []; for (const c of want) { const q = [c.q, 1, 2, 0, 3, 4].find(x => this.f.count(c.mat, x) > this.used(c.mat, x)); if (q !== undefined) this.cells.push({ mat: c.mat, q }); } if (this.cells.length < want.length) this.toast('材料不够，少了几份'); sfx.drop(); this.render(); },
    add: (id: string) => { if ((this.f.s.adds[id] ?? 0) < 1) return; this.adds = this.adds[0] === id ? [] : [id]; sfx.drop(); this.render(); },
    unadd: () => { this.adds = []; this.drawer = 'adds'; this.drawerOpen = true; this.render(); },
    forge: () => { void this.doForge(); },
    machine: (st: Step) => { if (this.f.buyMachine(st)) { sfx.lock(); this.toast('装好了，打造时可以选“交给机器”'); } this.commit(); },
    handle: (id: string) => { if (this.f.buyHandle(id)) sfx.coin(); this.commit(); },
    slot: () => { if (this.f.buyAddSlot()) sfx.lock(); this.commit(); },
    line: () => { if (this.f.buyLine()) sfx.win(); this.commit(); },
    collect: () => { const n = this.f.collect(); if (n) { sfx.coin(); this.toast(`收到 ${n} 金`); } this.commit(); },
    buy: (id: string) => { if (this.f.buyMat(id, 5)) sfx.coin(); this.commit(); },
    stage: (id: string) => { sfx.tap(); this.stageSheet(STAGES[+id - 1]); },
    fight: (id: string) => { sfx.slam(); this.fight(STAGES[+id - 1]); },
    slotSheet: (h: string, k: Kind) => {
      const d = this.heroDef(h), list = this.f.s.items.filter(g => g.kind === k).sort((a, b) => might(d, b) - might(d, a));
      this.sheet(`<h2>给${d.name}选${KINDS[k].name}</h2><ul class="list gears">${list.map(g => { const w = this.f.wearer(g.uid), o = k === 'sword' ? overweight(g.weight, d.power) : 0; return this.gearRow(g, w?.id === h ? '<em class="ok">在用</em>' : `<button class="btn sm" data-a="wear|${h}|${g.uid}">装上</button>`, `<br>给${d.name}用：${k === 'sword' ? `战力 ${might(d, g)}` : `防护 ${might(d, g)}`}${o ? `，太重，攻速 -${Math.round((1 - slowdown(g.weight, d.power)) * 100)}%` : ''}${w && w.id !== h ? `　${this.heroDef(w.id).name}在用` : ''}`); }).join('') || '<li class="empty">仓库里没有，去打一件</li>'}</ul><button class="btn big" data-a="craftFor|${k}|${h}">打造新的</button>`);
      sfx.drawer();
      this.layer.querySelectorAll('[data-a^="craftFor"]').forEach(b => b.addEventListener('click', () => this.close()));
    },
    wear: (h: string, uid: string) => { this.f.equip(h, +uid); sfx.lock(); this.close(); this.commit(); },
    stab: (t: 'gear' | 'mats' | 'codex') => { this.storeTab = t; sfx.drawer(); this.render(); },
    sell: (uid: string) => { if (this.f.sell(+uid)) sfx.coin(); this.commit(); },
    scrap: (uid: string) => { if (this.f.scrapIt(+uid)) { sfx.boom(); this.toast('扔进废料桶，大炮关能当炮弹'); } this.commit(); },
    tight: (uid: string) => { void this.doTight(+uid).then(g => { if (g) this.toast(`现在是“${TIGHT[g.tight].name}”`); this.commit(); }); },
    reset: () => { this.sheet('<h2>重新开始？</h2><p class="hint">现在的进度会全部清空</p><button class="btn big" data-a="resetYes">清空重来</button><button class="btn big dark" data-a="close">算了</button>'); },
    resetYes: () => { clearGame(); this.f.s = newSave(); this.cells = []; this.adds = []; this.hero = 'dashi'; this.kind = 'sword'; this.tab = 'home'; this.close(); this.commit(); },
  };
}
