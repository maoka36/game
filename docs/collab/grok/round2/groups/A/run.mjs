#!/usr/bin/env node
import { join } from 'node:path';
import {
  ORDER_SLIPS, metricsFromCounts, evaluateCraftOrder, formedItem, consignPrice,
  START_STOCK, stockFits, HANDLES,
} from '../../lib/engine.mjs';
import {
  freshWorld, repairBran, repairBracer, takeSlip, returnSlip, forgeSword,
  deliver, consign, surplus, cashOk, extraOrdersVisible, beginnerAnvil, persistReload,
} from '../../lib/world.mjs';
import { writeJson, writeCsv, writeText, parseArgs } from '../../lib/io.mjs';
import { GROUPS, RESULTS, REPLAY } from '../../lib/paths.mjs';
import { round2 } from '../../lib/stats.mjs';

const START_RECIPES = [];
for (let steel = 0; steel <= 4; steel++) START_RECIPES.push({ iron: 10 - steel, steel });

function canForge(stock, counts) {
  return stockFits(stock, counts);
}

function applyForge(stock, counts) {
  const next = { ...stock };
  for (const [k, n] of Object.entries(counts)) next[k] = (next[k] || 0) - n;
  return next;
}

function orderUnlocks(flags) {
  const extra = flags.firstIron || flags.bran || flags.tookSlip || flags.leaDelivered || flags.smallAccepted;
  return {
    whiteFeather: !flags.wfDone,
    heavyBreaker: extra && !flags.hbDone,
    goldCollector: extra && !flags.goldDone,
    smallGuildBatch: extra && !flags.patrolDone,
    smallGuildDeposit: flags.patrolDone && !flags.depositDone,
    bigGuildCoop: flags.depositDone && !flags.bigDone && !flags.bigDeclined,
    beginnerAnvil: !flags.firstIron && !flags.bran && !flags.tookSlip,
  };
}

