import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import * as C from '../docs/collab/gemini/world/src/craft-rules.js';
import { BRAN_FIRST_ORDER, ORDER_SLIPS, expandRecipeToSlots } from '../docs/collab/gemini/world/src/forge-data.js';
import { computeBilletMetrics } from '../docs/collab/gemini/world/src/forge-rules.js';
import { commitForgedSword } from '../docs/collab/gemini/world/src/forge-tx.js';
import { closeEpilogue, commissionMetrics, finishCommissionSword, saveCommissionCraft, startCommission } from '../docs/collab/gemini/world/src/bran-commission.js';
import { finishMaevePatrolSword, patrolSupplyMetrics, patrolSupplySpec, saveMaevePatrolCraft, startMaevePatrolSupply } from '../docs/collab/gemini/world/src/patrol-supply.js';
import { WORLD_STORAGE_KEY, getWorldState, loadWorldState, mutateWorld } from '../docs/collab/gemini/world/src/state.js';

function createFakeDom(width = 320, height = 568) {
  function makeClassList(node) {
    const set = new Set();
    return {
      add: (...cs) => cs.forEach((c) => c && set.add(c)),
      remove: (...cs) => cs.forEach((c) => set.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) { if (set.has(c)) set.delete(c); else set.add(c); }
        else if (force) set.add(c); else set.delete(c);
      },
      contains: (c) => set.has(c),
      _set: set,
      toString: () => [...set].join(' '),
    };
  }
  function makeCtx() {
    return {
      fillStyle: '',
      imageSmoothingEnabled: false,
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: () => {},
      fillRect: () => {},
      drawImage: () => {},
      setTransform: () => {},
    };
  }
  function makeEl(tag, id = '', cls = '') {
    const el = {
      tagName: tag.toUpperCase(),
      id,
      children: [],
      parentNode: null,
      dataset: {},
      style: { setProperty: () => {} },
      attrs: {},
      hidden: false,
      disabled: false,
      textContent: '',
      clientWidth: width,
      clientHeight: height,
      offsetWidth: width,
      width: 64,
      height: 64,
      classList: makeClassList(),
      setAttribute(k, v) {
        this.attrs[k] = String(v);
        if (k === 'id') this.id = String(v);
        if (k === 'class') this.className = String(v);
      },
      getAttribute(k) { return this.attrs[k] ?? null; },
      getBoundingClientRect() {
        if (this.classList.contains('fb-gap')) return { left: 0, top: 120, right: width, bottom: height - 110, width, height: Math.max(120, height - 230) };
        if (this.classList.contains('fb-side')) return { left: 0, top: 0, right: width, bottom: height, width, height };
        return { left: 0, top: 0, right: width, bottom: height, width, height };
      },
      getContext: () => makeCtx(),
      append(...nodes) {
        for (const n of nodes) {
          if (!n || typeof n === 'string') continue;
          n.parentNode = this;
          this.children.push(n);
        }
      },
      prepend(...nodes) {
        for (const n of [...nodes].reverse()) {
          if (!n || typeof n === 'string') continue;
          n.parentNode = this;
          this.children.unshift(n);
        }
      },
      replaceChildren(...nodes) {
        this.children.forEach((c) => { c.parentNode = null; });
        this.children = [];
        this.append(...nodes);
      },
      remove() {
        if (!this.parentNode) return;
        const idx = this.parentNode.children.indexOf(this);
        if (idx >= 0) this.parentNode.children.splice(idx, 1);
        this.parentNode = null;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const out = [];
        const parts = sel.trim().split(/\s+/);
        const matchOne = (node, token) => {
          if (token.startsWith('#')) return node.id === token.slice(1);
          if (token.startsWith('.')) return node.classList.contains(token.slice(1));
          return node.tagName.toLowerCase() === token.toLowerCase();
        };
        const walk = (node, ancestors) => {
          for (const ch of node.children) {
            if (parts.length === 1) {
              if (matchOne(ch, parts[0])) out.push(ch);
            } else if (matchOne(ch, parts[parts.length - 1])) {
              let idx = parts.length - 2;
              for (let a = ancestors.length - 1; a >= 0 && idx >= 0; a--) {
                if (matchOne(ancestors[a], parts[idx])) idx -= 1;
              }
              if (idx < 0) out.push(ch);
            }
            walk(ch, [...ancestors, ch]);
          }
        };
        walk(this, [this]);
        return out;
      },
    };
    Object.defineProperty(el, 'className', {
      get: () => el.classList.toString(),
      set: (v) => {
        el.classList._set.clear();
        String(v || '').split(/\s+/).filter(Boolean).forEach((c) => el.classList.add(c));
      },
    });
    let rawHtml = '';
    Object.defineProperty(el, 'innerHTML', {
      get: () => rawHtml,
      set: (html) => {
        rawHtml = String(html || '');
        if (rawHtml.includes('fb-cv')) {
          const cv = makeEl('canvas', '', 'fb-cv');
          const side = makeEl('div', '', 'fb-side');
          const top = makeEl('div', '', 'fb-top');
          const steps = makeEl('ol', '', 'fb-steps');
          for (let i = 0; i < 4; i++) steps.append(makeEl('li'));
          const tools = makeEl('div', '', 'fb-tools');
          if (rawHtml.includes('fb-skip')) tools.append(makeEl('button', '', 'fb-skip'));
          tools.append(makeEl('button', '', 'fb-snd'));
          if (rawHtml.includes('fb-exit')) tools.append(makeEl('button', '', 'fb-exit'));
          top.append(steps, tools);
          const talk = makeEl('div', '', 'fb-talk');
          const face = makeEl('canvas', '', 'fb-face');
          const paper = makeEl('div', '', 'fb-paper');
          paper.append(makeEl('b', '', 'fb-who'), makeEl('p', '', 'px-big'), makeEl('i', '', 'fb-next'));
          talk.append(face, paper);
          const gap = makeEl('div', '', 'fb-gap');
          const bar = makeEl('div', '', 'fb-bar');
          bar.append(makeEl('div', '', 'fb-need'), makeEl('div', '', 'fb-acts'));
          side.append(top, talk, gap, bar);
          const card = makeEl('div', '', 'fb-card');
          card.append(makeEl('b', '', 'px-big'), makeEl('span', '', 'px-big'));
          el.replaceChildren(cv, side, card);
        } else if (el.tagName === 'P') {
          el.replaceChildren(...[...rawHtml.matchAll(/<span[^>]*>/g)].map(() => makeEl('span', '', 'px-big')));
        }
      },
    });
    if (cls) el.className = cls;
    return el;
  }

  const root = makeEl('div', 'world-app');
  return {
    root,
    document: {
      getElementById: (id) => (id === 'world-app' ? root : null),
      createElement: (tag) => makeEl(tag),
    },
  };
}

