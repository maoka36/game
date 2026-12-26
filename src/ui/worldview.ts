import {
  GRADES, HEROES, KINDS, Kind, MAT, OUTPOSTS, OutpostDef, QUALITY, VILLAGE_QUESTS, WORLD,
} from '../sim/data';
import { might } from '../sim/craft';
import { BagItem, SlotAddr, bagItemTitle } from '../sim/backpack';
import { Forge } from '../sim/state';
import { WorldSim } from '../sim/world';
import { addIcon, gearIcon, inlayIcon, matIcon } from './art';
import { WORLD_PROPS, drawAmbientNpc, drawAnimeHero, drawOutpostAuras, drawProp, drawWorldDrop, drawWorldEntity, getTerrainCanvas } from './anime';
import { sfx } from './sound';

export interface WorldCallbacks {
  onOpenCraft: (heroId: string, kind?: Kind) => void;
  onOpenGuild: () => void;
  onOpenShopSheet: (outpost: OutpostDef) => void;
  onOpenQuestSheet: (outpost: OutpostDef) => void;
  onOpenMapModal: () => void;
  onCommit: () => void;
  onToast: (msg: string) => void;
}

export class WorldView {
  readonly root = document.createElement('div');
  private cv: HTMLCanvasElement;
  private c: CanvasRenderingContext2D;
  private hudZone: HTMLElement;
  private hudCompass: HTMLElement;
  private ctxBar: HTMLElement;
  private deckHeroBar: HTMLElement;
  private deckBagWrap: HTMLElement;
  private joyKnob: HTMLElement;
  private ro: ResizeObserver;
  private raf = 0;
  private last = 0;
  private active = false;
  private selectedHero = 'dashi';
  private keys: Record<string, boolean> = {};
  private joy = { active: false, ox: 0, oy: 0, dx: 0, dy: 0 };
  private particles = Array.from({ length: 28 }, (_, i) => ({
    x: (i * 97) % 420, y: (i * 63) % 320, s: 1.5 + (i % 3), sp: 12 + (i % 5) * 5, ph: i * 0.8,
  }));

