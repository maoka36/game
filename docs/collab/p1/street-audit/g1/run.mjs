#!/usr/bin/env node
// g1 patrol-contact audit. Run old and new roots separately.
//   node --import ./register.mjs ./run.mjs --root /tmp/street-audit/old --label old --out ./old
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DT30,
  DT60,
  SEED,
  canTalk,
  createSim,
  ellipse,
  loadVersion,
  mulberry32,
  placeNear,
  round1,
  stepFrame,
  toward,
  tryEscape,
  xy,
} from './sim.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

const ROOT = resolve(arg('--root', ''));
const LABEL = arg('--label', 'run');
const OUT = resolve(arg('--out', resolve(HERE, LABEL)));
const SEED_USED = Number(arg('--seed', String(SEED)));

if (!ROOT) {
  console.error('usage: node --import ./register.mjs ./run.mjs --root <worktree> --label old|new --out <dir>');
  process.exit(2);
}

const HOLD_STUCK_SEC = 2.4;
const CLIP_OLD = 18;
const CONTACT_NEW = 42;

function emptyMetrics() {
  return {
    minWorldEllipse: Infinity,
    minScreenEllipse: Infinity,
    minInteractEllipse: Infinity,
    maxDrawOffset: 0,
    maxPlayerStep: 0,
    maxGuardStep: 0,
    startWorldEllipse: null,
    startScreenEllipse: null,
    penetrated: false,
    clipWorld: 0,
    clipScreen: 0,
    overlapWorld: 0,
    overlapScreen: 0,
    playerOffFloor: 0,
    guardOffFloor: 0,
    holdStillSec: 0,
    maxHoldStillSec: 0,
    stuck: false,
    trapped: false,
    waited: false,
    turned: false,
    dwelled: false,
    talked: false,
    resumed: false,
    talkMismatch: 0,
    escapeAfter: null,
  };
}

function classifyHold(metrics, snap, escape) {
  if (!snap.holding) {
    metrics.holdStillSec = 0;
    return 'idle';
  }
  if (snap.playerStep >= 0.45) {
    metrics.holdStillSec = 0;
    return 'moving';
  }
  metrics.holdStillSec += snap._dt;
  metrics.maxHoldStillSec = Math.max(metrics.maxHoldStillSec, metrics.holdStillSec);
  if (snap.state === 'dwelling') return 'dwell-block';
  if (snap.state === 'waiting') return 'waiting-yield';
  if (snap.state === 'paused_talking') return 'talking';
  if (metrics.holdStillSec >= HOLD_STUCK_SEC && escape < 1.2) return 'stuck';
  if (metrics.holdStillSec >= HOLD_STUCK_SEC) return 'held-blocked';
  return 'contact-stop';
}

function observe(metrics, snap, ver, escape) {
  if (metrics.startWorldEllipse == null) {
    metrics.startWorldEllipse = snap.worldEllipse;
    metrics.startScreenEllipse = snap.screenEllipse;
  }
  metrics.minWorldEllipse = Math.min(metrics.minWorldEllipse, snap.worldEllipse);
  metrics.minScreenEllipse = Math.min(metrics.minScreenEllipse, snap.screenEllipse);
  metrics.minInteractEllipse = Math.min(metrics.minInteractEllipse, snap.interactEllipse);
  metrics.maxDrawOffset = Math.max(metrics.maxDrawOffset, Math.abs(snap.drawOffset));
  metrics.maxPlayerStep = Math.max(metrics.maxPlayerStep, snap.playerStep);
  metrics.maxGuardStep = Math.max(metrics.maxGuardStep, snap.guardStep);
  if (!snap.playerOnFloor) metrics.playerOffFloor += 1;
  if (!snap.guardOnFloor) metrics.guardOffFloor += 1;
  if (snap.state === 'waiting') metrics.waited = true;
  if (snap.state === 'dwelling') metrics.dwelled = true;
  const startedOutside = (metrics.startWorldEllipse ?? 0) >= (ver.isNew ? CONTACT_NEW - 0.2 : CLIP_OLD);
  const clipWorld = ver.isNew
    ? startedOutside && snap.worldEllipse + 1e-6 < CONTACT_NEW - 0.4
    : snap.worldEllipse < CLIP_OLD;
  const clipScreen = snap.screenEllipse < CLIP_OLD;
  if (clipWorld) {
    metrics.clipWorld += 1;
    metrics.penetrated = true;
  }
  if (clipScreen) metrics.clipScreen += 1;
  if (snap.worldEllipse < 8) metrics.overlapWorld += 1;
  if (snap.screenEllipse < 8) metrics.overlapScreen += 1;
  if (Math.abs(snap.worldEllipse - snap.screenEllipse) > 12 && (snap.talk || snap.screenEllipse < 58)) {
    metrics.talkMismatch += 1;
  }
  const hold = classifyHold(metrics, snap, escape);
  if (hold === 'stuck') {
    metrics.stuck = true;
    metrics.trapped = true;
  }
  return hold;
}