/** Enumerate reachable shop states for the first two furnaces / first three deals. */
function enumerateTwoFurnaces() {
  const start = {
    gold: 80,
    iron: 18,
    steel: 4,
    bran: false,
    bracer: false,
    firstIron: false,
    tookSlip: false,
    leaDelivered: false,
    wfDone: false,
    hbDone: false,
    goldDone: false,
    patrolDone: false,
    smallAccepted: false,
    depositDone: false,
    depositHeld: false,
    depositSeq: 0,
    refunds: 0,
    bigDone: false,
    bigDeclined: false,
    furnaces: 0,
    deals: 0,
    items: [],
    path: [],
  };

  const keyOf = (s) => JSON.stringify({
    gold: s.gold, iron: s.iron, steel: s.steel,
    bran: s.bran, bracer: s.bracer, firstIron: s.firstIron, tookSlip: s.tookSlip,
    wfDone: s.wfDone, hbDone: s.hbDone, goldDone: s.goldDone, patrolDone: s.patrolDone,
    depositDone: s.depositDone, depositHeld: s.depositHeld, refunds: Math.min(s.refunds, 2),
    bigDone: s.bigDone, furnaces: s.furnaces, deals: s.deals,
    items: s.items.map((it) => `${it.steel}${it.handle[0]}${it.dest}`).sort().join(','),
  });

  const seen = new Map();
  const queue = [start];
  seen.set(keyOf(start), start);
  const terminals = [];
  const stuck = [];
  let expanded = 0;
  const MAX = 80000;

  const push = (s) => {
    const k = keyOf(s);
    if (seen.has(k)) return;
    seen.set(k, s);
    queue.push(s);
  };

  while (queue.length && expanded < MAX) {
    const s = queue.shift();
    expanded += 1;
    const unlock = orderUnlocks(s);
    const stock = { iron: s.iron, steel: s.steel };

    if (s.furnaces >= 2 || s.deals >= 3) {
      terminals.push(s);
    }

    const canMakeAny = START_RECIPES.some((r) => canForge(stock, r) && !(unlock.beginnerAnvil && r.steel !== 0));
    const warehouseFree = s.items.filter((it) => it.dest === 'warehouse');
    const broke = s.iron + s.steel < 10 && warehouseFree.length === 0 && s.gold < 35 && !s.depositHeld;
    if (broke) stuck.push({ ...s, path: s.path, reason: 'no_billet_and_low_gold' });

    const clone = (patch, action) => ({
      ...s,
      items: s.items.map((it) => ({ ...it })),
      path: [...s.path, action],
      ...patch,
    });

    if (!s.bran) push(clone({ bran: true, gold: s.gold + 15 }, 'repairBran'));
    if (!s.bracer && (s.firstIron || s.bran)) push(clone({ bracer: true, gold: s.gold + 25 }, 'repairBracer'));

    if (!s.tookSlip && unlock.whiteFeather) {
      push(clone({ tookSlip: true }, 'takeSlip:whiteFeather'));
    }
    if (!s.tookSlip && unlock.smallGuildBatch) {
      push(clone({ tookSlip: true, smallAccepted: true }, 'takeSlip:smallGuildBatch'));
    }
    if (!s.tookSlip && unlock.heavyBreaker) {
      push(clone({ tookSlip: true }, 'takeSlip:heavyBreaker'));
    }

    if (s.furnaces < 2) {
      for (const rec of START_RECIPES) {
        if (!canForge(stock, rec)) continue;
        if (unlock.beginnerAnvil && rec.steel !== 0) continue;
        for (const handle of HANDLES) {
          const nextStock = applyForge(stock, rec);
          const item = { steel: rec.steel, iron: rec.iron, handle, dest: 'warehouse', grade: 1 };
          const ns = clone({
            iron: nextStock.iron,
            steel: nextStock.steel,
            firstIron: true,
            furnaces: s.furnaces + 1,
            items: [...s.items.map((it) => ({ ...it })), item],
          }, `forge:${rec.iron}i${rec.steel}s:${handle}`);
          push(ns);
        }
      }
    }

    for (let i = 0; i < s.items.length; i++) {
      const it = s.items[i];
      if (it.dest !== 'warehouse') continue;
      const metrics = metricsFromCounts({ iron: it.iron, steel: it.steel });
      const itemObj = formedItem(metrics, { handle: it.handle, grade: it.grade });

      const tryDeliver = (slipKey, flag) => {
        if (s[flag]) return;
        const order = ORDER_SLIPS[slipKey];
        if (slipKey === 'smallGuildDeposit' && !s.patrolDone) return;
        if (slipKey === 'bigGuildCoop' && !s.depositDone) return;
        if (slipKey !== 'whiteFeather' && slipKey !== 'smallGuildDeposit' && slipKey !== 'bigGuildCoop') {
          if (!unlock[slipKey] && !(slipKey === 'smallGuildBatch' && s.patrolDone === false && (s.firstIron || s.bran || s.tookSlip))) {
            if (!extraLike(s)) return;
          }
        }
        const ev = evaluateCraftOrder(order, itemObj);
        if (!ev.eligible) return;
        let paid = ev.total;
        let depositHeld = s.depositHeld;
        if (slipKey === 'smallGuildDeposit' && s.depositHeld) {
          paid = Math.max(0, ev.total - 35);
          depositHeld = false;
        }
        const items = s.items.map((x, idx) => idx === i ? { ...x, dest: `sold:${slipKey}` } : { ...x });
        const patch = {
          gold: s.gold + paid,
          deals: s.deals + 1,
          items,
          depositHeld,
          tookSlip: false,
        };
        if (slipKey === 'whiteFeather') { patch.wfDone = true; patch.leaDelivered = true; }
        if (slipKey === 'heavyBreaker') patch.hbDone = true;
        if (slipKey === 'smallGuildBatch') patch.patrolDone = true;
        if (slipKey === 'smallGuildDeposit') patch.depositDone = true;
        if (slipKey === 'bigGuildCoop') patch.bigDone = true;
        push(clone(patch, `deliver:${slipKey}:${it.steel}s:${it.handle}`));
      };

      if (!s.wfDone) tryDeliver('whiteFeather', 'wfDone');
      if (extraLike(s) && !s.hbDone) tryDeliver('heavyBreaker', 'hbDone');
      if (extraLike(s) && !s.patrolDone) tryDeliver('smallGuildBatch', 'patrolDone');
      if (s.patrolDone && !s.depositDone) tryDeliver('smallGuildDeposit', 'depositDone');
      if (s.depositDone && !s.bigDone) tryDeliver('bigGuildCoop', 'bigDone');

      const cprice = consignPrice(metrics.materialCost, it.grade);
      {
        const items = s.items.map((x, idx) => idx === i ? { ...x, dest: 'consigned' } : { ...x });
        push(clone({ gold: s.gold + cprice, deals: s.deals + 1, items }, `consign:${it.steel}s:g${it.grade}`));
      }
      {
        const items = s.items.map((x, idx) => idx === i ? { ...x, dest: 'sold:merchant' } : { ...x });
        push(clone({ gold: s.gold + 72, deals: s.deals + 1, items }, `surplus:${it.steel}s`));
      }
      {
        const items = s.items.map((x, idx) => idx === i ? { ...x, dest: 'equipped' } : { ...x });
        push(clone({ items }, `equip:${it.steel}s`));
      }
    }

    if (s.patrolDone && !s.depositDone && !s.depositHeld) {
      push(clone({ depositHeld: true, gold: s.gold + 35, depositSeq: s.depositSeq + 1, tookSlip: true }, 'takeDeposit'));
    }
    if (s.depositHeld && s.gold >= 35) {
      push(clone({ depositHeld: false, gold: s.gold - 35, refunds: s.refunds + 1, tookSlip: false }, 'refundDeposit'));
    }
  }

  const twoFurnace = [...seen.values()].filter((s) => s.furnaces === 2);
  const threeDeals = [...seen.values()].filter((s) => s.deals >= 3);
  const noMatNoGold = [...seen.values()].filter((s) => s.iron + s.steel < 10 && s.gold <= 0);

  const shortestStuck = stuck.sort((a, b) => a.path.length - b.path.length)[0] || null;

  return {
    expanded,
    uniqueStates: seen.size,
    twoFurnaceStates: twoFurnace.length,
    threeDealStates: threeDeals.length,
    hitCap: expanded >= MAX,
    shortestStuck,
    noMatNoGold: noMatNoGold.slice(0, 5).map(brief),
    sampleTwoFurnace: twoFurnace.slice(0, 12).map(brief),
    terminals: terminals.length,
  };
}

