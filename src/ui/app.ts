import {
  ADDITIVES, ADD_SLOT_PRICE, ELEMS, FORGE_ODDS, GRADES, GUILD_RANKS, HANDLES, HEROES, INLAYS, KINDS, Kind, LEVEL, LINE, MACHINES, MACHINE_SCORE, MATERIALS, MAT,
  OUTPOSTS, OutpostDef, QUALITY, RECRUITS, RIVAL_SQUADS, Route, STEPS, Step, TIGHT, VILLAGE_QUESTS, WORLD_ZONES,
} from '../sim/data';
import { Cell, ForgeOdds, Gear, Spec, attackSpeed, baseOf, forge as forgeGear, hitCount, judge, letter, mainMaterial, might, neededCells, overweight, slowdown } from '../sim/craft';
import { Forge, matKey, newSave } from '../sim/state';
import { WorldSim } from '../sim/world';
import { clearGame, loadGame, saveGame } from '../platform';
import { Burden, addIcon, gearIcon, handleIcon, heroSvg, inlayIcon, matIcon, townSvg } from './art';
import { playCannon } from './cannonview';
import { Mini, createMini } from './games';
import { oddsPct, pct, reveal, revealFail } from './reveal';
import { isMuted, sfx, toggleMute, unlockAudio } from './sound';
import { WorldView } from './worldview';

type Tab = 'world' | 'craft' | 'guild' | 'home' | 'store';
type Drawer = 'metal' | 'gem' | 'beast' | 'adds';
const esc = (s: string) => s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

export class App {
  readonly f = new Forge(loadGame());
  readonly worldSim = new WorldSim(this.f);
  private worldView: WorldView | null = null;
  mini: Mini | null = null;
  battle: ReturnType<typeof playCannon> | null = null;
  private tab: Tab = 'world';
  private storeTab: 'gear' | 'mats' | 'codex' = 'gear';
  private drawer: Drawer = 'metal'; private drawerOpen = true;
  private kind: Kind = 'sword'; private hero = 'dashi';
  private cells: Cell[] = []; private adds: string[] = [];
  private slide = true; private shown = 0; private toastT = 0; private busy = false;
  private screen: HTMLElement; private layer: HTMLElement;