function finishMetrics(metrics) {
  for (const k of ['minWorldEllipse', 'minScreenEllipse', 'minInteractEllipse']) {
    if (!Number.isFinite(metrics[k])) metrics[k] = null;
    else metrics[k] = round1(metrics[k]);
  }
  metrics.maxDrawOffset = round1(metrics.maxDrawOffset);
  metrics.maxPlayerStep = round1(metrics.maxPlayerStep);
  metrics.maxGuardStep = round1(metrics.maxGuardStep);
  metrics.maxHoldStillSec = round1(metrics.maxHoldStillSec);
  metrics.startWorldEllipse = metrics.startWorldEllipse == null ? null : round1(metrics.startWorldEllipse);
  metrics.startScreenEllipse = metrics.startScreenEllipse == null ? null : round1(metrics.startScreenEllipse);
  return metrics;
}

function byName(trials) {
  const out = {};
  for (const t of trials.filter((x) => !x.skipped)) {
    const row = out[t.name] || {
      ran: 0, stuck: 0, clipWorld: 0, clipScreen: 0, waited: 0, talked: 0, resumed: 0,
      minWorld: Infinity, minScreen: Infinity,
    };
    row.ran += 1;
    if (t.metrics.stuck) row.stuck += 1;
    if (t.metrics.clipWorld) row.clipWorld += 1;
    if (t.metrics.clipScreen) row.clipScreen += 1;
    if (t.metrics.waited) row.waited += 1;
    if (t.metrics.talked) row.talked += 1;
    if (t.metrics.resumed) row.resumed += 1;
    row.minWorld = Math.min(row.minWorld, t.metrics.minWorldEllipse ?? Infinity);
    row.minScreen = Math.min(row.minScreen, t.metrics.minScreenEllipse ?? Infinity);
    out[t.name] = row;
  }
  for (const row of Object.values(out)) {
    row.minWorld = Number.isFinite(row.minWorld) ? round1(row.minWorld) : null;
    row.minScreen = Number.isFinite(row.minScreen) ? round1(row.minScreen) : null;
  }
  return out;
}

function clerkGap(ver) {
  const clerk = ver.scene.FOLK.find((q) => q.id === 'clerk');
  const engine = { cityPatrol: new ver.patrol.CityPatrolManager() };
  let closest = Infinity;
  let at = null;
  for (let i = 0; i < 1206; i++) {
    const g = ver.space.patrolPoint(engine);
    const d = ellipse(g, { x: Math.round(clerk.at[0]), y: Math.round(clerk.at[1]) });
    if (d < closest) {
      closest = d;
      at = { phase: round1(engine.cityPatrol.getPhase('eileen')), guard: xy(g) };
    }
    engine.cityPatrol.step(1 / 60);
  }
  return { clerk: { x: Math.round(clerk.at[0]), y: Math.round(clerk.at[1]) }, minEllipse: round1(closest), at };
}