  constructor(host: HTMLElement, readonly sim: WorldSim, private cb: WorldCallbacks) {
    this.root.className = 'world-view';
    this.root.innerHTML = `
      <section class="world-stage">
        <canvas class="world-cv"></canvas>
        <div class="world-hud">
          <div class="wh-left">
            <b class="wh-zone"></b>
            <small class="wh-compass"></small>
          </div>
          <button class="wh-map" type="button">🗺️ 生态全图</button>
        </div>
        <div class="world-ctx"></div>
      </section>
      <section class="bag-deck">
        <div class="deck-equip"></div>
        <div class="deck-bag"></div>
        <div class="thumb-pad">
          <span class="tp-tip">单手按住下方任意处拖动走图 · 贴近自动站撸</span>
          <div class="tp-ring"><div class="tp-knob"></div></div>
        </div>
      </section>
    `;
    host.append(this.root);

    this.cv = this.root.querySelector('.world-cv')!;
    this.c = this.cv.getContext('2d')!;
    this.hudZone = this.root.querySelector('.wh-zone')!;
    this.hudCompass = this.root.querySelector('.wh-compass')!;
    this.ctxBar = this.root.querySelector('.world-ctx')!;
    this.deckHeroBar = this.root.querySelector('.deck-equip')!;
    this.deckBagWrap = this.root.querySelector('.deck-bag')!;
    this.joyKnob = this.root.querySelector('.tp-knob')!;

    if (!this.f.s.heroes.some(h => h.id === this.selectedHero)) {
      this.selectedHero = this.f.s.heroes[0]?.id ?? 'dashi';
    }

    this.root.querySelector('.wh-map')!.addEventListener('click', () => {
      sfx.tap();
      this.cb.onOpenMapModal();
    });

    this.ctxBar.addEventListener('click', e => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-ctx]');
      if (!btn) return;
      sfx.tap();
      const act = btn.dataset.ctx!;
      const op = this.sim.inSafeZone() ?? OUTPOSTS[0];
      if (act === 'craft') this.cb.onOpenCraft(this.selectedHero);
      else if (act === 'guild') this.cb.onOpenGuild();
      else if (act === 'shop') this.cb.onOpenShopSheet(op);
      else if (act === 'quest') this.cb.onOpenQuestSheet(op);
      else if (act === 'deposit') {
        const res = this.f.depositBag(false);
        const total = res.itemsMoved + res.gearsMoved;
        if (total > 0) {
          sfx.coin();
          this.cb.onToast(`已将 ${total} 件战利品存入王都大仓库！`);
          this.refreshDeck();
          this.cb.onCommit();
        } else {
          this.cb.onToast('随身普通背包目前是空的');
        }
      } else if (act === 'home') {
        this.sim.teleportTo('capital');
        sfx.lock();
        this.cb.onToast('乘快驿马车返回晨曦王都，气血与耐久已满！');
        this.refreshDeck();
        this.cb.onCommit();
      }
    });

    this.bindThumbJoystick(this.root.querySelector('.thumb-pad')!);
    this.bindThumbJoystick(this.cv);
    this.bindBagDragAndTap();
    this.bindKeyboard();

    const stage = this.root.querySelector<HTMLElement>('.world-stage')!;
    this.ro = new ResizeObserver(() => this.fitCanvas(stage));
    this.ro.observe(stage);
    this.fitCanvas(stage);
    this.refreshDeck();
    this.refreshHud(true);
  }

  private get f(): Forge { return this.sim.f; }

  start() {
    if (this.active) return;
    this.active = true;
    this.sim.syncSquad();
    this.refreshDeck();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.active = false;
    cancelAnimationFrame(this.raf);
    this.sim.moveX = 0;
    this.sim.moveY = 0;
  }

  destroy() {
    this.stop();
    this.ro.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.root.remove();
  }

  private fitCanvas(stage: HTMLElement) {
    const w = Math.max(300, stage.clientWidth);
    const h = Math.max(220, stage.clientHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cv.style.width = `${w}px`;
    this.cv.style.height = `${h}px`;
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
  }

  private onKeyDown = (e: KeyboardEvent) => { this.keys[e.key.toLowerCase()] = true; };
  private onKeyUp = (e: KeyboardEvent) => { this.keys[e.key.toLowerCase()] = false; };
  private bindKeyboard() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  /** 单手随处可拖摇杆（下半屏触控带 + 地图画布均支持单手按住直接拖走！） */
  private bindThumbJoystick(el: HTMLElement) {
    const maxR = 38;
    const update = (cx: number, cy: number) => {
      const vx = cx - this.joy.ox, vy = cy - this.joy.oy;
      const len = Math.hypot(vx, vy) || 1;
      const cl = Math.min(maxR, len);
      this.joy.dx = (vx / len) * (cl / maxR);
      this.joy.dy = (vy / len) * (cl / maxR);
      this.joyKnob.style.transform = `translate(${(this.joy.dx * 20).toFixed(1)}px, ${(this.joy.dy * 20).toFixed(1)}px)`;
    };
    el.addEventListener('pointerdown', e => {
      if ((e.target as HTMLElement).closest('button')) return;
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch { /* 兼容合成事件 */ }
      this.joy.active = true;
      this.joy.ox = e.clientX;
      this.joy.oy = e.clientY;
      update(e.clientX, e.clientY);
    });
    el.addEventListener('pointermove', e => {
      if (!this.joy.active) return;
      update(e.clientX, e.clientY);
    });
    const end = () => {
      if (!this.joy.active) return;
      this.joy.active = false;
      this.joy.dx = 0;
      this.joy.dy = 0;
      this.joyKnob.style.transform = 'translate(0px, 0px)';
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  /** 下半屏网格背包：单手手指拖拽（换格 / 拖进安全格 / 拖到角色槽穿戴 / 拖到右下卖拆）+ 轻点快捷操作 */
  private bindBagDragAndTap() {
    let dragFrom: SlotAddr | null = null;
    let startX = 0, startY = 0, dragging = false;
    let ghost: HTMLElement | null = null;

    const parseSlot = (el: HTMLElement | null): SlotAddr | null => {
      const box = el?.closest<HTMLElement>('[data-slot]');
      if (!box) return null;
      const [zone, idx] = box.dataset.slot!.split(':');
      return { zone: zone as 'bag' | 'safe', index: +idx };
    };

    this.root.querySelector<HTMLElement>('.bag-deck')!.addEventListener('pointerdown', (e: PointerEvent) => {
      const heroBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-pick-hero]');
      if (heroBtn) {
        this.selectedHero = heroBtn.dataset.pickHero!;
        sfx.tap();
        this.refreshDeck();
        return;
      }
      const eqBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-equip-kind]');
      if (eqBtn && !dragFrom) {
        const k = eqBtn.dataset.equipKind as Kind;
        this.cb.onOpenCraft(this.selectedHero, k);
        return;
      }

      const addr = parseSlot(e.target as HTMLElement);
      if (!addr) return;
      const item = this.f.slotItem(addr);
      if (!item) return;
      e.preventDefault();
      dragFrom = addr;
      startX = e.clientX;
      startY = e.clientY;
      dragging = false;
    });

    window.addEventListener('pointermove', e => {
      if (!dragFrom) return;
      if (!dragging && Math.hypot(e.clientX - startX, e.clientY - startY) > 8) {
        dragging = true;
        const it = this.f.slotItem(dragFrom);
        if (it) {
          ghost = document.createElement('div');
          ghost.className = 'bag-ghost';
          ghost.innerHTML = this.renderItemThumb(it);
          document.body.append(ghost);
        }
      }
      if (dragging && ghost) {
        ghost.style.left = `${e.clientX}px`;
        ghost.style.top = `${e.clientY}px`;
      }
    });

    const finishPointer = (e: PointerEvent) => {
      if (!dragFrom) return;
      const from = dragFrom;
      dragFrom = null;
      ghost?.remove();
      ghost = null;

      const it = this.f.slotItem(from);
      if (!it) return;

      if (!dragging) {
        // 单手轻点快捷逻辑：装备直接给当前选中角色穿上；材料一键移入/移出贴身安全格！
        if (it.type === 'gear') {
          const g = this.f.equipFromSlot(from, this.selectedHero);
          if (g) {
            sfx.lock();
            this.sim.syncSquad();
            this.cb.onToast(`已给${HEROES.find(h => h.id === this.selectedHero)!.name}换上【${GRADES[g.grade].name}·${g.name}】！`);
            this.refreshDeck();
            this.cb.onCommit();
          }
        } else if (from.zone === 'bag') {
          const emptySafe = Array.from({ length: this.f.s.safeCap }, (_, i) => i).find(i => !this.f.s.safe[i]) ?? 0;
          this.f.moveSlot(from, { zone: 'safe', index: emptySafe });
          sfx.lock();
          this.cb.onToast(`🔒 已锁入贴身安全格：${bagItemTitle(it)}`);
          this.refreshDeck();
          this.cb.onCommit();
        } else {
          const emptyBag = Array.from({ length: this.f.s.bagCap }, (_, i) => i).find(i => !this.f.s.bag[i]);
          if (emptyBag !== undefined) {
            this.f.moveSlot(from, { zone: 'bag', index: emptyBag });
            sfx.tap();
            this.refreshDeck();
            this.cb.onCommit();
          }
        }
        return;
      }

      // 拖拽落点判定
      const hit = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const toSlot = parseSlot(hit);
      const toEquip = hit?.closest<HTMLElement>('[data-equip-kind]');
      const toTrash = hit?.closest<HTMLElement>('[data-bag-dispose]');

      if (toEquip && it.type === 'gear') {
        const g = this.f.equipFromSlot(from, this.selectedHero);
        if (g) {
          sfx.lock();
          this.sim.syncSquad();
          this.cb.onToast(`穿戴成功：【${GRADES[g.grade].name}·${g.name}】`);
        }
      } else if (toTrash) {
        const inSafe = !!this.sim.inSafeZone();
        const res = this.f.disposeSlot(from, inSafe);
        if (res.gold > 0) { sfx.coin(); this.cb.onToast(`售出获得 +${res.gold} 金`); }
        else if (res.scrap > 0) { sfx.boom(); this.cb.onToast(`野外拆解：废料桶 +${res.scrap}`); }
      } else if (toSlot) {
        if (this.f.moveSlot(from, toSlot)) {
          sfx.drop();
          if (toSlot.zone === 'safe') this.cb.onToast('🔒 已放入贴身安全格（倒下不掉）');
        }
      }
      this.refreshDeck();
      this.cb.onCommit();
    };

    window.addEventListener('pointerup', finishPointer);
    window.addEventListener('pointercancel', e => finishPointer(e as PointerEvent));
  }

  private renderItemThumb(it: BagItem): string {
    if (it.type === 'gear' && it.gear) return gearIcon(it.gear);
    if (it.type === 'mat') return matIcon(it.id);
    if (it.type === 'add') return addIcon(it.id);
    return inlayIcon(it.id);
  }

  /** 刷新下半屏「小队装备槽 + 可拖拽网格背包 + 安全格 + 卖/拆格」 */
  refreshDeck() {
    const f = this.f, s = f.s;
    if (!s.heroes.some(h => h.id === this.selectedHero)) this.selectedHero = s.heroes[0].id;
    const hs = s.heroes.find(h => h.id === this.selectedHero)!;
    const hDef = HEROES.find(h => h.id === hs.id)!;

    // 1. 小队角色切换胶囊 + 当前角色三件装备槽
    const heroChips = s.heroes.map(h => {
      const d = HEROES.find(x => x.id === h.id)!;
      const w = f.item(h.sword);
      const m = w ? might(d, w) : 0;
      return `<button type="button" data-pick-hero="${h.id}" class="dk-hero ${h.id === this.selectedHero ? 'on' : ''}">
        <b>${d.name}</b><small>Lv.${h.level} · ⚔${m}</small>
      </button>`;
    }).join('');

    const eqSlot = (k: Kind) => {
      const g = f.item(hs[k]);
      return `<button type="button" data-equip-kind="${k}" class="dk-eq" style="${g ? `--gc:${GRADES[g.grade].color}` : ''}" title="点此去打造，或把背包装备拖过来穿上">
        ${g ? `<i>${gearIcon(g)}</i><em>${GRADES[g.grade].name}</em>` : `<span>${KINDS[k].name}</span><small>空</small>`}
      </button>`;
    };
    this.deckHeroBar.innerHTML = `<div class="dk-heroes">${heroChips}</div><div class="dk-eqs">${eqSlot('sword')}${eqSlot('chest')}${eqSlot('helmet')}</div>`;

    // 2. 随身网格背包 + 右侧金色安全格 + 快捷卖/拆格
    const curWorn = { sword: f.item(hs.sword), chest: f.item(hs.chest), helmet: f.item(hs.helmet) };
    const slotHtml = (zone: 'bag' | 'safe', idx: number, it: BagItem | null) => {
      if (!it) {
        return `<div class="bcell ${zone === 'safe' ? 'safe' : ''}" data-slot="${zone}:${idx}">${zone === 'safe' ? '<small class="smark">🔒安全</small>' : ''}</div>`;
      }
      const col = it.type === 'gear' ? GRADES[it.q]?.color ?? '#fff' : QUALITY[it.q]?.color ?? '#e0b050';
      const star = it.type === 'mat' ? MAT[it.id]?.star ?? 1 : it.type === 'gear' && it.gear ? MAT[it.gear.main]?.star ?? 1 : 2;
      let badge = it.count > 1 ? `×${it.count}` : '';
      let upTag = '';
      if (it.type === 'gear' && it.gear) {
        badge = `${it.gear.power}`;
        const old = curWorn[it.gear.kind];
        const diff = might(hDef, it.gear) - (old ? might(hDef, old) : 0);
        if (diff > 0) upTag = `<u class="up">▲</u>`;
      }
      return `<div class="bcell filled ${zone === 'safe' ? 'safe' : ''}" data-slot="${zone}:${idx}" style="--qc:${col}" title="${bagItemTitle(it)}（可拖拽或轻点）">
        <span class="st">${'★'.repeat(Math.min(3, star))}${star > 3 ? '+' : ''}</span>
        <i>${this.renderItemThumb(it)}</i>
        <b class="cnt">${badge}</b>
        ${upTag}
      </div>`;
    };

    const used = s.bag.slice(0, s.bagCap).filter(Boolean).length;
    const inSafe = !!this.sim.inSafeZone();
    const bagCells = Array.from({ length: s.bagCap }, (_, i) => slotHtml('bag', i, s.bag[i] ?? null)).join('');
    const safeCells = Array.from({ length: s.safeCap }, (_, i) => slotHtml('safe', i, s.safe[i] ?? null)).join('');

    this.deckBagWrap.innerHTML = `
      <div class="dk-head">
        <span>🎒 随身行囊 <b>${used}/${s.bagCap}</b> <small>（拖装备穿戴 · 拖珍宝进安全格）</small></span>
      </div>
      <div class="dk-grids">
        <div class="bag-grid c${s.bagCap > 12 ? 5 : 4}">${bagCells}</div>
        <div class="safe-col">
          ${safeCells}
          <div class="bcell trash" data-bag-dispose="1">
            <b>${inSafe ? '💰出售' : '♻️拆废铁'}</b>
            <small>拖入处理</small>
          </div>
        </div>
      </div>
    `;
  }

  private lastCtxKey = '';
  private refreshHud(force = false) {
    const L = this.sim.leader;
    const z = this.sim.zoneAt(L.x, L.y);
    this.hudZone.textContent = `${z.name} · ${z.stars}`;
    const { outpost, dist } = this.sim.nearestOutpost(L.x, L.y);
    const dx = outpost.x - L.x, dy = outpost.y - L.y;
    const arrow = dist < outpost.safeRadius ? '⛺ 据点安全区内'
      : `${Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? '↓' : '↑') : (dx > 0 ? '→' : '←')} ${outpost.name} ${Math.round(dist / 22)}m`;
    this.hudCompass.textContent = arrow;

    const safeOp = this.sim.inSafeZone(L.x, L.y);
    const readyQuests = safeOp
      ? VILLAGE_QUESTS.filter(q => (safeOp.id === 'capital' || q.outpostId === safeOp.id) && !this.f.s.questsDone.includes(q.id) && (this.f.s.questProg[q.id] ?? 0) >= q.need).length
      : 0;
    const activeQuests = safeOp
      ? VILLAGE_QUESTS.filter(q => (safeOp.id === 'capital' || q.outpostId === safeOp.id) && !this.f.s.questsDone.includes(q.id)).length
      : 0;
    const bagUsed = this.f.s.bag.slice(0, this.f.s.bagCap).filter(Boolean).length;

    const ctxKey = `${safeOp?.id ?? 'wild'}|${readyQuests}|${activeQuests}|${bagUsed}`;
    if (!force && ctxKey === this.lastCtxKey) return;
    this.lastCtxKey = ctxKey;

    if (!safeOp) {
      this.ctxBar.innerHTML = '';
      return;
    }
    if (safeOp.id === 'capital') {
      this.ctxBar.innerHTML = `
        <button type="button" data-ctx="craft" class="ctx-btn main">⚒️ 开炉锻刀</button>
        <button type="button" data-ctx="guild" class="ctx-btn">🏛️ 冒险公会</button>
        <button type="button" data-ctx="quest" class="ctx-btn ${readyQuests ? 'glow' : ''}">📜 委托${readyQuests ? `(${readyQuests}可领)` : ''}</button>
        <button type="button" data-ctx="shop" class="ctx-btn">🛒 商会</button>
      `;
    } else {
      this.ctxBar.innerHTML = `
        <button type="button" data-ctx="quest" class="ctx-btn main ${readyQuests ? 'glow' : ''}">📜 ${safeOp.name}委托${readyQuests ? `(可领奖!)` : activeQuests ? `(${activeQuests})` : ''}</button>
        <button type="button" data-ctx="shop" class="ctx-btn">🛒 商贩</button>
        ${bagUsed ? `<button type="button" data-ctx="deposit" class="ctx-btn">📦 入库(${bagUsed})</button>` : ''}
        <button type="button" data-ctx="home" class="ctx-btn">🐎 回王都</button>
      `;
    }
  }

  private loop = (now: number) => {
    if (!this.active) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;

    // 合成输入方向
    let mx = this.joy.dx, my = this.joy.dy;
    if (!this.joy.active) {
      mx = (this.keys['d'] || this.keys['arrowright'] ? 1 : 0) - (this.keys['a'] || this.keys['arrowleft'] ? 1 : 0);
      my = (this.keys['s'] || this.keys['arrowdown'] ? 1 : 0) - (this.keys['w'] || this.keys['arrowup'] ? 1 : 0);
      const l = Math.hypot(mx, my);
      if (l > 1) { mx /= l; my /= l; }
    }
    this.sim.moveX = mx;
    this.sim.moveY = my;

    this.sim.step(dt);

    // 消费世界事件：音效 + 实时刷新下半屏背包
    if (this.sim.events.length) {
      let needBagRefresh = false;
      for (const ev of this.sim.events) {
        if (ev.t === 'hit') { if (ev.crit) sfx.crit(); else sfx.slash(); }
        else if (ev.t === 'hurt') sfx.hurt();
        else if (ev.t === 'kill') { if (ev.boss) sfx.win(); else sfx.thud(2); }
        else if (ev.t === 'pickup') { if (ev.gear) sfx.grade(2); else sfx.coin(); needBagRefresh = true; }
        else if (ev.t === 'bagFull') sfx.no();
        else if (ev.t === 'deposit') { sfx.coin(); needBagRefresh = true; }
        else if (ev.t === 'defeat') { sfx.lose(); needBagRefresh = true; }
        else if (ev.t === 'outpost') { sfx.win(); needBagRefresh = true; }
        else if (ev.t === 'questReady') sfx.shing();
        else if (ev.t === 'levelUp') { sfx.win(); needBagRefresh = true; }
      }
      this.sim.events.length = 0;
      if (needBagRefresh) {
        this.refreshDeck();
        this.cb.onCommit();
      }
    }

    this.refreshHud();
    this.draw(dt);
    this.raf = requestAnimationFrame(this.loop);
  };

  private draw(dt: number) {
    const c = this.c;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const screenW = this.cv.width / dpr, screenH = this.cv.height / dpr;
    const zoom = 0.76; // 黄金2.5D微广角视野：同屏尽览铁匠铺、喷泉广场、冒险公会、绿树街灯与远方城门！
    const vw = screenW / zoom, vh = screenH / zoom;
    const L = this.sim.leader;
    const camX = Math.max(0, Math.min(WORLD.width - vw, L.x - vw / 2));
    const camY = Math.max(0, Math.min(WORLD.height - vh, L.y - vh / 2));

    c.save();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, screenW, screenH);

    c.save();
    c.scale(zoom, zoom);
    c.translate(-camX, -camY);

    // 1. 预烘焙赛璐珞动漫地表（只截取当前镜头窗口，极速 60fps！）
    const terrain = getTerrainCanvas();
    c.drawImage(terrain, camX, camY, vw, vh, camX, camY, vw, vh);

    // 2. 据点安全光环
    drawOutpostAuras(c, this.sim.time);

    // 3. Y 轴景深排序绘制（建筑、吉卜力树、掉落物、怪物、其他冒险团、主角小队）
    const drawList: { y: number; fn: () => void }[] = [];
    const pad = 110;
    const inView = (x: number, y: number, m = pad) => x >= camX - m && x <= camX + vw + m && y >= camY - m && y <= camY + vh + m;

    for (const p of WORLD_PROPS) {
      if (inView(p.x, p.y, 140)) drawList.push({ y: p.y, fn: () => drawProp(c, p, this.sim.time) });
    }
    for (const d of this.sim.drops) {
      if (inView(d.x, d.y, 40)) drawList.push({ y: d.y - 4, fn: () => drawWorldDrop(c, d, this.sim.time) });
    }
    for (const rv of this.sim.rivals) {
      if (inView(rv.x, rv.y, 40)) drawList.push({ y: rv.y, fn: () => drawAmbientNpc(c, rv, this.sim.time) });
    }
    const squadAtk = this.sim.units.reduce((a, u) => a + u.atk, 0);
    for (const e of this.sim.ents) {
      // 严控边缘裁切：防止画面外物体的铭牌半截露进边角
      if (!e.dead && inView(e.x, e.y, 16)) drawList.push({ y: e.y, fn: () => drawWorldEntity(c, e, squadAtk, this.sim.time) });
    }
    this.sim.units.forEach((u, idx) => {
      if (u.hp <= 0) return;
      const hs = this.f.s.heroes.find(h => h.id === u.id);
      const gear = {
        weapon: hs ? this.f.item(hs.sword) : null,
        chest: hs ? this.f.item(hs.chest) : null,
        helmet: hs ? this.f.item(hs.helmet) : null,
      };
      drawList.push({ y: u.y, fn: () => drawAnimeHero(c, u, idx === 0, gear, this.sim.time) });
    });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.fn();

    // 4. 战斗与战利品飘字
    for (const fl of this.sim.floats) {
      c.font = `${fl.big ? '800 15px' : '700 13px'} "PingFang SC","Microsoft YaHei",sans-serif`;
      c.textAlign = 'center';
      c.strokeStyle = 'rgba(22, 12, 8, 0.92)';
      c.lineWidth = 3.5;
      c.strokeText(fl.text, fl.x, fl.y);
      c.fillStyle = fl.color;
      c.fillText(fl.text, fl.x, fl.y);
    }

    c.restore();

    // 5. 动漫环境氛围光粒子（王都草甸金粉 / 矿洞青蓝萤火 / 裂谷火星）+ 柔和暖金电影感暗角
    const zone = this.sim.zoneAt(L.x, L.y);
    const pCol = zone.id === 'mine' ? 'rgba(130, 238, 255, 0.7)' : zone.id === 'volcano' ? 'rgba(255, 138, 55, 0.78)' : 'rgba(255, 242, 175, 0.55)';
    c.fillStyle = pCol;
    for (const pt of this.particles) {
      pt.y -= pt.sp * dt * (zone.id === 'volcano' ? 1.5 : 0.5);
      pt.x += Math.sin(this.sim.time * 1.5 + pt.ph) * 12 * dt;
      if (pt.y < 0) { pt.y = screenH; pt.x = (pt.x + 73) % screenW; }
      c.beginPath();
      c.arc(pt.x % screenW, pt.y % screenH, pt.s, 0, Math.PI * 2);
      c.fill();
    }

    // 电影感暖光晕边
    const sun = c.createLinearGradient(0, 0, screenW * 0.6, screenH * 0.5);
    sun.addColorStop(0, zone.id === 'volcano' ? 'rgba(255, 90, 30, 0.14)' : 'rgba(255, 230, 155, 0.16)');
    sun.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = sun;
    c.fillRect(0, 0, screenW, screenH);

    c.restore();
  }
}
