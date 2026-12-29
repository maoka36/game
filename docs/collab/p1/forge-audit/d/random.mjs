#!/usr/bin/env node
// Replayable random restore/ledger sequences for group D.
//   node docs/collab/p1/forge-audit/d/random.mjs --n 100000 --seed 104729
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  bootFresh,
  refresh,
  persistRaw,
  crafts,
  setCraftSeed,
  giveStock,
  commitStock,
  takeSlip,
  returnSlip,
  deliverCounter,
  markEileenSeen,
  oldSaveRepaired,
  oldSaveUnfixed,
  oldSaveDrafted,
  applyItemDestination,
  closeEpilogue,
  deliverCommission,
  finishCommissionSword,
  saveCommissionCraft,
  signCommission,
  startCommission,
  keepLanternSketch,
  inspectPatrolRack,
  depositBagMaterialsToWarehouseMut,
  getWorldState,
  mutateWorld,
} from './harness.mjs';
import { verifyAll } from './ownership.mjs';

const ACTIONS = [
  'refresh',
  'repeat',
  'start',
  'saveCraft',
  'finish',
  'sign',
  'deliverFirst',
  'epilogue',
  'claimSlip',
  'returnSlip',
  'forgeStock',
  'equip',
  'consign',
  'counter',
  'rack',
  'eileen',
  'claimSketch',
  'deposit',
  'loadRepaired',
  'loadUnfixed',
  'loadDraft',
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function check(store) {
  const live = verifyAll(getWorldState());
  if (!live.ok) return live.issues[0];
  const raw = store.getItem('forge_world_v01');
  if (!raw) return null;
  try {
    const disk = verifyAll(JSON.parse(raw));
    if (!disk.ok) return disk.issues[0];
  } catch {
    return { code: 'disk_json' };
  }
  return null;
}

export function runSequence(seed, index) {
  const rng = mulberry32((seed + Math.imul(index + 1, 0x9e3779b9)) >>> 0);
  const store = bootFresh();
  giveStock(40, 40);
  crafts();
  const trail = [];
  let lastName = null;
  let stockN = 0;
  const steps = 8 + Math.floor(rng() * 8);

  const apply = (name) => {
    const s = getWorldState();
    if (name === 'refresh') refresh();
    else if (name === 'repeat' && lastName) apply(lastName);
    else if (name === 'start') startCommission();
    else if (name === 'saveCraft') saveCommissionCraft(crafts().bran.c);
    else if (name === 'finish') finishCommissionSword(crafts().bran.c);
    else if (name === 'sign') signCommission(rng() < 0.5 ? 0 : 1, rng() < 0.5 ? '莱恩' : '艾拉');
    else if (name === 'deliverFirst') deliverCommission();
    else if (name === 'epilogue') closeEpilogue();
    else if (name === 'claimSlip') takeSlip('smallGuildBatch');
    else if (name === 'returnSlip') returnSlip('smallGuildBatch');
    else if (name === 'forgeStock') {
      stockN += 1;
      commitStock(`rnd-${index}-${stockN}`, rng() < 0.5 ? 'stock' : 'patrol');
    } else if (name === 'equip') {
      const id = Object.values(s.items).find((it) => it.owner === 'warehouse' && it.formed)?.itemId;
      if (id) applyItemDestination(id, 'equip:smith');
    } else if (name === 'consign') {
      const id = Object.values(getWorldState().items).find((it) => it.owner === 'warehouse' && String(it.itemId).startsWith('sw-forged-'))?.itemId;
      if (id) applyItemDestination(id, 'consign:guild');
    } else if (name === 'counter') {
      takeSlip('smallGuildBatch');
      const id = Object.values(getWorldState().items).find((it) => it.owner === 'warehouse' && it.grip !== 'two' && it.formed)?.itemId;
      if (id) deliverCounter(id, 'smallGuildBatch');
    } else if (name === 'rack') inspectPatrolRack();
    else if (name === 'eileen') markEileenSeen();
    else if (name === 'claimSketch') mutateWorld(keepLanternSketch);
    else if (name === 'deposit') mutateWorld((st) => { depositBagMaterialsToWarehouseMut(st); });
    else if (name === 'loadRepaired') { persistRaw(store, oldSaveRepaired()); refresh(); }
    else if (name === 'loadUnfixed') { persistRaw(store, oldSaveUnfixed()); refresh(); }
    else if (name === 'loadDraft') { persistRaw(store, oldSaveDrafted()); refresh(); }
  };

  for (let step = 0; step < steps; step++) {
    const name = pick(rng, ACTIONS.filter((a) => a !== 'repeat'));
    apply(name);
    lastName = name;
    trail.push(name);
    refresh();
    trail.push('refresh');
    apply(name);
    trail.push(`${name}:repeat`);
    const bad = check(store);
    if (bad) {
      return {
        i: index,
        ok: false,
        gold: getWorldState().gold,
        issue: bad.code,
        trace: trail.slice(),
      };
    }
  }

  const s = getWorldState();
  return {
    i: index,
    ok: true,
    gold: s.gold,
    receipts: s.receipts.length,
    items: Object.keys(s.items).length,
    traceLen: trail.length,
  };
}

export function runRandom({ n, seed, chunk = 0, chunks = 1 }) {
  setCraftSeed(seed);
  crafts();
  const traces = [];
  let worst = null;
  for (let i = 0; i < n; i++) {
    if (i % chunks !== chunk) continue;
    const row = runSequence(seed, i);
    traces.push({ i: row.i, ok: row.ok, gold: row.gold, issue: row.issue || null, traceLen: row.traceLen || row.trace?.length || 0 });
    if (!row.ok) {
      if (!worst || row.trace.length < worst.trace.length) worst = row;
    }
  }
  return {
    n,
    seed,
    chunk,
    chunks,
    ran: traces.length,
    failed: traces.filter((t) => !t.ok).length,
    worst,
    traces,
  };
}

function parseLocal(argv) {
  const out = { n: 100000, seed: 104729, chunk: 0, chunks: 1 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--n' || argv[i] === '--samples') out.n = Number(argv[++i]);
    else if (argv[i] === '--seed') out.seed = Number(argv[++i]) >>> 0;
    else if (argv[i] === '--chunk') out.chunk = Number(argv[++i]) || 0;
    else if (argv[i] === '--chunks') out.chunks = Math.max(1, Number(argv[++i]) || 1);
  }
  return out;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const args = parseLocal(process.argv.slice(2));
  const t0 = Date.now();
  const result = runRandom(args);
  const here = dirname(fileURLToPath(import.meta.url));
  mkdirSync(join(here, 'results'), { recursive: true });
  const compact = {
    group: 'D',
    kind: 'random',
    n: result.n,
    seed: result.seed,
    ran: result.ran,
    failed: result.failed,
    elapsedMs: Date.now() - t0,
    worst: result.worst,
  };
  writeFileSync(join(here, 'results', 'random.json'), JSON.stringify(compact, null, 2));
  console.log(JSON.stringify(compact));
  process.exit(result.failed ? 1 : 0);
}