function runUntil(state, seconds, chooser, metrics, trace, failures) {
  const steps = Math.round(seconds / state.dt);
  let lastHold = 'idle';
  for (let i = 0; i < steps; i++) {
    const guard = state.ver.space.patrolPoint(state.engine);
    const v = chooser(state, guard, i);
    const snap = stepFrame(state, v);
    snap._dt = state.dt;
    const escape = snap.holding && snap.playerStep < 0.45 && metrics.holdStillSec > 0.3 ? tryEscape(state) : 99;
    lastHold = observe(metrics, snap, state.ver, escape);
    if (trace.length < 8 || i % 15 === 0 || lastHold === 'stuck' || snap.worldEllipse < 20) {
      trace.push({ ...snap, hold: lastHold, escape: round1(escape) });
    }
    if (lastHold === 'stuck' && !failures.stuck) {
      failures.stuck = { at: xy(state.player), guard: snap.worldFoot, screen: snap.screenFoot, t: snap.t };
    }
    if (metrics.penetrated && !failures.clip) {
      failures.clip = { at: xy(state.player), guard: snap.worldFoot, screen: snap.screenFoot, t: snap.t, world: snap.worldEllipse, screenDist: snap.screenEllipse };
    }
  }
  return lastHold;
}

function scenarioHeadOn(ver, phase, dt, sideName) {
  const engine = { cityPatrol: new ver.patrol.CityPatrolManager({ eileen: phase }) };
  const spec = sideName === 'ahead' ? { kind: 'ahead', dist: 96 } : { kind: 'behind', dist: 96 };
  const placed = placeNear(ver, engine, spec);
  if (!placed) return { skipped: true, reason: 'no-floor' };
  const state = createSim(ver, { phase, player: placed, dt });
  const metrics = emptyMetrics();
  const trace = [];
  const failures = {};
  runUntil(state, 3.2, (st, guard) => toward(st.player, guard), metrics, trace, failures);
  const escaped = tryEscape(state);
  metrics.escapeAfter = round1(escaped);
  if (escaped < 1.2 && metrics.maxHoldStillSec >= 1.2) {
    metrics.stuck = true;
    metrics.trapped = true;
    failures.stuck = failures.stuck || { at: xy(state.player), guard: xy(state.ver.space.patrolPoint(state.engine)), t: round1(state.time) };
  }
  return pack('head-on-' + sideName, phase, dt, placed, metrics, trace, failures, state);
}

function scenarioSide(ver, phase, dt, sideName) {
  const engine = { cityPatrol: new ver.patrol.CityPatrolManager({ eileen: phase }) };
  const placed = placeNear(ver, engine, { kind: sideName, dist: 54 });
  if (!placed) return { skipped: true, reason: 'no-floor' };
  const state = createSim(ver, { phase, player: placed, dt });
  const metrics = emptyMetrics();
  const trace = [];
  const failures = {};
  const dir = sideName === 'north' ? { x: 0, y: 1 } : { x: 0, y: -1 };
  runUntil(state, 2.8, () => dir, metrics, trace, failures);
  metrics.escapeAfter = round1(tryEscape(state));
  return pack('side-' + sideName, phase, dt, placed, metrics, trace, failures, state);
}

function scenarioInterleave(ver, phase, dt) {
  const engine = { cityPatrol: new ver.patrol.CityPatrolManager({ eileen: phase }) };
  const placed = placeNear(ver, engine, { kind: 'south', dist: 56, dx: 0 });
  if (!placed) return { skipped: true, reason: 'no-floor' };
  const state = createSim(ver, { phase, player: placed, dt });
  const metrics = emptyMetrics();
  const trace = [];
  const failures = {};
  runUntil(state, 4.8, (st, guard, i) => {
    const wave = Math.floor((i * st.dt) / 0.55) % 2 === 0 ? -1 : 1;
    return { x: (guard.x - st.player.x) * 0.02, y: wave };
  }, metrics, trace, failures);
  metrics.escapeAfter = round1(tryEscape(state));
  return pack('interleave', phase, dt, placed, metrics, trace, failures, state);
}