function extraLike(s) {
  return s.firstIron || s.bran || s.tookSlip || s.leaDelivered || s.smallAccepted;
}

function brief(s) {
  return {
    gold: s.gold, iron: s.iron, steel: s.steel, furnaces: s.furnaces, deals: s.deals,
    path: s.path, items: s.items, refunds: s.refunds,
    flags: {
      bran: s.bran, wf: s.wfDone, patrol: s.patrolDone, deposit: s.depositDone, held: s.depositHeld,
    },
  };
}

async function liveLedger() {
  const steps = [];
  const snap = (m, label) => {
    const s = m.state.getWorldState();
    steps.push({
      label,
      gold: s.gold,
      iron: s.materials.iron,
      steel: s.materials.steel,
      cash: cashOk(m),
      ledgerTail: s.ledger.slice(-3),
    });
  };
  const m = await freshWorld();
  snap(m, 'start');
  repairBran(m); snap(m, 'repairBran+15');
  takeSlip(m, 'smallGuildBatch'); snap(m, 'takePatrolSlip');
  const a = forgeSword(m, { iron: 9, steel: 1 }, { handle: 'wood', skilled: false });
  snap(m, `forge1:${a.ok}:${a.itemId}`);
  deliver(m, a.itemId, 'smallGuildBatch'); snap(m, 'deliverPatrol');
  m.tx.takeSmallGuildDeposit(); snap(m, 'takeDeposit+35');
  persistReload(m); snap(m, 'reloadHeld');
  m.tx.refundSmallGuildDeposit(); snap(m, 'refund-35');
  m.tx.takeSmallGuildDeposit(); snap(m, 'retakeDeposit+35');
  persistReload(m); snap(m, 'reloadHeld2');
  const b = forgeSword(m, { iron: 8, steel: 2 }, { handle: 'leather', skilled: false });
  snap(m, `forge2:${b.ok}`);
  const d2 = deliver(m, b.itemId, 'smallGuildDeposit');
  snap(m, `deliverFollowup paid=${d2.paid}`);
  return { steps, finalGold: m.state.getWorldState().gold, receipt: m.state.getWorldState().receipts.at(-1) };
}