function buildReadyToRivetCraft(metrics, profileId, handle, easy = false) {
  const c = C.newCraft({ metrics, profileId, seed: 104729, easy, luck: 0, handle });
  while (c.up.length) C.skim(c, 0);
  C.pour(c);
  for (let i = 0; i < 48 && C.fitOf(c) < 86; i++) {
    if (c.heat < 0.25) C.reheat(c);
    const d = c.w.map((v, k) => v - C.FORM[c.form].T[k]);
    const k = d.indexOf(Math.max(...d));
    C.strike(c, 30, C.SEG_AT[k] * C.lengthOf(c), d[k] > 5);
  }
  expect(C.quenchBlade(c)).toBe(true);
  const start = [...c.edge];
  for (let t = 0; t <= 1; t += 0.01) C.grindAt(c, t, start);
  C.startFit(c, metrics);
  for (const x of [0, 0, 0]) C.dropPart(c, x);
  return c;
}

let store;
let rafCb;
beforeEach(() => {
  const values = new Map();
  store = {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
    removeItem: (k) => values.delete(k),
  };
  const dom = createFakeDom(320, 568);
  rafCb = null;
  vi.stubGlobal('Image', class { decode() { return Promise.resolve(); } });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('document', dom.document);
  vi.stubGlobal('requestAnimationFrame', (cb) => { rafCb = cb; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('window', {
    localStorage: store,
    devicePixelRatio: 1,
    requestAnimationFrame: (cb) => { rafCb = cb; return 1; },
    cancelAnimationFrame: () => {},
  });
  store.removeItem(WORLD_STORAGE_KEY);
  loadWorldState();
});

afterEach(() => vi.unstubAllGlobals());

describe('bench finish button across dropped/slow frames (frames.py repro)', () => {
  test.each([
    ['bran', 'regular'],
    ['bran', 'skip60'],
    ['bran', 'skip61'],
    ['bran', 'lowFps'],
    ['bran', 'tabReturn'],
    ['regular', 'skip60'],
    ['regular', 'tabReturn'],
    ['maeve', 'skip60'],
    ['maeve', 'lowFps'],
    ['maeve', 'tabReturn'],
  ])('%s forge under %s schedule shows exactly one #fb-done button', async (kind, schedule) => {
    const { openBench } = await import('./forge/bench.js');
    let metrics;
    let craft;
    let order;
    let first = false;
    let client = null;
    let save;
    let commit;

    if (kind === 'bran') {
      startCommission();
      metrics = commissionMetrics();
      order = BRAN_FIRST_ORDER;
      first = true;
      client = { id: 'bran', name: '布兰' };
      craft = buildReadyToRivetCraft(metrics, order.profileId, order.preferredHandle, true);
      save = saveCommissionCraft;
      commit = (c) => {
        const r = finishCommissionSword(c);
        return r.ok ? { ...r, item: getWorldState().items[r.itemId] } : r;
      };
    } else if (kind === 'regular') {
      mutateWorld((st) => {
        st.smith.licensed = true;
        st.warehouseMaterials.iron = 20;
        st.warehouseMaterials.steel = 10;
      });
      metrics = computeBilletMetrics(expandRecipeToSlots({ iron: 8, steel: 2 }));
      order = ORDER_SLIPS.smallGuildBatch;
      craft = buildReadyToRivetCraft(metrics, 'light', 'wood', false);
      save = () => {};
      commit = (c) => commitForgedSword({
        opId: `reg-${schedule}`,
        metrics,
        technique: C.shapeOf(c, metrics),
        profileId: 'light',
        handleChoice: c.handle,
        look: C.lookOf(c),
        history: C.historyOf(c),
      });
    } else {
      // Maeve client-supplied patrol sword
      startCommission();
      const branC = buildReadyToRivetCraft(commissionMetrics(), BRAN_FIRST_ORDER.profileId, 'leather', true);
      expect(finishCommissionSword(branC).ok).toBe(true);
      mutateWorld((st) => {
        st.smith.licensed = true;
        for (const it of Object.values(st.items)) if (it.owner === 'warehouse') it.owner = 'sold:shop';
        st.warehouseMaterials.iron = 0;
        st.warehouseMaterials.steel = 0;
        st.bag.slots = Array(12).fill(null);
        st.chapter1.maeveDecision = 'guided_small_guild';
        st.social.smallGuild.smallOrderAccepted = true;
      });
      closeEpilogue();
      expect(startMaevePatrolSupply().ok).toBe(true);
      metrics = patrolSupplyMetrics();
      order = patrolSupplySpec();
      craft = buildReadyToRivetCraft(metrics, 'light', 'wood', false);
      save = saveMaevePatrolCraft;
      commit = (c) => finishMaevePatrolSword(c);
    }

    let doneCalls = 0;
    const handle = openBench({
      craft,
      metrics,
      order,
      client,
      first,
      opened: true,
      save,
      commit,
      done: () => { doneCalls += 1; },
    });
    const bench = handle.el.bench;
    const st = bench.stage;
    let now = 100;
    // Trigger final rivet tap and advance until mode === 'done'
    st.down({ x: 90, y: 60 });
    for (let k = 0; k < 80 && bench.mode !== 'done'; k++) rafCb(now += 16.667);
    expect(bench.mode).toBe('done');

    const initial = st.tick;
    for (let i = 0; i < 365 && st.tick - initial < 360; i++) {
      const age = st.tick - initial;
      let dt = 16.667;
      if (schedule === 'skip60' && age === 59) dt = 33.334;
      else if (schedule === 'skip61' && age === 60) dt = 33.334;
      else if (schedule === 'lowFps') dt = 55; // ~18fps (debt jumps 3 steps per frame!)
      else if (schedule === 'tabReturn' && age === 58) dt = 5000; // returning from background tab (debt clamps to 4 -> skips 59,60,61!)
      rafCb(now += dt);
    }

    const buttons = handle.el.querySelectorAll('#fb-done');
    expect(buttons.length, `${kind}/${schedule} buttons`).toBe(1);
    expect(handle.el.querySelectorAll('.fb-panel').length).toBe(1);
    // Rapid double-click on #fb-done must invoke done() strictly once!
    buttons[0].onclick();
    buttons[0].onclick();
    expect(doneCalls).toBe(1);
    handle.close();
  });
});