function scenarioBlock(ver, phase, dt) {
  const engine = { cityPatrol: new ver.patrol.CityPatrolManager({ eileen: phase }) };
  const actor = engine.cityPatrol.getActor('eileen');
  const placed = placeNear(ver, engine, { kind: 'ahead', dist: actor.moving ? 50 : 52 });
  if (!placed) return { skipped: true, reason: 'no-floor' };
  const state = createSim(ver, { phase, player: placed, dt });
  const metrics = emptyMetrics();
  const trace = [];
  const failures = {};
  let sawWait = false;
  let sawTurn = false;
  let waitX = null;
  const steps = Math.round(4.0 / state.dt);
  for (let i = 0; i < steps; i++) {
    const snap = stepFrame(state, { x: 0, y: 0 });
    snap._dt = state.dt;
    observe(metrics, snap, ver, 99);
    if (trace.length < 8 || i % 15 === 0) trace.push({ ...snap, hold: 'idle', escape: 99 });
    if (snap.state === 'waiting') {
      sawWait = true;
      if (waitX == null) waitX = snap.worldFoot.x;
    }
    if (sawWait && waitX != null && Math.abs(snap.worldFoot.x - waitX) > 0.8) sawTurn = true;
    if (metrics.penetrated && !failures.clip) {
      failures.clip = { at: xy(state.player), guard: snap.worldFoot, screen: snap.screenFoot, t: snap.t, world: snap.worldEllipse, screenDist: snap.screenEllipse };
    }
  }
  metrics.waited = metrics.waited || sawWait;
  metrics.turned = sawTurn;
  // After standing in the way, the player must still be able to walk off.
  const leave = [];
  runUntil(state, 1.6, (st, guard) => ({ x: st.player.x >= guard.x ? 1 : -1, y: 0.15 }), metrics, leave, failures);
  metrics.escapeAfter = round1(tryEscape(state));
  if (metrics.escapeAfter < 1.2) {
    metrics.stuck = true;
    failures.stuck = failures.stuck || { at: xy(state.player), guard: xy(state.ver.space.patrolPoint(state.engine)), t: round1(state.time) };
  }
  return pack('block', phase, dt, placed, metrics, [...trace.slice(0, 12), ...leave.slice(-6)], failures, state);
}

function scenarioTalk(ver, phase, dt) {
  const engine = { cityPatrol: new ver.patrol.CityPatrolManager({ eileen: phase }) };
  const placed = placeNear(ver, engine, { kind: 'south', dist: 30 });
  if (!placed) return { skipped: true, reason: 'no-floor' };
  const state = createSim(ver, { phase, player: placed, dt });
  const metrics = emptyMetrics();
  const trace = [];
  const failures = {};
  runUntil(state, 1.4, (st, guard) => toward(st.player, guard), metrics, trace, failures);
  const before = state.ver.space.patrolPoint(state.engine);
  const can = canTalk(state.player, before);
  metrics.talked = can;
  if (can) {
    const lookX = ver.isNew && ver.space.patrolLookX
      ? ver.space.patrolLookX(state.player.x)
      : 1065 + (state.player.x - 720) / 0.96;
    state.engine.cityPatrol.setPaused('eileen', true, lookX);
    state.talking = true;
    const paused = state.ver.space.patrolPoint(state.engine);
    runUntil(state, 1.0, () => ({ x: 0, y: 0 }), metrics, trace, failures);
    const still = state.ver.space.patrolPoint(state.engine);
    if (ellipse(paused, still) > 0.2) {
      failures.resume = { reason: 'moved-while-talking', paused: xy(paused), still: xy(still) };
    }
    state.engine.cityPatrol.setPaused('eileen', false);
    state.talking = false;
    const resumeTrace = [];
    runUntil(state, 1.8, (st, guard) => ({ x: st.player.x >= guard.x ? 1 : -1, y: 0.2 }), metrics, resumeTrace, failures);
    metrics.resumed = resumeTrace.some((r) => r.guardStep > 0.05 || r.state === 'dwelling' || r.state === 'walking' || r.state === 'waiting');
    metrics.escapeAfter = round1(tryEscape(state));
    if (metrics.escapeAfter < 1.2) {
      metrics.stuck = true;
      failures.stuck = failures.stuck || { at: xy(state.player), guard: xy(state.ver.space.patrolPoint(state.engine)), t: round1(state.time) };
    }
    trace.push(...resumeTrace.slice(-6));
  }
  return pack('talk-resume', phase, dt, placed, metrics, trace, failures, state);
}