async function strategyTraces() {
  const traces = [];

  async function run(name, fn) {
    const m = await freshWorld();
    const log = [];
    const mark = (x) => log.push({ ...x, gold: m.state.getWorldState().gold, iron: m.state.getWorldState().materials.iron, steel: m.state.getWorldState().materials.steel });
    await fn(m, mark);
    traces.push({ name, log, gold: m.state.getWorldState().gold, cash: cashOk(m) });
  }

  await run('save_steel_patrol', async (m, mark) => {
    repairBran(m); mark({ a: 'bran' });
    takeSlip(m, 'smallGuildBatch');
    const f = forgeSword(m, { iron: 9, steel: 1 }, { handle: 'wood', skilled: false });
    mark({ a: 'forge91' });
    deliver(m, f.itemId, 'smallGuildBatch'); mark({ a: 'deliver' });
  });

  await run('standard_patrol', async (m, mark) => {
    repairBran(m);
    takeSlip(m, 'smallGuildBatch');
    const f = forgeSword(m, { iron: 8, steel: 2 }, { handle: 'wood', skilled: false });
    deliver(m, f.itemId, 'smallGuildBatch'); mark({ a: 'std' });
  });

  await run('stack_steel_consign', async (m, mark) => {
    repairBran(m);
    const f = forgeSword(m, { iron: 6, steel: 4 }, { handle: 'wood', skilled: false });
    const c = consign(m, f.itemId); mark({ a: 'consign4', paid: c.paid });
  });

  await run('self_use', async (m, mark) => {
    repairBran(m);
    const f = forgeSword(m, { iron: 8, steel: 2 }, { handle: 'leather', skilled: false });
    m.tx.applyItemDestination(f.itemId, 'equip:smith'); mark({ a: 'equip' });
  });

  await run('feather_then_patrol', async (m, mark) => {
    takeSlip(m, 'whiteFeather'); mark({ a: 'takeWF' });
    const f = forgeSword(m, { iron: 8, steel: 2 }, { handle: 'leather', skilled: false });
    deliver(m, f.itemId, 'whiteFeather'); mark({ a: 'deliverWF' });
    takeSlip(m, 'smallGuildBatch');
    const g = forgeSword(m, { iron: 9, steel: 1 }, { handle: 'wood', skilled: false });
    deliver(m, g.itemId, 'smallGuildBatch'); mark({ a: 'deliverPatrol' });
  });

  await run('patrol_then_followup', async (m, mark) => {
    repairBran(m);
    takeSlip(m, 'smallGuildBatch');
    const f = forgeSword(m, { iron: 9, steel: 1 }, { handle: 'wood', skilled: false });
    deliver(m, f.itemId, 'smallGuildBatch');
    m.tx.takeSmallGuildDeposit();
    const g = forgeSword(m, { iron: 8, steel: 2 }, { handle: 'leather', skilled: false });
    const d = deliver(m, g.itemId, 'smallGuildDeposit'); mark({ a: 'followup', paid: d.paid });
  });

  return traces;
}