  constructor(private root: HTMLElement) {
    root.innerHTML = '<div class="top"></div><main class="screen"></main><nav class="nav"></nav><div class="layer"></div><div class="toast"></div>';
    this.screen = root.querySelector('.screen')!;
    this.layer = root.querySelector('.layer')!;
    root.addEventListener('pointerdown', unlockAudio, { capture: true });
    root.addEventListener('click', e => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
      if (!el || el.hasAttribute('disabled')) return;
      const [name, ...args] = el.dataset.a!.split('|');
      (this.actions[name] as (...a: string[]) => void)?.(...args);
    });
    setInterval(() => {
      const n = this.f.s.lineStock;
      this.f.tick(1);
      if (this.f.s.lineStock !== n && this.tab === 'home' && !this.layer.innerHTML) this.commit();
    }, 1000);
    if (this.f.charity()) this.toast('镇民送来一筐轻铁');
    this.render();
  }

  // ---------- 基础 ----------
  private commit() { saveGame(this.f.s); this.render(); }
  private saveOnly() { saveGame(this.f.s); this.renderTopAndNav(); }
  private toast(s: string) {
    const t = this.root.querySelector<HTMLElement>('.toast')!;
    t.textContent = s;
    t.classList.add('on');
    clearTimeout(this.toastT);
    this.toastT = window.setTimeout(() => t.classList.remove('on'), 2400);
  }
  private sheet(html: string, cls = '') { this.layer.innerHTML = `<div class="shade" data-a="close"></div><section class="sheet ${cls}"><button class="sheet-x" data-a="close" aria-label="关闭">✕</button>${html}</section>`; }
  private close() { this.layer.innerHTML = ''; }
  private heroDef(id: string) { return HEROES.find(h => h.id === id)!; }
  private worn(id: string) { const h = this.f.s.heroes.find(x => x.id === id)!; return { weapon: this.f.item(h.sword), chest: this.f.item(h.chest), helmet: this.f.item(h.helmet) }; }
  private burdenOf(id: string, weapon: Gear | null): Burden { const o = weapon ? overweight(weapon.weight, this.heroDef(id).power) : 0; return o === 0 ? 0 : o <= 3 ? 1 : 2; }

  private quest(): { text: string; go: string } {
    const f = this.f, s = f.s, h = s.heroes;
    if (!s.items.length) return { text: '第一步：给大石打第一把剑 ›', go: 'tab|craft' };
    const naked = h.find(x => !x.sword);
    if (naked) {
      const hasSpare = s.items.some(g => g.kind === 'sword' && !f.wearer(g.uid));
      return {
        text: hasSpare ? `给${this.heroDef(naked.id).name}装上武器 ›` : `给${this.heroDef(naked.id).name}打一把剑 ›`,
        go: hasSpare ? 'tab|guild' : `craftFor|sword|${naked.id}`,
      };
    }
    const readyQ = VILLAGE_QUESTS.find(q => !s.questsDone.includes(q.id) && (s.questProg[q.id] ?? 0) >= q.need);
    if (readyQ) return { text: `📜 领奖：${readyQ.title} ›`, go: `questSheet|${readyQ.outpostId}` };
    const nextQ = VILLAGE_QUESTS.find(q => !s.questsDone.includes(q.id));
    if (nextQ) {
      const prog = s.questProg[nextQ.id] ?? 0;
      return { text: `${nextQ.title} (${prog}/${nextQ.need}) ›`, go: this.tab === 'world' ? `questSheet|${nextQ.outpostId}` : 'tab|world' };
    }
    return { text: '冲击王牌公会勋章与五阶龙心神兵 ›', go: 'tab|guild' };
  }

  private renderTopAndNav() {
    const s = this.f.s, q = this.quest(), gd = this.f.guildDef;
    const rankCls = s.guildRank >= 4 ? 'ace' : s.guildRank >= 2 ? 'goldb' : s.guildRank >= 1 ? 'silver' : '';
    this.root.querySelector('.top')!.innerHTML = `<b class="badge ${rankCls}" data-a="tab|guild">${gd.badge}团</b><button class="quest" data-a="${q.go}">${q.text}</button><span class="gold">${s.gold}</span><button class="ico" data-a="mute" aria-label="声音开关">${isMuted() ? '静音' : '声音'}</button>`;
    const tabs: [Tab, string][] = [['world', '大地图'], ['craft', '打造'], ['guild', '公会'], ['home', '铺子'], ['store', '仓库']];
    this.root.querySelector('.nav')!.innerHTML = tabs.map(([t, n]) => `<button data-a="tab|${t}" class="${t === this.tab ? 'on' : ''}">${n}</button>`).join('');
  }

  render() {
    this.f.ensureOrders();
    this.renderTopAndNav();

    if (this.tab === 'world') {
      if (this.screen.dataset.tab !== 'world') {
        this.screen.innerHTML = '';
        this.screen.dataset.tab = 'world';
        if (!this.worldView) {
          this.worldView = new WorldView(this.screen, this.worldSim, {
            onOpenCraft: (heroId, kind) => {
              this.hero = heroId;
              if (kind && this.f.kindOpen(kind)) this.kind = kind;
              this.tab = 'craft';
              this.cells = [];
              this.render();
            },
            onOpenGuild: () => { this.tab = 'guild'; this.render(); },
            onOpenShopSheet: op => this.openOutpostShop(op),
            onOpenQuestSheet: op => this.openQuestSheet(op),
            onOpenMapModal: () => this.openWorldMapModal(),
            onCommit: () => this.saveOnly(),
            onToast: msg => this.toast(msg),
          });
        } else {
          this.screen.append(this.worldView.root);
        }
      }
      this.worldView!.start();
      return;
    }

    this.worldView?.stop();
    const keep = this.screen.scrollTop, same = this.screen.dataset.tab === this.tab;
    const inner = this.screen.querySelector('.boxes')?.scrollTop ?? 0;
    this.screen.dataset.tab = this.tab;
    this.screen.innerHTML = {
      craft: () => this.craft(),
      guild: () => this.guild(),
      home: () => this.home(),
      store: () => this.store(),
    }[this.tab]();
    this.screen.scrollTop = same ? keep : 0;
    this.slide = false;
    this.shown = this.cells.length;
    const bx = this.screen.querySelector('.boxes');
    if (bx && same) bx.scrollTop = inner;
  }

  // ---------- 大地图弹层：生态全图 & 快驿马车传送 / 据点商贩 / 村落委托 ----------
  private openWorldMapModal() {
    const f = this.f, s = f.s;
    const curZ = this.worldSim.zoneAt(this.worldSim.leader.x, this.worldSim.leader.y);
    const rows = [...WORLD_ZONES].reverse().map(z => {
      const op = OUTPOSTS.find(o => o.zoneId === z.id)!;
      const unlocked = s.outposts.includes(op.id);
      const isHere = curZ.id === z.id;
      const dropNames = z.drops.slice(0, 5).map(d => MAT[d.id]?.name ?? ADDITIVES.find(a => a.id === d.id)?.name ?? INLAYS.find(g => g.id === d.id)?.name ?? d.id).join('、');
      return `<li class="wm-zone ${isHere ? 'here' : ''}">
        <div>
          <b>${z.name} <em style="background:${z.theme}">${z.stars}</em> ${isHere ? '<u class="here-tag">当前所在</u>' : ''}</b>
          <small>据点：${op.name}（${op.npcName}）</small>
          <small>生态产出：${dropNames}</small>
        </div>
        ${unlocked
          ? `<button class="btn sm" data-a="teleport|${op.id}">🐎 快驿前往</button>`
          : `<em class="lock">徒步抵达解锁</em>`}
      </li>`;
    }).join('');
    this.sheet(`<h2>🗺️ 大陆五阶生态全图</h2><p class="hint">由南向北无缝连通，越往深处怪物层次越高、锻材星级越高。乘快驿马车会自动将随身战利品入库。</p><ul class="list">${rows}</ul>`, 'paper');
  }

  private openOutpostShop(op: OutpostDef) {
    const f = this.f, s = f.s;
    const bagNext = f.nextBagTier(), safeNext = f.nextSafeTier();
    const bagRows = op.id === 'capital' ? `
      <li><div><b>🎒 随身行囊扩容（当前 ${s.bagCap} 格）</b><small>单手可带更多野外战利品</small></div>
        ${bagNext ? `<button class="btn sm" data-a="upBag" ${s.gold < bagNext.price ? 'disabled' : ''}>扩至 ${bagNext.cap} 格 · ${bagNext.price}金</button>` : '<em class="ok">已满 20 格</em>'}</li>
      <li><div><b>🔒 贴身安全格扩容（当前 ${s.safeCap} 格）</b><small>锁在里面的珍宝力竭倒下也 100% 不掉</small></div>
        ${safeNext ? `<button class="btn sm" data-a="upSafe" ${s.gold < safeNext.price ? 'disabled' : ''}>扩至 ${safeNext.cap} 格 · ${safeNext.price}金</button>` : '<em class="ok">已满 3 格</em>'}</li>
    ` : '';
    const goodsHtml = op.goods.map((g, i) => {
      const ownedHandle = g.kind === 'handle' && s.handles.includes(g.id);
      const name = g.kind === 'mat' ? `${QUALITY[g.q ?? 1].name}${MAT[g.id].name} ×${g.count}`
        : g.kind === 'gem' ? `${INLAYS.find(x => x.id === g.id)!.name} ×${g.count}`
        : `${HANDLES.find(x => x.id === g.id)!.name}（永久解锁）`;
      const desc = g.kind === 'mat' ? `★${MAT[g.id].star} · ${MAT[g.id].desc}`
        : g.kind === 'gem' ? INLAYS.find(x => x.id === g.id)!.desc
        : HANDLES.find(x => x.id === g.id)!.desc;
      const ic = g.kind === 'mat' ? matIcon(g.id) : g.kind === 'gem' ? inlayIcon(g.id) : handleIcon(g.id);
      return `<li><i class="ic">${ic}</i><div><b>${name}</b><small>${desc}</small></div>
        ${ownedHandle ? '<em class="ok">已有</em>' : `<button class="btn sm" data-a="buyOp|${op.id}|${i}" ${s.gold < g.price ? 'disabled' : ''}>${g.price} 金</button>`}</li>`;
    }).join('');
    this.sheet(`<h2>🛒 ${op.name} · ${op.npcName}</h2><p class="hint">“${op.greeting}”（当前金币：<b>${s.gold}</b>）</p><ul class="list">${bagRows}${goodsHtml}</ul>`, 'paper');
  }

  private openQuestSheet(op: OutpostDef) {
    const s = this.f.s;
    const list = VILLAGE_QUESTS.filter(q => op.id === 'capital' || q.outpostId === op.id);
    const items = list.map(q => {
      const done = s.questsDone.includes(q.id);
      const prog = Math.min(q.need, s.questProg[q.id] ?? 0);
      const ready = !done && prog >= q.need;
      const opName = OUTPOSTS.find(o => o.id === q.outpostId)?.name ?? '';
      return `<li>
        <div>
          <b>${q.title} <small style="display:inline;color:#8a5620">[${opName}]</small></b>
          <small>${q.desc}（进度 ${prog}/${q.need}）</small>
          <small style="color:#8a3c12;font-weight:700">奖励：${q.gold} 金 · 公会声望 +${q.rep} · ${q.unlockNote}</small>
        </div>
        ${done ? '<em class="ok">已完成</em>' : ready ? `<button class="btn sm" data-a="claimQ|${q.id}">领奖</button>` : `<em class="lock">${prog}/${q.need}</em>`}
      </li>`;
    }).join('');
    this.sheet(`<h2>📜 村落与讨伐委托榜</h2><p class="hint">完成各村落委托可解锁新锻造工序、防具图纸并提升冒险者公会勋章！</p><ul class="list">${items}</ul>`, 'paper');
  }

  // ---------- 冒险者公会（卖剑给其他冒险队 + 晋升勋章 + 招募队友 + 小队配装） ----------
  private guild() {
    const f = this.f, s = f.s, gd = f.guildDef, nextG = f.nextGuildDef;
    const pctRep = nextG ? Math.min(100, Math.round((s.guildRep / nextG.needRep) * 100)) : 100;

    // 1. 其他冒险小队高价求购委托（消化玩家多余次级材料打出的装备！）
    const spareGears = s.items.filter(g => !f.wearer(g.uid));
    const orderRows = s.orders.map(ord => {
      const sq = RIVAL_SQUADS.find(r => r.id === ord.squadId) ?? RIVAL_SQUADS[0];
      const match = spareGears.find(g => g.kind === ord.kind && (MAT[g.main]?.star ?? 1) >= ord.minStar && g.grade >= ord.minGrade);
      return `<li>
        <div>
          <b>【${sq.name}】求购：★${ord.minStar}+ ${GRADES[ord.minGrade].name}以上${KINDS[ord.kind].name}</b>
          <small>${sq.leader}：“${sq.motto}”</small>
          <small style="color:#8a3c12;font-weight:700">报酬：${ord.gold} 金 + 公会声望 ${ord.rep}</small>
        </div>
        ${match
          ? `<button class="btn sm" data-a="deliver|${ord.id}|${match.uid}">交付(${esc(match.name)})</button>`
          : `<button class="btn sm dark" data-a="craftFor|${ord.kind}|${this.hero}">去打一件</button>`}
      </li>`;
    }).join('');

    // 2. 招募新冒险队友
    const recruitRows = RECRUITS.filter(r => !s.heroes.some(h => h.id === r.heroId)).map(r => {
      const hd = this.heroDef(r.heroId);
      const rankOk = s.guildRank >= r.needRank;
      return `<li>
        <div class="ic">${heroSvg(r.heroId)}</div>
        <div><b>招募【${hd.name}】</b><small>${r.desc}</small></div>
        ${!rankOk ? `<em class="lock">需${GUILD_RANKS[r.needRank].badge}勋章</em>` : `<button class="btn sm" data-a="recruit|${r.heroId}" ${s.gold < r.price ? 'disabled' : ''}>${r.price} 金招募</button>`}
      </li>`;
    }).join('');

    // 3. 在队成员面板
    const squadCards = s.heroes.map(h => {
      const d = this.heroDef(h.id), w = this.worn(h.id), aw = (w.chest?.weight ?? 0) + (w.helmet?.weight ?? 0), need = h.level * LEVEL.exp;
      const spd = attackSpeed(d, w.weapon), mv = Math.round(d.move * slowdown(aw, d.armor));
      const bonus = 1 + f.guildBonus;
      const slot = (k: Kind, g: Gear | null) => {
        const open = f.kindOpen(k) || !!g;
        return `<button class="slot" data-a="slotSheet|${h.id}|${k}" ${open ? '' : 'disabled'} style="${g ? `--gc:${GRADES[g.grade].color}` : ''}">${g ? `${gearIcon(g)}<b>${GRADES[g.grade].name}</b>` : `<span>${KINDS[k].name}</span><b>${open ? '空' : '做村落委托解锁'}</b>`}</button>`;
      };
      return `<article class="hero"><div class="fig">${heroSvg(h.id, w, this.burdenOf(h.id, w.weapon))}</div><div class="info"><h2>${d.name} <small>${h.level} 级</small></h2><p>${d.look}</p><i class="exp"><u style="width:${h.level >= LEVEL.max ? 100 : (h.exp / need) * 100}%"></u></i>
        <dl><dt>战力</dt><dd class="big">${w.weapon ? Math.round(might(d, w.weapon) * bonus) : 0}</dd><dt>气血</dt><dd>${Math.round(d.hp * (1 + LEVEL.hp * (h.level - 1)) * bonus)}</dd><dt>攻速</dt><dd>${spd.toFixed(1)}（${letter('speed', spd)}）</dd><dt>移速</dt><dd>${mv}</dd><dt>剑重</dt><dd class="${w.weapon && overweight(w.weapon.weight, d.power) ? 'bad' : ''}">${w.weapon?.weight ?? 0}/${d.power}</dd><dt>甲重</dt><dd class="${overweight(aw, d.armor) ? 'bad' : ''}">${aw}/${d.armor}</dd></dl></div>
        <div class="slots">${slot('sword', w.weapon)}${slot('chest', w.chest)}${slot('helmet', w.helmet)}</div></article>`;
    }).join('');

    return `<div class="squad">
      <section class="guild-banner">
        <div class="gb-top">
          <div><h2>🏛️ ${gd.name}</h2><small>当前特权：${gd.perk}</small></div>
          <span class="rep-num">声望 ${s.guildRep}${nextG ? ` / ${nextG.needRep}` : ' (满级)'}</span>
        </div>
        <i class="exp"><u style="width:${pctRep}%"></u></i>
        ${nextG ? `<small class="gb-next">下一阶【${nextG.name}】：${nextG.perk}（晋升奖 ${nextG.rewardGold} 金）</small>` : ''}
      </section>
      <h3 class="sec-t">其他冒险团求购榜（用多余材料打剑卖钱涨声望）</h3>
      <ul class="list">${orderRows}</ul>
      ${recruitRows ? `<h3 class="sec-t">公会人才招募</h3><ul class="list">${recruitRows}</ul>` : ''}
      <h3 class="sec-t">我方出战小队</h3>
      ${squadCards}
    </div>`;
  }

  // ---------- 铺子（工坊设备、随身行囊扩容、量产线、废料桶试炼） ----------
  private home() {
    const f = this.f, s = f.s;
    const heroes = s.heroes.slice(0, 2).map((h, i) => `<div class="hs h${i}">${heroSvg(h.id, this.worn(h.id), this.burdenOf(h.id, this.worn(h.id).weapon))}</div>`).join('');
    const bagNext = f.nextBagTier(), safeNext = f.nextSafeTier();
    const bagUp = `
      <li><div><b>🎒 随身背包格子（当前 ${s.bagCap} 格）</b><small>大地图单手搜刮可装更多战利品</small></div>
        ${bagNext ? `<button class="btn sm" data-a="upBag" ${s.gold < bagNext.price ? 'disabled' : ''}>${bagNext.price} 金</button>` : '<em class="ok">已满 20 格</em>'}</li>
      <li><div><b>🔒 贴身安全格（当前 ${s.safeCap} 格）</b><small>锁住稀有矿与神装，野外倒下绝不掉落</small></div>
        ${safeNext ? `<button class="btn sm" data-a="upSafe" ${s.gold < safeNext.price ? 'disabled' : ''}>${safeNext.price} 金</button>` : '<em class="ok">已满 3 格</em>'}</li>
    `;

    // 渐进展示设备：已买或已有进展或至少解锁淬火后再展开全部，减少新手首屏压迫感
    const showAllMachines = s.crafted >= 1 || f.has(1);
    const machines = showAllMachines ? MACHINES.map(m => {
      const st = f.machineState(m.step);
      return `<li><div><b>${m.name}${st.level ? ` ${'★'.repeat(st.level)}` : ''}</b><small>代替“${STEPS[m.step].name}”，稳定 ${st.level ? st.score : MACHINE_SCORE[1]} 分</small></div>${st.lock ? `<em class="lock">${st.lock}</em>` : `<button class="btn sm" data-a="machine|${m.step}" ${s.gold < st.price ? 'disabled' : ''}>${st.price} 金</button>`}</li>`;
    }).join('') : `<li><div><b>自动化锻造设备</b><small>先亲手给大石打完第一把剑后开放查看</small></div><em class="lock">待开炉</em></li>`;

    const line = s.line
      ? `<li><div><b>量产线</b><small>每 ${LINE.seconds} 秒出一把${GRADES[f.lineGrade].name}，柜台 ${s.lineStock}/${LINE.cap}</small></div><button class="btn sm" data-a="collect" ${s.lineStock ? '' : 'disabled'}>收 ${s.lineStock * LINE.gold[f.lineGrade]} 金</button></li>`
      : showAllMachines ? `<li><div><b>量产线</b><small>机器自动打制式剑，卖给路过冒险者</small></div>${f.lineReady ? `<button class="btn sm" data-a="line" ${s.gold < LINE.price ? 'disabled' : ''}>${LINE.price} 金</button>` : '<em class="lock">先买齐四台机器</em>'}</li>` : '';

    const handles = HANDLES.slice(1).map(h => `<li><i class="ic">${handleIcon(h.id)}</i><div><b>${h.name}</b><small>${h.desc}，买一次一直能用</small></div>${s.handles.includes(h.id) ? '<em class="ok">已有</em>' : `<button class="btn sm" data-a="handleFreeBuy|${h.id}" ${s.gold < h.price ? 'disabled' : ''}>${h.price} 金</button>`}</li>`).join('');
    const slot = `<li><div><b>添加槽</b><small>往锅里丢怪物掉的小东西，只有好效果</small></div>${s.addSlots ? '<em class="ok">已装</em>' : `<button class="btn sm" data-a="slotFreeBuy" ${s.gold < ADD_SLOT_PRICE ? 'disabled' : ''}>${ADD_SLOT_PRICE} 金</button>`}</li>`;

    return `<div class="scene">${townSvg(true)}<div class="crew">${heroes}</div><button class="bucket" data-a="bucketInfo"><b>废料桶</b>${s.scrap}</button><button class="btn big" data-a="tab|craft">开炉打造</button></div>
      <div class="board"><h3>行囊扩容</h3><ul class="list">${bagUp}</ul><h3>工坊设备</h3><ul class="list">${machines}${line}${slot}</ul><h3>武器手柄</h3><ul class="list">${handles}</ul><button class="link" data-a="reset">重新开始</button></div>`;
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
    const kinds = (Object.keys(KINDS) as Kind[]).map(k => {
      const open = f.kindOpen(k);
      return `<button data-a="kind|${k}" class="plaque ${k === this.kind ? 'on' : ''}" ${open ? '' : 'disabled'}>${KINDS[k].name}${open ? '' : `<small>${k === 'chest' ? '断桥委托解锁' : '灰烬委托解锁'}</small>`}</button>`;
    }).join('');
    const who = s.heroes.map(x => `<button data-a="who|${x.id}" class="chip ${x.id === this.hero ? 'on' : ''}">给${this.heroDef(x.id).name}</button>`).join('');
    const slots = Array.from({ length: this.need }, (_, i) => {
      const c = this.cells[i];
      return c ? `<button class="cell ${i >= this.shown ? 'new' : ''}" data-a="uncell|${i}" style="--q:${QUALITY[c.q].color}" aria-label="取出${MAT[c.mat].name}">${matIcon(c.mat)}</button>` : '<span class="cell"></span>';
    }).join('');
    const state = !this.cells.length ? '点下方材料卡上的「填满」可一键入锅' : bur === 0 ? `${h.name}拿得很轻松` : bur === 1 ? `${h.name}有点吃力，${def ? '移速' : '攻速'} -${Math.round((1 - slow) * 100)}%` : `太重了，${h.name}${def ? '走不动' : '只能拖着走'}，${def ? '移速' : '攻速'} -${Math.round((1 - slow) * 100)}%`;
    const need = this.need;
    const prevOdds = this.cells.length ? f.oddsOf(this.spec(), undefined, 85) : null;
    const prevChips = prevOdds ? [
      ...(prevOdds.fail >= 0.005 ? [`<b style="color:#e05646">炸炉${oddsPct(prevOdds.fail)}</b>`] : []),
      ...prevOdds.grades.map((p, i) => (p >= 0.005 ? `<b style="color:${GRADES[i].color}">${GRADES[i].name}${oddsPct(p)}</b>` : '')).filter(Boolean),
    ].join(' ') : '';
    const oddsLine = prevOdds
      ? `<div class="odds-line"><span class="ceil" style="--gc:${GRADES[prevOdds.maxGrade].color}">上限：${GRADES[prevOdds.maxGrade].name}</span><span class="otips">${prevChips}</span>${s.forgePity ? `<em class="pity">保底+${s.forgePity}</em>` : s.crafted === 0 ? '<em class="pity">首炉必成</em>' : s.failStreak >= FORGE_ODDS.failStreakSafe ? '<em class="pity">下炉必成</em>' : ''}</div>`
      : `<div class="odds-line"><span class="otips">${f.steps('metal').length <= 3 ? '当前 3 步工序：最高精品（完成溪村与断桥委托可解锁淬火/开刃冲神器）' : f.steps('metal').length === 4 ? '已开 4 步：★1 最高精品，★2+ 最高神器' : '五步齐全：★1 可冲神器，★2~★5 稀有神材可冲传说！'}</span>${s.forgePity ? `<em class="pity">保底+${s.forgePity}</em>` : ''}</div>`;
    return `<div class="craft"><div class="plaques">${kinds}</div>
      <div class="bench"><div class="who">${who}</div><div class="fig">${heroSvg(this.hero, shown, def ? 0 : bur)}</div>
        <div class="pot"><div class="cells n${need}">${slots}</div>${s.addSlots ? `<button class="addslot" data-a="unadd">${this.adds[0] ? addIcon(this.adds[0]) : '添加槽'}</button>` : ''}</div>
        <div class="read"><div><span>基础${def ? '防御' : '攻击'}</span><b>${Math.round(base.power)}</b></div><div class="w b${bur}"><span>${def ? '防具总重' : '重量'}</span><b>${load}/${cap}</b><i><u style="width:${Math.min(100, (load / cap) * 100)}%"></u></i></div>${def ? '' : `<div><span>攻速</span><b>${this.cells.length ? (h.atkSpeed * slow).toFixed(1) : h.atkSpeed.toFixed(1)}</b></div>`}</div>
        <p class="state b${bur}">${state}</p>${oddsLine}</div>
      ${this.drawerHtml()}
      <div class="cta"><button class="btn dark" data-a="recipe" ${s.recipe[this.kind] ? '' : 'disabled'}>上次配方</button><button class="btn dark" data-a="clear" ${this.cells.length ? '' : 'disabled'}>清空</button><button class="btn go" data-a="forge" ${full ? '' : 'disabled'}>${full ? '开炉' : `还差 ${need - this.cells.length} 份`}</button></div></div>`;
  }

  private drawerHtml() {
    const f = this.f, s = f.s;
    const tabs: [Drawer, string][] = [['metal', '金属'], ['gem', '宝石'], ['beast', '兽材'], ['adds', '添加物']];
    let boxes = '', note = '';
    if (this.drawer === 'adds') {
      note = s.addSlots ? '第一次丢进去才知道有什么效果' : '添加槽可在「铺子」里购买开启';
      boxes = ADDITIVES.filter(a => (s.adds[a.id] ?? 0) > 0).map(a => `<div class="box"><button data-a="add|${a.id}" ${s.addSlots ? '' : 'disabled'}><i>${addIcon(a.id)}</i><b>${a.name}</b><small>${s.known.includes(a.id) ? a.desc : '效果未知'}</small><em>${s.adds[a.id] - this.adds.filter(x => x === a.id).length}</em></button></div>`).join('');
    } else {
      const route = this.drawer;
      note = route === 'metal' ? '高星级矿石基础攻击更高，点「填满」一键装锅' : route === 'gem' ? '一整块宝石雕成一把元素剑，不用烧火' : '6 块兽材拼成一件轻快高暴装备';
      if (route === 'gem' && this.kind !== 'sword') note = '宝石目前只能做剑';
      const mats = [...MATERIALS.filter(x => x.open && x.route === route)].sort((a, b) => b.star - a.star || b.power - a.power);
      for (const m of mats) for (let q = QUALITY.length - 1; q >= 0; q--) {
        const n = f.count(m.id, q) - this.used(m.id, q);
        if (n <= 0 && !this.used(m.id, q)) continue;
        const off = route === 'gem' && this.kind !== 'sword';
        boxes += `<div class="box" style="--q:${QUALITY[q].color}"><button data-a="cell|${m.id}|${q}" ${n > 0 && !off ? '' : 'disabled'}><i>${matIcon(m.id)}</i><b>★${m.star} ${m.name}</b><small class="q">${QUALITY[q].name}</small><em>${n}</em></button>${route !== 'gem' ? `<button class="fill" data-a="fill|${m.id}|${q}" ${n > 0 && !off ? '' : 'disabled'}>填满</button>` : ''}</div>`;
      }
    }
    return `<section class="drawer ${this.drawerOpen ? '' : 'shut'} ${this.slide ? 'slide' : ''}"><button class="pull" data-a="drawer" aria-label="拉开或合上抽屉"><span></span></button><div class="dtabs">${tabs.map(([t, n]) => `<button data-a="dtab|${t}" class="${t === this.drawer ? 'on' : ''}">${n}</button>`).join('')}</div><p>${note}</p><div class="boxes">${boxes || '<div class="empty">这一格还没有存货，去大地图搜刮并带回据点即可入库</div>'}</div></section>`;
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
        if (st === 'assemble' && spec.kind === 'sword' && !only && (f.s.handles.length > 1 || f.inlayOpen)) {
          const parts = await Promise.race([this.pickParts(box, spec), quitP]);
          if (!parts) return null;
          Object.assign(spec, parts);
        }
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
      const m = mainMaterial(spec.cells), special = st === 'heat' && (m.id === 'mithril' || m.id === 'starsilver') ? `${m.name}温区窄，小火慢慢来` : st === 'hammer' && m.charge ? `${m.name}要按住蓄力，重合时松手` : '';
      const d = document.createElement('div'); d.className = 'stepcard';
      d.innerHTML = `<h2>${STEPS[st].name}</h2><p>${STEPS[st].tip}</p><p class="af">${this.stepAffects(st, spec.kind)}${special ? `<br>${special}` : ''}</p>${first ? '<p class="soft">第一次会放慢，随便试，最低也算合格（85分起算“优秀”）</p>' : ''}<button class="btn" data-g="hand">${first ? '试一试' : '亲手做'}</button>${machine ? `<button class="btn dark" data-g="machine">交给机器（固定 ${MACHINE_SCORE[machine]} 分）</button>` : ''}`;
      box.append(d);
      d.onclick = e => { const g = (e.target as HTMLElement).dataset.g; if (g) { sfx.tap(); d.remove(); ok(g as 'hand' | 'machine'); } };
    });
  }
  private stepHelp(el: HTMLElement, st: Step) {
    el.querySelector('.tips')?.remove();
    const d = document.createElement('div'); d.className = 'tips';
    const how: Record<Step, string> = {
      heat: '按住屏幕，温度上升；松手，温度下降。让白色指针停在金色区，累计 3 秒就是满分。', hammer: '蓝色光圈缩到和白圈重合的瞬间点一下。重金属要先按住，重合时松手。', quench: '按住泡在水里，指针进金色区就松手。超过金色区会开裂。', grind: '按住磨刀石，沿着刃口来回拖。暗的地方多磨几下，10 秒内磨亮。',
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
          ${own ? `<p>晶石：这把剑自带${ELEMS[own].name}元素，不用镶</p>` : f.inlayOpen || Object.values(f.s.gems).some(v => v > 0) ? `<p>晶石（可以不镶）</p><div class="boxes"><div class="box ${inlay ? '' : 'sel'}"><button data-i=""><b>不镶</b></button></div>${INLAYS.filter(x => (f.s.gems[x.id] ?? 0) > 0).map(x => `<div class="box ${x.id === inlay ? 'sel' : ''}"><button data-i="${x.id}"><i>${inlayIcon(x.id)}</i><b>${x.name}</b><small>${x.desc}</small><em>${f.s.gems[x.id]}</em></button></div>`).join('')}</div>` : ''}<button class="btn" data-ok>装上</button>`;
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
    const out = this.f.forgeRoll(r.spec, r.byHand);
    if (!out) { this.toast('材料不够了'); return; }
    this.cells = []; this.adds = [];
    this.commit();
    if (!out.ok) {
      const next = await revealFail(this.root, {
        avg: out.avg, odds: out.odds, scrapGain: out.scrapGain, totalScrap: this.f.s.scrap,
        pityAfter: out.pityAfter, failStreak: this.f.s.failStreak,
        safeNext: this.f.s.failStreak >= FORGE_ODDS.failStreakSafe, charity: out.charity,
      });
      if (next === 'home') { this.tab = 'world'; this.commit(); }
      return;
    }
    await this.showGear(out.gear, hero, out.odds);
    if (news.length) this.toast(`图鉴 +1：${ADDITIVES.find(a => a.id === news[0])!.name}，${ADDITIVES.find(a => a.id === news[0])!.desc}`);
  }

  private async showGear(g: Gear, hero: string, odds?: ForgeOdds): Promise<void> {
    const w = this.worn(hero), cur = g.kind === 'sword' ? w.weapon : w[g.kind], prev = cur?.uid === g.uid ? null : cur;
    const btns = [
      { label: `给${this.heroDef(hero).name}装上并出城`, act: 'equipGo', main: true },
      { label: '放仓库（可去公会交单卖钱）', act: 'keep' },
    ];
    if (g.tight > 0) btns.splice(1, 0, { label: `${TIGHT[g.tight].name}，再拧紧`, act: 'tight' });
    const act = await reveal(this.root, g, prev, btns, odds);
    if (act === 'equipGo') {
      this.f.equip(hero, g.uid);
      this.worldSim.syncSquad();
      sfx.lock();
      this.tab = 'world';
    }
    if (act === 'tight') { const n = await this.doTight(g.uid); this.commit(); return this.showGear(n ?? g, hero); }
    this.commit();
  }

  private async doTight(uid: number) {
    const g = this.f.item(uid); if (!g || this.busy) return null;
    this.busy = true; const r = await this.runForge({ ...g }, ['assemble']); this.busy = false;
    return r ? this.f.retighten(uid, r.spec.scores.assemble!) : g;
  }

  private gearRow(g: Gear, btns: string, extra = '') {
    const star = MAT[g.main]?.star ?? 1;
    return `<li class="gear" style="--gc:${GRADES[g.grade].color}"><i>${gearIcon(g)}</i><div><b>★${star} ${esc(g.name)}</b> <em>${GRADES[g.grade].name}</em><small>${KINDS[g.kind].defense ? `防御 ${g.power}　格挡 ${pct(g.block)}${g.kind === 'helmet' ? '　暴击 -5%' : ''}` : `攻击 ${g.power}　暴击 ${pct(g.crit)}${g.elem ? `　${ELEMS[g.elem].name}×${g.elemMult}` : ''}`}<br>重 ${g.weight}　耐久 ${g.dur}　${TIGHT[g.tight].name}${extra}</small></div><span>${btns}</span></li>`;
  }

  // ---------- 仓库 ----------
  private store() {
    const f = this.f, s = f.s, t = this.storeTab;
    const tabs = ([['gear', '装备'], ['mats', '材料'], ['codex', '图鉴']] as const).map(([k, n]) => `<button data-a="stab|${k}" class="${k === t ? 'on' : ''}">${n}</button>`).join('');
    let body = '';
    if (t === 'gear') {
      const items = [...s.items].sort((a, b) => b.uid - a.uid);
      body = `<ul class="list gears">${items.map(g => {
        const w = f.wearer(g.uid);
        const tight = g.tight > 0 ? `<button class="btn sm dark" data-a="tight|${g.uid}">拧紧</button>` : '';
        return this.gearRow(g, w ? `<em class="ok">${this.heroDef(w.id).name}在用</em>${tight}` : `${tight}<button class="btn sm" data-a="sell|${g.uid}">卖 ${f.sellPrice(g)}金</button><button class="btn sm dark" data-a="scrap|${g.uid}">拆废料</button>`);
      }).join('') || '<li class="empty">还没有装备，去打造或在大地图爆装备吧</li>'}</ul>`;
    } else if (t === 'mats') {
      const mats = [...MATERIALS.filter(m => m.open)].sort((a, b) => b.star - a.star).flatMap(m => QUALITY.map((q, i) => ({ m, q, i, n: s.mats[matKey(m.id, i)] ?? 0 })).filter(x => x.n > 0).reverse());
      body = `<div class="boxes">${mats.map(x => `<div class="box" style="--q:${x.q.color}"><button disabled><i>${matIcon(x.m.id)}</i><b>★${x.m.star} ${x.m.name}</b><small class="q">${x.q.name}</small><em>${x.n}</em></button></div>`).join('')}${ADDITIVES.filter(a => s.adds[a.id]).map(a => `<div class="box"><button disabled><i>${addIcon(a.id)}</i><b>${a.name}</b><em>${s.adds[a.id]}</em></button></div>`).join('')}${INLAYS.filter(a => s.gems[a.id]).map(a => `<div class="box"><button disabled><i>${inlayIcon(a.id)}</i><b>${a.name}</b><em>${s.gems[a.id]}</em></button></div>`).join('') || (!mats.length ? '<div class="empty">仓库暂无材料，去大地图搜刮回城自动入库</div>' : '')}</div>`;
    } else {
      body = [1, 2, 3, 4, 5].map(star => `<h3>${'★'.repeat(star)} ${['', '普通生态', '稀有生态', '珍贵生态', '史诗生态', '传说神材'][star]}</h3><div class="boxes">${MATERIALS.filter(m => m.star === star).map(m => {
        const k = m.open && s.seen.includes(m.id);
        return `<div class="box ${k ? '' : 'dim'}"><button disabled><i>${matIcon(m.id, !k)}</i><b>${k ? m.name : `${m.name}（未获）`}</b><small>${m.desc}</small></button></div>`;
      }).join('')}</div>`).join('')
        + `<h3>怪物特殊添加物</h3><div class="boxes">${ADDITIVES.map(a => { const k = s.known.includes(a.id); return `<div class="box ${k ? '' : 'dim'}"><button disabled><i>${addIcon(a.id)}</i><b>${k || s.adds[a.id] !== undefined ? a.name : '？？？'}</b><small>${k ? a.desc : '丢进锅里试试'}</small></button></div>`; }).join('')}</div>`;
    }
    return `<div class="store"><div class="dtabs">${tabs}</div>${body}</div>`;
  }

  // ---------- 废品大炮防卫小游戏入口（由铺子废料桶随时进入赚外快） ----------
  private playScrapCannon() {
    this.close();
    const el = document.createElement('div'); el.className = 'fight';
    el.innerHTML = `<div class="fhud"><b>断桥废品大炮试炼（自带废铁 ${this.f.s.scrap} 份）</b><button class="btn sm dark" data-x>返回</button></div><p class="fintro">按住往后拉瞄准，松手把攒的废铁轰出去！</p>`;
    this.root.append(el);
    const end = () => { this.battle?.destroy(); this.battle = null; };
    el.querySelector('[data-x]')!.addEventListener('click', () => { end(); el.remove(); this.render(); });
    this.battle = playCannon(el, this.f.s.scrap, this.f.s.losses[4] ?? 0, (won, c) => {
      end();
      if (won) {
        this.f.s.scrap = Math.max(0, this.f.s.scrap - c.ownUsed);
        this.f.s.gold += 140;
        const prom = this.f.addRep(40);
        saveGame(this.f.s);
        sfx.win();
        this.toast(`大炮守桥大胜！赏金 +140 金，声望 +40${prom ? `，晋升【${prom.name}】！` : ''}`);
      } else {
        this.f.lose(4);
        saveGame(this.f.s);
        sfx.lose();
        this.toast('城门被冲破了，下次多攒点废料再来！');
      }
      el.remove();
      this.render();
    });
  }

  // ---------- 点击事件分发 ----------
  private actions: Record<string, (...a: never[]) => void> = {
    tab: (t: Tab) => { this.slide = true; this.tab = t; sfx.tap(); this.close(); this.render(); },
    mute: () => { toggleMute(); this.renderTopAndNav(); },
    close: () => { this.close(); },
    craftFor: (k: Kind, h: string) => { this.tab = 'craft'; if (this.f.kindOpen(k)) this.kind = k; this.hero = h; this.cells = []; sfx.tap(); this.close(); this.render(); },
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
    handleFreeBuy: (id: string) => {
      const h = HANDLES.find(x => x.id === id);
      if (h && !this.f.s.handles.includes(id) && this.f.s.gold >= h.price) {
        this.f.s.gold -= h.price; this.f.s.handles.push(id); sfx.coin(); this.commit();
      }
    },
    slotFreeBuy: () => {
      if (!this.f.s.addSlots && this.f.s.gold >= ADD_SLOT_PRICE) {
        this.f.s.gold -= ADD_SLOT_PRICE; this.f.s.addSlots = 1; sfx.lock(); this.commit();
      }
    },
    line: () => { if (this.f.buyLine()) sfx.win(); this.commit(); },
    collect: () => { const n = this.f.collect(); if (n) { sfx.coin(); this.toast(`收到 ${n} 金`); } this.commit(); },

    // 大地图、快驿、商贩、委托与公会动作
    teleport: (opId: string) => {
      if (this.worldSim.teleportTo(opId)) {
        const op = OUTPOSTS.find(o => o.id === opId)!;
        sfx.lock();
        this.close();
        this.tab = 'world';
        this.toast(`🐎 已抵达【${op.name}】，随身物资已安全入库！`);
        this.worldView?.refreshDeck();
        this.commit();
      }
    },
    upBag: () => {
      if (this.f.upgradeBag()) {
        sfx.coin();
        this.toast(`🎒 随身背包已扩充至 ${this.f.s.bagCap} 格！`);
        this.worldView?.refreshDeck();
        if (this.layer.innerHTML) this.openOutpostShop(OUTPOSTS[0]);
        this.commit();
      }
    },
    upSafe: () => {
      if (this.f.upgradeSafe()) {
        sfx.lock();
        this.toast(`🔒 贴身安全格已扩充至 ${this.f.s.safeCap} 格！`);
        this.worldView?.refreshDeck();
        if (this.layer.innerHTML) this.openOutpostShop(OUTPOSTS[0]);
        this.commit();
      }
    },
    buyOp: (opId: string, idx: string) => {
      const op = OUTPOSTS.find(o => o.id === opId);
      if (op && this.f.buyOutpostGood(opId, +idx)) {
        sfx.coin();
        this.toast('购买成功，已存入工坊仓库！');
        this.openOutpostShop(op);
        this.commit();
      }
    },
    questSheet: (opId: string) => {
      const op = OUTPOSTS.find(o => o.id === opId) ?? OUTPOSTS[0];
      sfx.tap();
      this.openQuestSheet(op);
    },
    claimQ: (qId: string) => {
      const res = this.f.claimQuest(qId);
      if (res) {
        sfx.win();
        this.worldSim.syncSquad();
        this.toast(res.promoted ? `🎉 领奖并晋升【${res.promoted.name}】！奖励 ${res.promoted.rewardGold} 金` : `✅ 完成委托：+${res.quest.gold} 金 · ${res.quest.unlockNote}`);
        const op = OUTPOSTS.find(o => o.id === res.quest.outpostId) ?? OUTPOSTS[0];
        this.openQuestSheet(op);
        this.commit();
      }
    },
    deliver: (orderId: string, gearUid: string) => {
      const res = this.f.fulfillOrder(+orderId, +gearUid);
      if (res) {
        sfx.coin();
        this.worldSim.syncSquad();
        this.toast(res.promoted ? `🎖️ 交付成功并晋升【${res.promoted.name}】！获 ${res.gold + res.promoted.rewardGold} 金` : `💰 交付委托：+${res.gold} 金 · 公会声望 +${res.rep}`);
        this.commit();
      }
    },
    recruit: (heroId: string) => {
      if (this.f.recruitHero(heroId)) {
        sfx.win();
        this.worldSim.syncSquad(this.worldSim.leader.x, this.worldSim.leader.y, true);
        this.toast(`🎉 【${this.heroDef(heroId).name}】已加入你的冒险小队，将在大地图并肩作战！`);
        this.commit();
      }
    },
    bucketInfo: () => {
      this.sheet(`<h2>♻️ 工坊废料桶（现存 ${this.f.s.scrap} 份）</h2><p class="hint">炸炉的废胚、野外力竭折损的材料，或从背包/仓库拆解的旧装备都会变成废铁攒进桶里。你可以随时拉去断桥用【废品大炮】轰击怪潮赚取 140 金赏金与 40 公会声望！</p><button class="btn big" data-a="cannonGo">🔥 开启废品大炮守桥战</button><button class="btn big dark" data-a="close">关闭</button>`, 'paper');
    },
    cannonGo: () => { this.playScrapCannon(); },

    slotSheet: (h: string, k: Kind) => {
      const d = this.heroDef(h), list = this.f.s.items.filter(g => g.kind === k).sort((a, b) => might(d, b) - might(d, a));
      this.sheet(`<h2>给${d.name}选${KINDS[k].name}</h2><ul class="list gears">${list.map(g => { const w = this.f.wearer(g.uid), o = k === 'sword' ? overweight(g.weight, d.power) : 0; return this.gearRow(g, w?.id === h ? '<em class="ok">在用</em>' : `<button class="btn sm" data-a="wear|${h}|${g.uid}">装上</button>`, `<br>给${d.name}用：${k === 'sword' ? `战力 ${might(d, g)}` : `防护 ${might(d, g)}`}${o ? `，太重，攻速 -${Math.round((1 - slowdown(g.weight, d.power)) * 100)}%` : ''}${w && w.id !== h ? `　${this.heroDef(w.id).name}在用` : ''}`); }).join('') || '<li class="empty">仓库里没有，去打一件</li>'}</ul><button class="btn big" data-a="craftFor|${k}|${h}">打造新的</button>`);
      sfx.drawer();
    },
    wear: (h: string, uid: string) => {
      this.f.equip(h, +uid);
      this.worldSim.syncSquad();
      this.worldView?.refreshDeck();
      sfx.lock();
      this.close();
      this.commit();
    },
    stab: (t: 'gear' | 'mats' | 'codex') => { this.storeTab = t; sfx.drawer(); this.render(); },
    sell: (uid: string) => { if (this.f.sell(+uid)) sfx.coin(); this.commit(); },
    scrap: (uid: string) => { if (this.f.scrapIt(+uid)) { sfx.boom(); this.toast('已拆进废料桶 +3，可在铺子开废品大炮赚赏金'); } this.commit(); },
    tight: (uid: string) => { void this.doTight(+uid).then(g => { if (g) { this.worldSim.syncSquad(); this.toast(`现在是“${TIGHT[g.tight].name}”`); } this.commit(); }); },
    reset: () => { this.sheet('<h2>重新开始？</h2><p class="hint">现在的进度会全部清空</p><button class="btn big" data-a="resetYes">清空重来</button><button class="btn big dark" data-a="close">算了</button>'); },
    resetYes: () => {
      clearGame();
      this.f.s = newSave();
      this.worldView?.destroy();
      this.worldView = null;
      this.worldSim.syncSquad(1100, 3350, true);
      this.cells = []; this.adds = []; this.hero = 'dashi'; this.kind = 'sword'; this.tab = 'world';
      this.close(); this.commit();
    },
  };
}