function pack(name, phase, dt, placed, metrics, trace, failures, state) {
  const guard = state.ver.space.patrolPoint(state.engine);
  return {
    name,
    phase: round1(phase),
    dt,
    start: xy(placed),
    endPlayer: xy(state.player),
    endGuard: xy(guard),
    metrics: finishMetrics(metrics),
    failures,
    trace: trace.slice(0, 24),
  };
}

function phasesFor(loop, rng) {
  const grid = [];
  for (let t = 0; t < loop - 1e-6; t += 0.5) grid.push(Number(t.toFixed(2)));
  const extra = [];
  for (let i = 0; i < 16; i++) extra.push(Number((rng() * loop).toFixed(2)));
  return { grid, extra, all: [...grid, ...extra] };
}

function summarize(trials) {
  const ran = trials.filter((t) => !t.skipped);
  const stuck = ran.filter((t) => t.metrics.stuck);
  const clipWorld = ran.filter((t) => t.metrics.clipWorld > 0);
  const clipScreen = ran.filter((t) => t.metrics.clipScreen > 0);
  const overlapWorld = ran.filter((t) => t.metrics.overlapWorld > 0);
  const overlapScreen = ran.filter((t) => t.metrics.overlapScreen > 0);
  const waited = ran.filter((t) => t.metrics.waited);
  const talkMismatch = ran.filter((t) => t.metrics.talkMismatch > 0);
  const minWorld = Math.min(...ran.map((t) => t.metrics.minWorldEllipse ?? Infinity));
  const minScreen = Math.min(...ran.map((t) => t.metrics.minScreenEllipse ?? Infinity));
  return {
    trials: trials.length,
    ran: ran.length,
    skipped: trials.length - ran.length,
    stuck: stuck.length,
    clipWorld: clipWorld.length,
    clipScreen: clipScreen.length,
    overlapWorld: overlapWorld.length,
    overlapScreen: overlapScreen.length,
    waited: waited.length,
    talked: ran.filter((t) => t.metrics.talked).length,
    resumed: ran.filter((t) => t.metrics.resumed).length,
    talkMismatch: talkMismatch.length,
    minWorldEllipse: Number.isFinite(minWorld) ? round1(minWorld) : null,
    minScreenEllipse: Number.isFinite(minScreen) ? round1(minScreen) : null,
    maxDrawOffset: round1(Math.max(0, ...ran.map((t) => t.metrics.maxDrawOffset))),
    maxPlayerStep: round1(Math.max(0, ...ran.map((t) => t.metrics.maxPlayerStep))),
    maxGuardStep: round1(Math.max(0, ...ran.map((t) => t.metrics.maxGuardStep))),
  };
}

function pickFails(trials, pred, n = 12) {
  return trials.filter((t) => !t.skipped && pred(t)).slice(0, n).map((t) => ({
    name: t.name,
    phase: t.phase,
    dt: t.dt,
    start: t.start,
    endPlayer: t.endPlayer,
    endGuard: t.endGuard,
    metrics: t.metrics,
    failures: t.failures,
    repro: shortest(t),
  }));
}