function firstDayOrders() {
  const mFlags = { firstIron: false, bran: false, tookSlip: false };
  return {
    startVisible: {
      beginnerAnvilOnlyIron: true,
      counterDefaultSlip: 'whiteFeather',
      extraTabsHiddenUntil: 'firstIronDone || bran.repaired || activeSlip || orderStates || lea delivered || maeve || smallAccepted',
    },
    afterBranOrFirstIronOrSlip: Object.keys(ORDER_SLIPS),
    handmade: {
      practiceIron: { iron: 10 },
      startSteelIron: START_RECIPES,
    },
    stockReady: {
      whiteFeather: START_RECIPES.filter((r) => evaluateCraftOrder(ORDER_SLIPS.whiteFeather, formedItem(metricsFromCounts(r), { handle: 'leather' })).eligible),
      patrol: START_RECIPES.filter((r) => evaluateCraftOrder(ORDER_SLIPS.smallGuildBatch, formedItem(metricsFromCounts(r), { handle: 'wood' })).eligible),
      heavy: START_RECIPES.filter((r) => evaluateCraftOrder(ORDER_SLIPS.heavyBreaker, formedItem(metricsFromCounts(r), { handle: 'leather' })).eligible),
      gold: [],
    },
  };
}

export async function runA({ mode = 'quick' } = {}) {
  const t0 = Date.now();
  const unlocks = firstDayOrders();
  const ledger = await liveLedger();
  const graph = enumerateTwoFurnaces();
  const traces = await strategyTraces();

  // reachable first-two-furnace paths: list unique recipe pairs from graph samples + explicit catalog
  const catalog = [];
  for (const r1 of START_RECIPES) {
    for (const r2 of START_RECIPES) {
      if (r1.iron + r2.iron > 18 || r1.steel + r2.steel > 4) continue;
      catalog.push({
        first: r1, second: r2,
        remain: { iron: 18 - r1.iron - r2.iron, steel: 4 - r1.steel - r2.steel },
      });
    }
  }

  const summary = {
    group: 'A',
    mode,
    elapsedMs: Date.now() - t0,
    unlocks,
    ledger,
    graph,
    traces: traces.map((t) => ({ name: t.name, gold: t.gold, cash: t.cash, last: t.log.at(-1) })),
    twoFurnaceRecipePairs: catalog,
    twoFurnacePairCount: catalog.length,
    publishedWalkthroughGold: ledger.finalGold,
    passed: ledger.finalGold === 347 && ledger.steps.every((s) => s.cash.ok) && catalog.length > 0,
  };

  writeJson(join(GROUPS, 'A', 'summary.json'), summary);
  writeJson(join(REPLAY, 'a-ledger.json'), ledger);
  writeJson(join(REPLAY, 'a-strategies.json'), traces);
  writeJson(join(RESULTS, 'a-two-furnace-pairs.json'), catalog);
  writeCsv(join(RESULTS, 'a-ledger.csv'), ledger.steps.map((s) => ({
    label: s.label, gold: s.gold, iron: s.iron, steel: s.steel, cashOk: s.cash.ok,
  })));
  writeText(join(GROUPS, 'A', 'PROGRESS.md'), [
    '# A 首日经营',
    '',
    `- 状态：${summary.passed ? '通过' : '未过'}`,
    `- 命令：\`node docs/collab/grok/round2/groups/A/run.mjs --${mode}\``,
    `- 公布续单路线终金：${ledger.finalGold}（期望 347）`,
    `- 前两炉铁钢配方对：${catalog.length}`,
    `- 图状态：${graph.uniqueStates} 展开 ${graph.expanded}`,
    '',
  ].join('\n'));
  return summary;
}

const isMain = process.argv[1] && process.argv[1].endsWith('groups/A/run.mjs');
if (isMain) {
  const args = parseArgs();
  const s = await runA({ mode: args.mode });
  console.log(JSON.stringify({
    group: 'A', passed: s.passed, ms: s.elapsedMs,
    gold: s.publishedWalkthroughGold, pairs: s.twoFurnacePairCount, states: s.graph.uniqueStates,
  }));
  process.exit(s.passed ? 0 : 1);
}
