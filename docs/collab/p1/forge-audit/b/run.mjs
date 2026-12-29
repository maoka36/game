#!/usr/bin/env node
/**
 * Group B · 布兰首剑手法对照
 * 仓库根目录：
 *   node docs/collab/p1/forge-audit/b/run.mjs --quick --seed 104729
 *   node docs/collab/p1/forge-audit/b/run.mjs --full --seed 104729 --samples 10000
 *
 * 只用 craft-rules / forge-rules / forge-data / bran-commission / state 与
 * capital/forge/scenes.js 里的 branVerdict 原文。不复用旧三段锤结论。
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from '../../../../collab/gemini/world/src/craft-rules.js';
import { computeBilletMetrics, evaluateCraftOrder } from '../../../../collab/gemini/world/src/forge-rules.js';
import { BRAN_FIRST_ORDER, expandRecipeToSlots } from '../../../../collab/gemini/world/src/forge-data.js';
import { GRADE_META } from '../../../../collab/gemini/data/preview.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..', '..', '..', '..');
const STRATEGIES = [
  'skip_tutorial',
  'scoop_all',
  'black_only',
  'unblown_deep',
  'always_light',
  'always_heavy',
  'fold_repair',
  'quench_white',
  'quench_orange',
  'grind_thin',
  'crooked_grip',
  'skilled',
];
const MAX_HAMMER = 80;
const MAX_REMELT = 3;

function parseArgs(argv) {
  const out = {
    mode: 'quick',
    seed: 104729,
    samples: null,
    jobs: 1,
    chunk: 0,
    chunks: 1,
    strategyVersion: 'four-process-v1',
    strategyParams: {},
    worker: false,
    workerStrategy: null,
    workerFrom: 0,
    workerTo: 0,
    workerIds: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--quick') out.mode = 'quick';
    else if (a === '--full') out.mode = 'full';
    else if (a === '--seed') out.seed = Number(next()) >>> 0;
    else if (a === '--samples') out.samples = Number(next());
    else if (a === '--jobs') out.jobs = Math.max(1, Number(next()) || 1);
    else if (a === '--chunk') out.chunk = Number(next());
    else if (a === '--chunks') out.chunks = Math.max(1, Number(next()) || 1);
    else if (a === '--strategy-version') out.strategyVersion = String(next());
    else if (a === '--strategy-params') out.strategyParams = JSON.parse(next() || '{}');
    else if (a === '--worker') out.worker = true;
    else if (a === '--strategy') out.workerStrategy = next();
    else if (a === '--from') out.workerFrom = Number(next());
    else if (a === '--to') out.workerTo = Number(next());
    else if (a === '--ids') out.workerIds = String(next() || '').split(',').filter(Boolean).map(Number);
    else if (a === '--group') next();
  }
  if (out.samples == null) out.samples = out.mode === 'full' ? 10000 : 8;
  return out;
}

function mulberry32(a) {
  let n = a >>> 0;
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeq(actions) {
  let h = 2166136261;
  const s = JSON.stringify(actions);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function loadBranVerdict() {
  const src = readFileSync(join(REPO, 'capital/forge/scenes.js'), 'utf8');
  const start = src.indexOf('export function branVerdict');
  if (start < 0) throw new Error('capital/forge/scenes.js 缺少 branVerdict');
  let i = src.indexOf('{', start);
  let depth = 0;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) {
        const fn = src.slice(start, i + 1).replace('export ', '');
        return new Function(`${fn}; return branVerdict;`)();
      }
    }
  }
  throw new Error('branVerdict 未能从 scenes.js 抽出');
}

const branVerdict = loadBranVerdict();

function metricsOf() {
  return computeBilletMetrics(expandRecipeToSlots(BRAN_FIRST_ORDER.suppliedCounts));
}

function startCraft(seed, easy = true) {
  const metrics = metricsOf();
  const craft = C.newCraft({
    metrics,
    profileId: BRAN_FIRST_ORDER.profileId,
    seed,
    easy,
    luck: 0,
    handle: BRAN_FIRST_ORDER.preferredHandle,
  });
  return { metrics, craft };
}

function record(actions, step) {
  actions.push(step);
}

function skimIndex(craft, pred, rotate) {
  const hits = [];
  craft.up.forEach((k, i) => { if (pred(k)) hits.push(i); });
  if (!hits.length) return -1;
  return hits[rotate % hits.length];
}

function smelt(craft, policy, rng, actions) {
  const rot = () => Math.floor(rng() * 7);
  if (policy === 'pour_now') {
    record(actions, ['pour']);
    C.pour(craft);
    return;
  }
  let guard = 0;
  while (C.slagLeft(craft) && guard++ < 60) {
    if (policy === 'scoop_all') {
      if (craft.up.length) {
        const i = rot() % craft.up.length;
        record(actions, ['skim', i, craft.up[i]]);
        C.skim(craft, i);
        continue;
      }
      if (craft.deep.length) {
        record(actions, ['blow']);
        C.blow(craft);
        continue;
      }
    } else if (policy === 'black_only' || policy === 'skilled_smelt') {
      const i = skimIndex(craft, (k) => k === 0, rot());
      if (i >= 0) {
        record(actions, ['skim', i, 0]);
        C.skim(craft, i);
        continue;
      }
      const deepBlack = craft.deep.includes(0);
      if (deepBlack) {
        record(actions, ['blow']);
        C.blow(craft);
        continue;
      }
      break;
    } else if (policy === 'unblown_deep') {
      const i = skimIndex(craft, (k) => k === 0, rot());
      if (i >= 0) {
        record(actions, ['skim', i, 0]);
        C.skim(craft, i);
        continue;
      }
      break;
    } else break;
  }
  record(actions, ['pour']);
  C.pour(craft);
}

function thickest(craft) {
  const T = C.FORM[craft.form].T;
  const d = craft.w.map((v, i) => v - T[i]);
  return d.indexOf(Math.max(...d));
}

function hammerOnce(craft, actions, { heavy, x, y, tag }) {
  const event = C.strike(craft, x, y, heavy);
  record(actions, ['strike', tag, Number(x.toFixed(3)), Number(y.toFixed(3)), heavy ? 1 : 0, event || '']);
  return event;
}

function recoverIfNeeded(craft, actions, stats, allowFold) {
  const hint = C.hammerHint(craft);
  if (hint.key === 'dead') {
    if (stats.remelts >= MAX_REMELT) return 'stuck_dead';
    record(actions, ['remelt']);
    C.remelt(craft);
    stats.remelts += 1;
    stats.rounds += 1;
    return 'remelt';
  }
  if ((hint.key === 'reheat' || craft.heat < 0.25) && !C.formed(craft)) {
    if (C.reheat(craft)) {
      record(actions, ['reheat', craft.reheats]);
      return 'reheat';
    }
  }
  if (allowFold && (hint.key === 'fold' || craft.cracks.length) && craft.heat >= 0.3) {
    if (C.fold(craft)) {
      record(actions, ['fold', craft.folds]);
      stats.folds = craft.folds;
      return 'fold';
    }
  }
  return null;
}

function hammerToFit(craft, actions, stats, opt) {
  const rng = opt.rng;
  let guard = 0;
  while (!C.formed(craft) || (opt.untilFit && C.fitOf(craft) < opt.untilFit)) {
    if (guard++ >= MAX_HAMMER) return 'stuck_hammer';
    const rec = recoverIfNeeded(craft, actions, stats, !!opt.allowFold);
    if (rec === 'stuck_dead') return rec;
    if (rec) continue;
    if (opt.foldFirst && craft.cracks.length && craft.heat >= 0.3) {
      if (C.fold(craft)) {
        record(actions, ['fold', craft.folds]);
        stats.folds = craft.folds;
        continue;
      }
    }
    if (opt.crackSpots && craft.spots.length && craft.cracks.length === 0 && !stats.cracked) {
      const s = craft.spots[0];
      const p = C.placeOf(craft, s);
      hammerOnce(craft, actions, { heavy: true, x: p.x, y: p.y, tag: 'crack' });
      stats.cracked = true;
      stats.maxCracks = Math.max(stats.maxCracks || 0, craft.cracks.length);
      continue;
    }
    if (opt.squeezeSpots && craft.spots.length && !opt.heavyOnly) {
      const s = craft.spots[Math.floor(rng() * craft.spots.length)];
      const p = C.placeOf(craft, s);
      hammerOnce(craft, actions, { heavy: false, x: p.x + (rng() - 0.5) * 2, y: p.y + (rng() - 0.5) * 2, tag: 'spot' });
      continue;
    }
    const k = thickest(craft);
    const x = (rng() - 0.5) * opt.xSpread;
    const y = C.SEG_AT[k] * C.lengthOf(craft) + (rng() - 0.5) * opt.ySpread;
    const heavy = opt.heavyOnly ? true : opt.lightOnly ? false : (craft.w[k] - C.FORM[craft.form].T[k] > 5);
    hammerOnce(craft, actions, { heavy, x, y, tag: 'shape' });
    stats.maxCracks = Math.max(stats.maxCracks || 0, craft.cracks.length);
    stats.maxSpots = Math.max(stats.maxSpots || 0, craft.spots.length);
  }
  return null;
}

function coolOrHeat(craft, actions, stats, target) {
  let guard = 0;
  while (guard++ < 24) {
    if (target === 'white') {
      if (craft.heat > C.BOIL) return null;
      if (craft.heat <= 0.9 && C.reheat(craft)) {
        record(actions, ['reheat', craft.reheats, 'to_white']);
        continue;
      }
      return craft.heat > C.BOIL ? null : 'cannot_white';
    }
    if (target === 'orange') {
      if (craft.heat > 0.42 && craft.heat <= 0.62) return null;
      if (craft.heat > 0.62) {
        hammerOnce(craft, actions, { heavy: false, x: 0, y: 0.5 * C.lengthOf(craft), tag: 'cool' });
        continue;
      }
      if (C.reheat(craft)) {
        record(actions, ['reheat', craft.reheats, 'to_orange']);
        continue;
      }
      return 'cannot_orange';
    }
    if (target === 'not_white') {
      if (craft.heat <= C.BOIL) return null;
      hammerOnce(craft, actions, { heavy: false, x: 0, y: 0.86 * C.lengthOf(craft), tag: 'cool' });
      continue;
    }
    return null;
  }
  return 'stuck_heat';
}

function grindPath(craft, actions, rng, passes, step) {
  for (let p = 0; p < passes; p++) {
    const start = [...craft.edge];
    const dir = rng() < 0.5 ? 1 : -1;
    const jitter = (rng() - 0.5) * 0.01;
    if (dir > 0) {
      for (let t = 0; t <= 1; t += step) C.grindAt(craft, Math.min(1, Math.max(0, t + jitter)), start);
    } else {
      for (let t = 1; t >= 0; t -= step) C.grindAt(craft, Math.min(1, Math.max(0, t + jitter)), start);
    }
    record(actions, ['grind', p, Number(step.toFixed(4)), dir, Number(C.edgeOf(craft).mean.toFixed(4))]);
  }
}

function fitHilt(craft, actions, rng, crooked) {
  for (let i = 0; i < 3; i++) {
    if (crooked) {
      const x = 8 + rng() * 5.5;
      const signed = rng() < 0.5 ? -x : x;
      const r = C.dropPart(craft, signed);
      record(actions, ['drop', Number(signed.toFixed(3)), r]);
      if (r === 'crooked') {
        C.leavePart(craft);
        record(actions, ['leave', i, craft.off[i]]);
      } else if (r === 'miss') {
        const x2 = 10;
        C.dropPart(craft, x2);
        C.leavePart(craft);
        record(actions, ['drop', x2, 'retry_leave']);
      }
    } else {
      const x = (rng() - 0.5) * 9.6;
      const r = C.dropPart(craft, x);
      record(actions, ['drop', Number(x.toFixed(3)), r]);
      if (r === 'crooked') {
        let g = 0;
        while (craft.off[craft.part] && g++ < 8) {
          const side = Math.sign(craft.off[craft.part]) || 1;
          const k = C.knockPart(craft, side);
          record(actions, ['knock', side, k]);
        }
      } else if (r === 'miss') {
        C.dropPart(craft, 0);
        record(actions, ['drop', 0, 'retry']);
      }
    }
  }
}

function snapshot(craft, metrics, actions, stats, stuck) {
  const finished = craft.stage === 'fit' && craft.part >= 3 && craft.quench;
  const shape = finished ? C.shapeOf(craft, metrics) : null;
  const look = finished ? C.lookOf(craft) : null;
  const wishes = C.wishesOf(metrics, BRAN_FIRST_ORDER, craft.profileId);
  const item = finished ? {
    kind: 'sword',
    formed: shape.formed,
    grip: 'two',
    weight: shape.finalWeight,
    pureSteel: metrics.pureSteel,
    steel: metrics.pureSteel,
    handle: craft.handle,
    status: 'free',
    profileId: craft.profileId,
    sharpness: shape.finalSharpness,
    toughness: shape.finalToughness,
    look,
  } : null;
  const order = item ? evaluateCraftOrder(BRAN_FIRST_ORDER, item) : { eligible: false, reason: stuck || 'unfinished', total: 0 };
  const endingWishes = item ? [
    { ...wishes[0], ok: item.sharpness >= wishes[0].goal },
    { ...wishes[1], ok: item.toughness >= wishes[1].goal },
    { ...wishes[2], ok: true },
  ] : null;
  const bran = item && order.eligible ? branVerdict(item, endingWishes) : null;
  return {
    stuck: stuck || (!finished ? 'unfinished' : null),
    rounds: stats.rounds + craft.light + craft.heavy,
    hammers: craft.light + craft.heavy,
    remelts: stats.remelts,
    scrap: craft.loss,
    weight: shape ? shape.finalWeight : C.weightOf(craft),
    sharpness: shape ? shape.finalSharpness : null,
    toughness: shape ? shape.finalToughness : null,
    grade: shape ? shape.grade : null,
    gradeName: shape ? (GRADE_META[shape.grade]?.tier || String(shape.grade)) : null,
    fit: C.fitOf(craft),
    formed: C.formed(craft),
    heat: craft.quench ? craft.quench.heat : craft.heat,
    heatWord: C.heatWord(craft.quench ? craft.quench.heat : craft.heat),
    boil: !!craft.quench?.boil,
    spots: craft.spots.length,
    cracks: craft.cracks.length,
    maxCracks: stats.maxCracks || craft.cracks.length,
    folds: craft.folds,
    off: [...craft.off],
    eligible: !!order.eligible,
    reason: order.reason,
    paidIfDelivered: order.eligible ? BRAN_FIRST_ORDER.baseGold : 0,
    bran,
    seq: hashSeq(actions),
    actions: actions.length,
  };
}

function policyOf(strategy) {
  const skilledHammer = { squeezeSpots: true, allowFold: true, lightOnly: false, heavyOnly: false, untilFit: 88, xSpread: 8, ySpread: 6 };
  switch (strategy) {
    case 'skip_tutorial':
      return { smelt: 'pour_now', hammer: { squeezeSpots: false, allowFold: false, untilFit: 65, xSpread: 18, ySpread: 14 }, quench: 'as_is', grindPasses: 1, crooked: false };
    case 'scoop_all':
      return { smelt: 'scoop_all', hammer: skilledHammer, quench: 'not_white', grindPasses: 1, crooked: false };
    case 'black_only':
      return { smelt: 'black_only', hammer: { ...skilledHammer, squeezeSpots: false, allowFold: false }, quench: 'not_white', grindPasses: 1, crooked: false };
    case 'unblown_deep':
      return { smelt: 'unblown_deep', hammer: { ...skilledHammer, squeezeSpots: false, allowFold: false }, quench: 'not_white', grindPasses: 1, crooked: false };
    case 'always_light':
      return { smelt: 'skilled_smelt', hammer: { ...skilledHammer, lightOnly: true, allowFold: false }, quench: 'not_white', grindPasses: 1, crooked: false };
    case 'always_heavy':
      return { smelt: 'skilled_smelt', hammer: { ...skilledHammer, heavyOnly: true, squeezeSpots: false, allowFold: false }, quench: 'not_white', grindPasses: 1, crooked: false };
    case 'fold_repair':
      return { smelt: 'pour_now', hammer: { ...skilledHammer, squeezeSpots: false, crackSpots: true, foldFirst: true, allowFold: true }, quench: 'not_white', grindPasses: 1, crooked: false };
    case 'quench_white':
      return { smelt: 'skilled_smelt', hammer: skilledHammer, quench: 'white', grindPasses: 1, crooked: false };
    case 'quench_orange':
      return { smelt: 'skilled_smelt', hammer: skilledHammer, quench: 'orange', grindPasses: 1, crooked: false };
    case 'grind_thin':
      return { smelt: 'skilled_smelt', hammer: skilledHammer, quench: 'not_white', grindPasses: 4, crooked: false };
    case 'crooked_grip':
      return { smelt: 'skilled_smelt', hammer: skilledHammer, quench: 'not_white', grindPasses: 1, crooked: true };
    default:
      return { smelt: 'skilled_smelt', hammer: skilledHammer, quench: 'not_white', grindPasses: 1, crooked: false };
  }
}

function play(strategy, seed, sample) {
  const { metrics, craft } = startCraft(seed, true);
  const rng = mulberry32((seed ^ Math.imul(sample + 1, 0x9e3779b9) ^ STRATEGIES.indexOf(strategy) * 0x85ebca6b) >>> 0);
  const actions = [['start', seed, strategy, sample, craft.up.length, craft.deep.length]];
  const stats = { rounds: 0, remelts: 0, folds: 0, cracked: false, maxCracks: 0, maxSpots: 0 };
  const pol = policyOf(strategy);
  smelt(craft, pol.smelt, rng, actions);
  const ham = hammerToFit(craft, actions, stats, { ...pol.hammer, rng });
  if (ham) return snapshot(craft, metrics, actions, stats, ham);
  const heatStuck = coolOrHeat(craft, actions, stats, pol.quench);
  if (heatStuck) return snapshot(craft, metrics, actions, stats, heatStuck);
  if (!C.quenchBlade(craft)) return snapshot(craft, metrics, actions, stats, 'quench_refused');
  record(actions, ['quench', craft.quench.heat, craft.quench.boil ? 1 : 0]);
  const step = 0.008 + (sample % 9) * 0.001;
  grindPath(craft, actions, rng, pol.grindPasses, step);
  if (C.edgeOf(craft).mean < 0.08) return snapshot(craft, metrics, actions, stats, 'grind_short');
  C.startFit(craft, metrics);
  record(actions, ['fit']);
  fitHilt(craft, actions, rng, pol.crooked);
  return snapshot(craft, metrics, actions, stats, null);
}

function uniquePlay(strategy, seed, sample) {
  let last = null;
  for (let bump = 0; bump < 12; bump++) {
    last = play(strategy, seed, sample + bump * 100003);
    last.sample = sample;
    last.strategy = strategy;
    if (bump === 0) return last;
  }
  return last;
}

function summarize(rows) {
  const nums = (key) => rows.map((r) => r[key]).filter((v) => v != null);
  const min = (key) => (nums(key).length ? Math.min(...nums(key)) : null);
  const max = (key) => (nums(key).length ? Math.max(...nums(key)) : null);
  const uniq = new Set(rows.map((r) => r.seq));
  const stuck = rows.filter((r) => r.stuck);
  const refused = rows.filter((r) => !r.eligible);
  const worst = [...rows].sort((a, b) => {
      const as = (a.stuck ? 100 : 0) + (a.eligible ? 0 : 40) + (a.boil ? 20 : 0) + (a.maxCracks || a.cracks || 0) * 3 + (3 - (a.grade ?? 0));
    const bs = (b.stuck ? 100 : 0) + (b.eligible ? 0 : 40) + (b.boil ? 20 : 0) + (b.maxCracks || b.cracks || 0) * 3 + (3 - (b.grade ?? 0));
    return bs - as;
  })[0];
  return {
    n: rows.length,
    unique: uniq.size,
    stuck: stuck.length,
    refused: refused.length,
    eligible: rows.filter((r) => r.eligible).length,
    scrap: { min: min('scrap'), max: max('scrap') },
    weight: { min: min('weight'), max: max('weight') },
    sharpness: { min: min('sharpness'), max: max('sharpness') },
    toughness: { min: min('toughness'), max: max('toughness') },
    grade: { min: min('grade'), max: max('grade') },
    rounds: { min: min('rounds'), max: max('rounds') },
    boil: rows.filter((r) => r.boil).length,
    cracks: rows.filter((r) => (r.maxCracks || r.cracks) > 0).length,
    folds: rows.filter((r) => r.folds > 0).length,
    worst: worst ? {
      sample: worst.sample,
      seq: worst.seq,
      stuck: worst.stuck,
      scrap: worst.scrap,
      weight: worst.weight,
      sharpness: worst.sharpness,
      toughness: worst.toughness,
      grade: worst.grade,
      gradeName: worst.gradeName,
      eligible: worst.eligible,
      reason: worst.reason,
      bran: worst.bran,
      boil: worst.boil,
      cracks: worst.cracks,
      maxCracks: worst.maxCracks,
      folds: worst.folds,
      spots: worst.spots,
      rounds: worst.rounds,
    } : null,
    branLines: [...new Set(rows.filter((r) => r.bran).map((r) => `${r.bran.first} | ${r.bran.second} | ${r.bran.special}`))].slice(0, 8),
  };
}

function boundaryCases(seed) {
  const metrics = metricsOf();
  const cases = [];
  const add = (id, detail) => cases.push({ id, ...detail });

  {
    const { craft } = startCraft(seed, true);
    add('start_easy', {
      slag: C.slagLeft(craft), up: [...craft.up], deep: [...craft.deep],
      weight: metrics.weight, steel: metrics.pureSteel, order: {
        minWeight: BRAN_FIRST_ORDER.minWeight, maxWeight: BRAN_FIRST_ORDER.maxWeight,
        minSteel: BRAN_FIRST_ORDER.minSteel, grip: BRAN_FIRST_ORDER.grip, gold: BRAN_FIRST_ORDER.baseGold,
      },
    });
  }
  {
    const { craft } = startCraft(seed, false);
    add('start_later_sword', { slag: C.slagLeft(craft), up: [...craft.up], deep: [...craft.deep] });
  }

  for (const [name, setup] of [
    ['pour_now', (c) => {}],
    ['unblown_deep', (c) => { while (c.up.length) { const i = c.up.findIndex((k) => k === 0); if (i < 0) break; C.skim(c, i); } }],
    ['black_only', (c) => {
      let g = 0;
      while (C.slagLeft(c) && g++ < 40) {
        const i = c.up.findIndex((k) => k === 0);
        if (i >= 0) { C.skim(c, i); continue; }
        if (c.deep.includes(0)) { C.blow(c); continue; }
        break;
      }
    }],
    ['scoop_all', (c) => { while (C.slagLeft(c)) { if (c.up.length) C.skim(c, 0); else C.blow(c); } }],
  ]) {
    const { craft } = startCraft(seed, true);
    setup(craft);
    C.pour(craft);
    add(`smelt_${name}`, { took: craft.took, gray: craft.gray, dirty: craft.dirty, loss: craft.loss, weight: C.weightOf(craft), spots: craft.spots.length });
  }

  {
    const { craft } = startCraft(seed, true);
    while (craft.up.length) C.skim(craft, 0);
    while (craft.deep.length) C.blow(craft);
    const before = craft.loss;
    const burned = C.blow(craft);
    add('blow_empty', { burned, lossBefore: before, lossAfter: craft.loss, weight: C.weightOf(craft) });
  }

  {
    const { craft } = startCraft(seed, true);
    C.pour(craft);
    add('unformed_quench', { fit: C.fitOf(craft), formed: C.formed(craft), quenched: C.quenchBlade(craft), stage: craft.stage });
  }

  {
    const { craft } = startCraft(seed, true);
    while (craft.up.length) C.skim(craft, 0);
    C.pour(craft);
    let crossed = null;
    for (let i = 0; i < 20; i++) {
      const k = thickest(craft);
      C.strike(craft, 0, C.SEG_AT[k] * C.lengthOf(craft), false);
      const fit = C.fitOf(craft);
      if (fit >= 65 && !crossed) crossed = { hammers: i + 1, fit, formed: C.formed(craft), heat: craft.heat, word: C.heatWord(craft.heat) };
    }
    add('fit_65', crossed);
  }

  {
    const { craft, metrics: m } = startCraft(seed, true);
    const acts = [];
    const stats = { rounds: 0, remelts: 0, folds: 0, cracked: false, maxCracks: 0, maxSpots: 0 };
    smelt(craft, 'skilled_smelt', mulberry32(seed), acts);
    hammerToFit(craft, acts, stats, { squeezeSpots: true, untilFit: 88, xSpread: 0, ySpread: 0, rng: mulberry32(seed) });
    add('fold_heat', {
      heat: craft.heat,
      foldNow: C.fold(structuredClone(craft)),
      fold029: (() => { const x = structuredClone(craft); x.heat = 0.29; return C.fold(x); })(),
      fold030: (() => { const x = structuredClone(craft); x.heat = 0.30; return C.fold(x); })(),
    });
    add('reheat_caps', {
      hot: (() => { const x = structuredClone(craft); x.heat = 0.91; return C.reheat(x); })(),
      first: (() => { const x = structuredClone(craft); x.heat = 0.5; return [C.reheat(x), x.reheats, x.loss]; })(),
      third: (() => { const x = structuredClone(craft); x.heat = 0.5; C.reheat(x); x.heat = 0.5; C.reheat(x); x.heat = 0.5; return C.reheat(x); })(),
    });

    for (const heat of [1, 0.87, 0.86, 0.62, 0.55, 0.5, 0.42, 0.3, 0.22]) {
      const x = structuredClone(craft);
      x.heat = heat;
      const ok = C.quenchBlade(x);
      if (ok) {
        const start = [...x.edge];
        for (let t = 0; t <= 1; t += 0.01) C.grindAt(x, t, start);
        C.startFit(x, m);
        for (const d of [0, 0, 0]) C.dropPart(x, d);
      }
      const snap = snapshot(x, m, [['boundary_heat', heat]], { rounds: 0, remelts: 0 }, ok ? null : 'quench_refused');
      add(`quench_heat_${heat}`, {
        ok, boil: !!x.quench?.boil, word: C.heatWord(heat),
        grade: snap.grade, sharpness: snap.sharpness, toughness: snap.toughness, weight: snap.weight,
        eligible: snap.eligible, bran: snap.bran,
      });
    }

    const g = structuredClone(craft);
    g.heat = 0.55;
    C.quenchBlade(g);
    const lim = C.edgeLimit(g);
    const passes = [];
    for (let p = 0; p < 5; p++) {
      const start = [...g.edge];
      for (let t = 0; t <= 1; t += 0.01) C.grindAt(g, t, start);
      passes.push({ pass: p + 1, ...C.edgeOf(g), lim });
    }
    add('grind_passes', { lim, passes });

    const d = structuredClone(craft);
    d.heat = 0.55;
    C.quenchBlade(d);
    const st = [...d.edge];
    for (let t = 0; t <= 1; t += 0.01) C.grindAt(d, t, st);
    for (const x of [0, 5, 5.01, 9, 14, 14.01, -12]) {
      const z = structuredClone(d);
      C.startFit(z, m);
      add(`drop_${x}`, { result: C.dropPart(z, x), off: [...z.off], part: z.part, slipped: z.slipped });
    }
  }

  {
    const { craft } = startCraft(seed, true);
    for (let i = 0; i < 90; i++) C.blow(craft);
    while (craft.up.length) C.skim(craft, 0);
    C.pour(craft);
    for (let i = 0; i < 6; i++) { craft.heat = 0.5; C.fold(craft); C.reheat(craft); C.remelt(craft); }
    add('max_loss_floor', { loss: craft.loss, weight: C.weightOf(craft), minOrder: BRAN_FIRST_ORDER.minWeight });
  }

  add('first_white_dunk_ui', {
    note: 'capital/forge/bench.js 首炉第一次白亮入水会被拦下，第二次才调用 quenchBlade；规则入口本身只要成形就能入水。',
    boilAbove: C.BOIL,
  });
  add('skip_opening', {
    note: '跳过开场只调用 startCommission，首炉仍 easy:true、同一坩埚。教学跳过本身不改剑。',
  });
  return cases;
}

function samplesForChunk(samples, chunk, chunks) {
  const ids = [];
  for (let i = 0; i < samples; i++) if (i % chunks === chunk) ids.push(i);
  return ids;
}

async function runPool(jobs, tasks) {
  const out = new Array(tasks.length);
  let next = 0;
  async function worker() {
    while (next < tasks.length) {
      const i = next++;
      out[i] = await tasks[i]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(jobs, tasks.length) }, () => worker()));
  return out;
}

function spawnWorker(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), ...args], {
      cwd: REPO,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (code) => {
      if (code !== 0) reject(new Error(stderr || stdout || `worker exit ${code}`));
      else {
        const line = stdout.trim().split('\n').pop();
        resolve(JSON.parse(line));
      }
    });
  });
}

async function runSamples(opt) {
  const ids = samplesForChunk(opt.samples, opt.chunk, opt.chunks);
  const byStrategy = {};
  if (opt.jobs === 1 || opt.worker) {
    for (const strategy of STRATEGIES) {
      const seen = new Set();
      const rows = [];
      for (const sample of ids) {
        let row = uniquePlay(strategy, opt.seed, sample);
        let bump = 0;
        while (seen.has(row.seq) && bump < 20) {
          bump += 1;
          row = uniquePlay(strategy, opt.seed, sample + bump * 10007);
          row.sample = sample;
        }
        seen.add(row.seq);
        rows.push(row);
      }
      byStrategy[strategy] = { rows, summary: summarize(rows) };
    }
    return byStrategy;
  }
  const jobs = [];
  for (const strategy of STRATEGIES) {
    const slices = Array.from({ length: opt.jobs }, (_, j) => ids.filter((_, idx) => idx % opt.jobs === j));
    for (let j = 0; j < slices.length; j++) {
      if (!slices[j].length) continue;
      jobs.push(() => spawnWorker([
        opt.mode === 'full' ? '--full' : '--quick',
        '--seed', String(opt.seed),
        '--samples', String(opt.samples),
        '--chunk', String(opt.chunk),
        '--chunks', String(opt.chunks),
        '--strategy-version', opt.strategyVersion,
        '--strategy-params', JSON.stringify(opt.strategyParams),
        '--worker', '--strategy', strategy, '--ids', slices[j].join(','),
      ]));
    }
  }
  const parts = await runPool(opt.jobs, jobs);
  for (const strategy of STRATEGIES) byStrategy[strategy] = { rows: [], summary: null };
  for (const part of parts) {
    byStrategy[part.strategy].rows.push(...part.rows);
  }
  for (const strategy of STRATEGIES) {
    byStrategy[strategy].rows.sort((a, b) => a.sample - b.sample);
    const seen = new Set();
    for (const row of byStrategy[strategy].rows) {
      if (seen.has(row.seq)) row.duplicate = true;
      seen.add(row.seq);
    }
    byStrategy[strategy].summary = summarize(byStrategy[strategy].rows);
  }
  return byStrategy;
}

async function deliverOnce(seed) {
  const values = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (k) => values.get(k) ?? null,
      setItem: (k, v) => values.set(k, String(v)),
      removeItem: (k) => values.delete(k),
    },
  };
  const state = await import('../../../../collab/gemini/world/src/state.js');
  const bran = await import('../../../../collab/gemini/world/src/bran-commission.js');
  state.loadWorldState();
  const gold0 = state.getWorldState().gold;
  bran.startCommission();
  const rowPlay = play('skilled', seed, 0);
  const { metrics, craft } = startCraft(seed, true);
  const rng = mulberry32((seed ^ Math.imul(1, 0x9e3779b9) ^ STRATEGIES.indexOf('skilled') * 0x85ebca6b) >>> 0);
  const actions = [];
  const stats = { rounds: 0, remelts: 0, folds: 0, cracked: false, maxCracks: 0, maxSpots: 0 };
  const pol = policyOf('skilled');
  smelt(craft, pol.smelt, rng, actions);
  hammerToFit(craft, actions, stats, { ...pol.hammer, rng });
  coolOrHeat(craft, actions, stats, pol.quench);
  C.quenchBlade(craft);
  grindPath(craft, actions, rng, 1, 0.01);
  C.startFit(craft, metrics);
  fitHilt(craft, actions, rng, false);
  const made = bran.finishCommissionSword(craft);
  const paid = bran.deliverCommission();
  const s = state.getWorldState();
  return {
    skilledPreview: { grade: rowPlay.grade, weight: rowPlay.weight, eligible: rowPlay.eligible, bran: rowPlay.bran },
    madeOk: !!made.ok,
    item: made.ok ? {
      grade: s.items[made.itemId].grade,
      weight: s.items[made.itemId].weight,
      sharpness: s.items[made.itemId].sharpness,
      toughness: s.items[made.itemId].toughness,
      grip: s.items[made.itemId].grip,
    } : made,
    paid: { ok: !!paid.ok, paid: paid.paid ?? 0, reason: paid.reason ?? null },
    gold0,
    gold1: s.gold,
    owner: made.ok ? s.items[made.itemId].owner : null,
  };
}

async function main() {
  const opt = parseArgs(process.argv.slice(2));
  if (opt.worker) {
    const seen = new Set();
    const rows = [];
    const sampleIds = opt.workerIds || Array.from({ length: Math.max(0, opt.workerTo - opt.workerFrom) }, (_, i) => opt.workerFrom + i);
    for (const sample of sampleIds) {
      if (sample % opt.chunks !== opt.chunk) continue;
      let row = uniquePlay(opt.workerStrategy, opt.seed, sample);
      let bump = 0;
      while (seen.has(row.seq) && bump < 20) {
        bump += 1;
        row = uniquePlay(opt.workerStrategy, opt.seed, sample + bump * 10007);
        row.sample = sample;
      }
      seen.add(row.seq);
      rows.push(row);
    }
    process.stdout.write(`${JSON.stringify({ strategy: opt.workerStrategy, rows })}\n`);
    return;
  }

  const boundaries = boundaryCases(opt.seed);
  const played = await runSamples(opt);
  const strategies = {};
  let uniqueOk = true;
  let stuckTotal = 0;
  for (const name of STRATEGIES) {
    strategies[name] = played[name].summary;
    if (played[name].summary.unique !== played[name].summary.n) uniqueOk = false;
    stuckTotal += played[name].summary.stuck;
  }
  const delivery = opt.chunk === 0 ? await deliverOnce(opt.seed) : null;
  const ids = samplesForChunk(opt.samples, opt.chunk, opt.chunks);
  const bySample = {};
  for (const name of STRATEGIES) {
    bySample[name] = new Map(played[name].rows.map((r) => [r.sample, r]));
  }
  const traces = ids.map((i) => {
    const row = { i };
    for (const name of STRATEGIES) {
      const hit = bySample[name].get(i);
      row[name] = hit ? { seq: hit.seq, stuck: hit.stuck, eligible: hit.eligible, grade: hit.grade, weight: hit.weight } : null;
    }
    return row;
  });
  const digest = traces.map((t) => STRATEGIES.map((s) => t[s]?.seq || '').join(':')).join('|');
  const needUnique = opt.mode === 'full' ? Math.min(opt.samples, 10000) : opt.samples;
  const passed = uniqueOk && STRATEGIES.every((s) => (strategies[s].unique >= Math.min(needUnique, strategies[s].n)));
  const summary = {
    order: {
      iron: 4, steel: 6, grip: 'two', minWeight: 14, maxWeight: 18, minSteel: 4, wage: 15,
    },
    start: { easy: true, luck: 0, handle: 'leather', profileId: 'armorPiercer', seed: opt.seed },
    boundaries,
    strategies,
    delivery,
    traces,
    digest,
    notes: [
      '同一 seed 作为 newCraft 起点；样本差异来自操作序列，重复哈希不计独立样本。',
      '跳过开场不改炉内规则；skip_tutorial 表示倒掉未教的浮渣并提前收手。',
      '布兰台词取自 capital/forge/scenes.js 的 branVerdict 原文。',
    ],
    uniqueOk,
    stuckTotal,
  };
  const out = {
    group: 'B',
    mode: opt.mode,
    seed: opt.seed,
    samples: opt.samples,
    strategyVersion: opt.strategyVersion,
    strategyParams: opt.strategyParams,
    chunk: opt.chunk,
    chunks: opt.chunks,
    passed,
    summary,
  };
  const code = passed ? 0 : 1;
  process.stdout.write(`${JSON.stringify(out)}\n`, () => process.exit(code));
}

main().catch((err) => {
  console.error(err);
  process.stdout.write(`${JSON.stringify({
    group: 'B', mode: 'quick', seed: 104729, samples: 0, strategyVersion: 'four-process-v1',
    strategyParams: {}, chunk: 0, chunks: 1, passed: false, summary: { error: String(err) },
  })}\n`, () => process.exit(1));
});