function shortest(t) {
  const steps = [
    `把巡逻相位设为 ${t.phase}s`,
    `玩家站到 (${t.start.x}, ${t.start.y})`,
  ];
  if (t.name.startsWith('head-on')) steps.push('朝艾琳方向按住前进，顶住约 3 秒');
  else if (t.name.startsWith('side')) steps.push(t.name.endsWith('north') ? '从北侧向下挤向艾琳' : '从南侧向上挤向艾琳');
  else if (t.name === 'interleave') steps.push('在艾琳路线南北两侧反复穿过约 5 秒');
  else if (t.name === 'block') steps.push('站在她前方不动 4 秒，再向外侧走开');
  else if (t.name === 'talk-resume') steps.push('走近交谈，关闭对话后再走开');
  if (t.failures.stuck) steps.push(`卡在玩家 (${t.failures.stuck.at.x}, ${t.failures.stuck.at.y})，艾琳 (${t.failures.stuck.guard.x}, ${t.failures.stuck.guard.y})`);
  if (t.failures.clip) steps.push(`穿人/重叠出现在玩家 (${t.failures.clip.at.x}, ${t.failures.clip.at.y})，世界脚点 (${t.failures.clip.guard.x}, ${t.failures.clip.guard.y})，屏幕脚点 (${t.failures.clip.screen.x}, ${t.failures.clip.screen.y})`);
  return steps;
}

const ver = await loadVersion(ROOT);
const loop = ver.patrol.evaluatePatrolAt('eileen', 0).loopDuration;
const rng = mulberry32(SEED_USED);
const { grid, extra, all } = phasesFor(loop, rng);
const dts = [DT60, DT30];
const trials = [];

for (const dt of dts) {
  for (const phase of all) {
    trials.push(scenarioHeadOn(ver, phase, dt, 'ahead'));
    trials.push(scenarioHeadOn(ver, phase, dt, 'behind'));
    trials.push(scenarioSide(ver, phase, dt, 'north'));
    trials.push(scenarioSide(ver, phase, dt, 'south'));
    trials.push(scenarioInterleave(ver, phase, dt));
    trials.push(scenarioBlock(ver, phase, dt));
    trials.push(scenarioTalk(ver, phase, dt));
  }
}

const summary = summarize(trials);
const stuckCases = pickFails(trials, (t) => t.metrics.stuck, 20);
const clipCases = pickFails(trials, (t) => t.metrics.clipWorld > 0 || t.metrics.clipScreen > 0, 20);
const mismatchCases = pickFails(trials, (t) => t.metrics.talkMismatch > 0, 12);
const waitCases = pickFails(trials, (t) => t.name === 'block' && t.metrics.waited, 8);
const dwellCases = pickFails(trials, (t) => t.metrics.dwelled && t.metrics.maxHoldStillSec >= 1 && !t.metrics.stuck, 8);

mkdirSync(OUT, { recursive: true });
const report = {
  label: LABEL,
  root: ROOT,
  commitHint: LABEL,
  isNew: ver.isNew,
  seed: SEED_USED,
  loopDuration: loop,
  dt: dts,
  phases: { grid: grid.length, extra: extra.length, all: all.length, values: all },
  scenariosPerPhase: 7,
  sampleSize: trials.filter((t) => !t.skipped).length,
  skipped: trials.filter((t) => t.skipped).length,
  summary,
  byScenario: byName(trials),
  clerkGap: clerkGap(ver),
  canStickPlayer: stuckCases.length > 0,
  stuckCases,
  clipCases,
  mismatchCases,
  waitCases,
  dwellCases,
};
writeFileSync(resolve(OUT, 'summary.json'), JSON.stringify(report, null, 2));
writeFileSync(resolve(OUT, 'failures.json'), JSON.stringify({ stuckCases, clipCases, mismatchCases }, null, 2));

const samplePool = [...stuckCases, ...clipCases, ...waitCases, ...dwellCases];
const traces = samplePool.slice(0, 4).map((c) => {
  const full = trials.find((t) => t.name === c.name && t.phase === c.phase && t.dt === c.dt);
  return { name: c.name, phase: c.phase, dt: c.dt, start: c.start, repro: c.repro, trace: (full?.trace ?? []).slice(0, 10) };
});
writeFileSync(resolve(OUT, 'traces.json'), JSON.stringify(traces, null, 2));

console.log(JSON.stringify({
  label: LABEL,
  isNew: ver.isNew,
  seed: SEED_USED,
  sampleSize: report.sampleSize,
  skipped: report.skipped,
  canStickPlayer: report.canStickPlayer,
  summary,
  stuck: stuckCases.length,
  clip: clipCases.length,
  mismatch: mismatchCases.length,
}, null, 2));
