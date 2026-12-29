import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  CIRCUITS, DT, SEED, emptyMin, keepMin, loadRoot, loopDuration, distPointPoly, distSeg,
  metric, round4, streetProps, settleDrawOffset, lookX, guideEileen, mulberry32,
  verifiedSwordState, sourceChecks,
} from './measure.mjs';

function parseArgs(argv) {
  const out = { root: null, outDir: null, ver: null, sha: null };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root') out.root = argv[++i];
    else if (a === '--out') out.outDir = argv[++i];
    else if (a === '--ver') out.ver = argv[++i];
    else if (a === '--sha') out.sha = argv[++i];
  }
  if (!out.root || !out.outDir || !out.ver || !out.sha) {
    throw new Error('usage: run-audit.mjs --ver old|new --sha <sha> --root <worktree> --out <dir>');
  }
  return out;
}

function assertSha(root, sha) {
  const got = execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();
  if (got !== sha) throw new Error(`worktree ${root} is ${got}, expected ${sha}`);
  return got;
}

function pointClearance(gx, gy, props) {
  const clerkD = Math.hypot(gx - props.clerk.at[0], gy - props.clerk.at[1]);
  const lamp = distPointPoly(gx, gy, props.lamp.poly);
  const fountain = distPointPoly(gx, gy, props.fountain.poly);
  const notice = distPointPoly(gx, gy, props.noticeBoard.poly);
  const lionWestBase = distSeg(gx, gy, props.lionWest.base[0], props.lionWest.base[1]);
  const lionEastBase = distSeg(gx, gy, props.lionEast.base[0], props.lionEast.base[1]);
  const lionWestSolid = props.lionWest.stair ? distPointPoly(gx, gy, props.lionWest.stair) : null;
  const lionEastSolid = props.lionEast.stair ? distPointPoly(gx, gy, props.lionEast.stair) : null;
  return { clerkD, lamp, fountain, notice, lionWestBase, lionEastBase, lionWestSolid, lionEastSolid };
}

function snapshot(t, g, extra = {}) {
  return { t: round4(t), gx: round4(g.x), gy: round4(g.y), ...extra };
}

export async function runAudit(argv = process.argv) {
  const args = parseArgs(argv);
  const sha = assertSha(args.root, args.sha);
  const bundle = await loadRoot(args.root);
  const { scene, space, patrol, facts } = bundle;
  const props = streetProps(scene, bundle.art);
  const loop = loopDuration(patrol.CITY_PATROL_ROUTES.eileen);
  const steps = Math.ceil(loop / DT) * CIRCUITS;
  const rng = mulberry32(SEED);

  const sim = {
    clerk: emptyMin(),
    lamp: emptyMin(),
    fountain: emptyMin(),
    noticeBoard: emptyMin(),
    lionWestBase: emptyMin(),
    lionEastBase: emptyMin(),
    lionWestSolid: emptyMin(),
    lionEastSolid: emptyMin(),
    overall: emptyMin(),
  };
  const failures = [];
  let offFloor = 0;
  let samples = 0;
  let clerkWithin27 = 0;
  const bbox = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };

  for (let i = 0; i < steps; i++) {
    const t = i * DT;
    const actor = patrol.evaluatePatrolAt('eileen', t);
    const g = space.patrolPoint({ cityPatrol: { getActor: () => actor } });
    samples++;
    bbox.minX = Math.min(bbox.minX, g.x); bbox.maxX = Math.max(bbox.maxX, g.x);
    bbox.minY = Math.min(bbox.minY, g.y); bbox.maxY = Math.max(bbox.maxY, g.y);
    const on = scene.onFloor('front', g.x, g.y);
    if (!on) {
      offFloor++;
      if (failures.length < 12) failures.push({ kind: 'sim-off-floor', ...snapshot(t, g) });
    }
    const c = pointClearance(g.x, g.y, props);
    if (c.clerkD < 27) clerkWithin27++;
    keepMin(sim.clerk, { d: c.clerkD, ...snapshot(t, g), target: props.clerk.at });
    keepMin(sim.lamp, { d: c.lamp.d, inside: c.lamp.inside, hit: c.lamp.hit, ...snapshot(t, g) });
    keepMin(sim.fountain, { d: c.fountain.d, inside: c.fountain.inside, hit: c.fountain.hit, ...snapshot(t, g) });
    keepMin(sim.noticeBoard, { d: c.notice.d, inside: c.notice.inside, hit: c.notice.hit, ...snapshot(t, g) });
    keepMin(sim.lionWestBase, { d: c.lionWestBase, ...snapshot(t, g), base: props.lionWest.base });
    keepMin(sim.lionEastBase, { d: c.lionEastBase, ...snapshot(t, g), base: props.lionEast.base });
    if (c.lionWestSolid) keepMin(sim.lionWestSolid, { d: c.lionWestSolid.d, inside: c.lionWestSolid.inside, hit: c.lionWestSolid.hit, ...snapshot(t, g) });
    if (c.lionEastSolid) keepMin(sim.lionEastSolid, { d: c.lionEastSolid.d, inside: c.lionEastSolid.inside, hit: c.lionEastSolid.hit, ...snapshot(t, g) });

    const named = [
      ['clerk', c.clerkD],
      ['lamp', c.lamp.d],
      ['fountain', c.fountain.d],
      ['lionWestBase', c.lionWestBase],
      ['lionEastBase', c.lionEastBase],
    ];
    if (c.lionWestSolid) named.push(['lionWestSolid', c.lionWestSolid.d]);
    if (c.lionEastSolid) named.push(['lionEastSolid', c.lionEastSolid.d]);
    for (const [name, d] of named) {
      if (d < sim.overall.d) sim.overall = { d, name, ...snapshot(t, g) };
    }

    if (c.clerkD < 27) {
      if (!failures.some((f) => f.kind === 'sim-clerk-overlap')) {
        failures.push({
          kind: 'sim-clerk-overlap',
          ...snapshot(t, g),
          clerk: props.clerk.at,
          dist: round4(c.clerkD),
          metric: round4(metric(g.x, g.y, props.clerk.at[0], props.clerk.at[1])),
        });
      }
    }
    if (c.lamp.inside || c.fountain.inside || c.lionWestSolid?.inside || c.lionEastSolid?.inside) {
      failures.push({ kind: 'sim-inside-solid', ...snapshot(t, g), lamp: c.lamp.inside, fountain: c.fountain.inside });
    }
  }

  const pinActor = patrol.EILEEN_STOP;
  const pin = space.patrolPoint({ cityPatrol: { getActor: () => pinActor } });
  let pinTalk = Infinity, pinTalkAt = null;
  for (let i = 0; i < steps; i++) {
    const actor = patrol.evaluatePatrolAt('eileen', i * DT);
    const g = space.patrolPoint({ cityPatrol: { getActor: () => actor } });
    const d = Math.hypot(pin.x - g.x, (pin.y - g.y) * 1.5);
    if (d < pinTalk) { pinTalk = d; pinTalkAt = snapshot(i * DT, g); }
  }

  let clash = { samples: 0, eileenStealsClerkTalk: 0, first: null };
  for (let i = 0; i < steps; i++) {
    const actor = patrol.evaluatePatrolAt('eileen', i * DT);
    const g = space.patrolPoint({ cityPatrol: { getActor: () => actor } });
    const stand = props.clerk.at;
    const dE = Math.hypot(g.x - stand[0], (g.y - stand[1]) * 1.5);
    if (dE < 58) {
      clash.samples++;
      if (dE < 52) {
        clash.eileenStealsClerkTalk++;
        if (!clash.first) clash.first = { ...snapshot(i * DT, g), dE: round4(dE), clerk: stand };
      }
    }
  }

  const face = [];
  for (const phase of [0, 3.4, 6.2, 10.1, 14.4, 18.9]) {
    const actor = patrol.evaluatePatrolAt('eileen', phase);
    const g = space.patrolPoint({ cityPatrol: { getActor: () => actor } });
    for (const px of [g.x - 36, g.x + 36]) {
      const mgr = new patrol.CityPatrolManager({ eileen: phase });
      const look = lookX(args.ver, space, px);
      mgr.setPaused('eileen', true, look);
      const paused = mgr.getActor('eileen');
      const expectStreet = px >= g.x ? 1 : -1;
      face.push({
        phase, playerX: round4(px), guardX: round4(g.x), look: round4(look),
        facing: paused.facing, expectStreet, match: paused.facing === expectStreet,
      });
    }
  }

  let guideWrong = { count: 0, samples: 0, first: null };
  for (let i = 0; i < Math.ceil(loop / DT); i++) {
    const actor = patrol.evaluatePatrolAt('eileen', i * DT);
    const g = space.patrolPoint({ cityPatrol: { getActor: () => actor } });
    const px = g.x - 20;
    guideWrong.samples++;
    if (px > 915 && g.x > px) {
      guideWrong.count++;
      if (!guideWrong.first) guideWrong.first = { t: round4(i * DT), playerX: round4(px), guardX: round4(g.x), text: guideEileen(px) };
    }
  }

  const src = sourceChecks(bundle);
  const swordEmpty = facts.verifyOrderDelivery({}, 'order-small-guild-01');
  const swordFlag = facts.verifyOrderDelivery({ social: { smallGuild: { smallOrderDone: true } } }, 'order-small-guild-01');
  const swordOk = facts.verifyOrderDelivery(verifiedSwordState(), 'order-small-guild-01');

  let draw = null;
  if (src.hasDrawOffset) {
    const players = [];
    for (let x = 680; x <= 920; x += 8) {
      for (let y = 500; y <= 580; y += 8) {
        if (scene.onFloor('front', x, y)) players.push({ x, y, kind: 'grid' });
      }
    }
    for (let i = 0; i < 80; i++) {
      const x = 680 + rng() * 240;
      const y = 500 + rng() * 80;
      if (scene.onFloor('front', x, y)) players.push({ x, y, kind: 'seeded' });
    }
    players.push({ x: props.clerk.at[0], y: props.clerk.at[1] + 20, kind: 'clerk' });
    players.push({ x: pin.x, y: pin.y, kind: 'pin' });

    const worst = {
      clerk: emptyMin(), lamp: emptyMin(), fountain: emptyMin(),
      lionWestBase: emptyMin(), lionEastBase: emptyMin(), overall: emptyMin(),
    };
    let drawSamples = 0, drawnOffFloor = 0, firstOff = null, firstInside = null;
    const patrolStride = 2;
    for (let i = 0; i < steps; i += patrolStride) {
      const t = i * DT;
      const actor = patrol.evaluatePatrolAt('eileen', t);
      const g = space.patrolPoint({ cityPatrol: { getActor: () => actor } });
      for (const p of players) {
        const off = settleDrawOffset(g, p);
        const drawn = { x: g.x + off, y: g.y };
        drawSamples++;
        if (!scene.onFloor('front', drawn.x, drawn.y)) {
          drawnOffFloor++;
          if (!firstOff) firstOff = { t: round4(t), sim: [round4(g.x), round4(g.y)], drawn: [round4(drawn.x), round4(drawn.y)], player: [round4(p.x), round4(p.y)], off: round4(off) };
        }
        const c = pointClearance(drawn.x, drawn.y, props);
        const rec = { t: round4(t), sim: [round4(g.x), round4(g.y)], drawn: [round4(drawn.x), round4(drawn.y)], player: [round4(p.x), round4(p.y)], off: round4(off) };
        keepMin(worst.clerk, { d: c.clerkD, ...rec });
        keepMin(worst.lamp, { d: c.lamp.d, inside: c.lamp.inside, ...rec });
        keepMin(worst.fountain, { d: c.fountain.d, ...rec });
        keepMin(worst.lionWestBase, { d: c.lionWestBase, ...rec });
        keepMin(worst.lionEastBase, { d: c.lionEastBase, ...rec });
        const named = [['clerk', c.clerkD], ['lamp', c.lamp.d], ['fountain', c.fountain.d], ['lionWestBase', c.lionWestBase], ['lionEastBase', c.lionEastBase]];
        for (const [name, d] of named) if (d < worst.overall.d) worst.overall = { d, name, ...rec };
        if ((c.lamp.inside || c.fountain.inside) && !firstInside) firstInside = { ...rec, lamp: c.lamp.inside, fountain: c.fountain.inside };
      }
    }
    draw = {
      playerCount: players.length,
      drawSamples,
      drawnOffFloor,
      firstOff,
      firstInside,
      worst: roundMins(worst),
    };
    if (firstOff) failures.push({ kind: 'drawn-off-floor', ...firstOff });
    if (worst.clerk.d < 27) failures.push({ kind: 'drawn-clerk-overlap', ...worst.clerk, d: round4(worst.clerk.d) });
  }

  if (clash.eileenStealsClerkTalk) failures.push({ kind: 'clerk-talk-stolen', ...clash.first, stolen: clash.eileenStealsClerkTalk, overlapTalkSamples: clash.samples });
  if (src.pausedLooksDown) failures.push({ kind: 'talk-facing-looks-down', note: 'setPaused 算出朝向，街上绘制在 paused 时强制 look(down)' });
  if (guideWrong.count) failures.push({ kind: 'journal-guide-mismatch', ...guideWrong.first, count: guideWrong.count, samples: guideWrong.samples });
  if (sim.lamp.d < 42 && args.ver === 'new') failures.push({ kind: 'lamp-clearance-below-guardSpace', d: round4(sim.lamp.d), ...snapshot(sim.lamp.t, { x: sim.lamp.gx, y: sim.lamp.gy }), guardSpace: 42 });

  const result = {
    ver: args.ver,
    sha,
    seed: SEED,
    dt: DT,
    circuits: CIRCUITS,
    loopSec: round4(loop),
    sampleCount: samples,
    bbox: { minX: round4(bbox.minX), maxX: round4(bbox.maxX), minY: round4(bbox.minY), maxY: round4(bbox.maxY) },
    props: {
      clerk: props.clerk.at,
      lampCenter: props.lamp.center,
      fountainCenter: props.fountain.center,
      lionWestBase: props.lionWest.base,
      lionEastBase: props.lionEast.base,
    },
    simClearance: roundMins(sim),
    offFloor,
    journal: {
      worldPin: pinActor,
      streetPin: { x: round4(pin.x), y: round4(pin.y) },
      pinOnFloor: scene.onFloor('front', pin.x, pin.y),
      closestTalkMetric: round4(pinTalk),
      closestTalkAt: pinTalkAt,
      canTalkFromPin: pinTalk < 58,
    },
    clerkWithin27,
    clerkTalkClash: clash,
    facing: {
      setPausedMatchesStreetSide: face.every((f) => f.match),
      samples: face,
      streetSpriteLooksDownWhenPaused: src.pausedLooksDown,
    },
    sword: {
      emptyVerified: swordEmpty.verified,
      flagOnly: { verified: swordFlag.verified, status: swordFlag.status },
      delivered: { verified: swordOk.verified, itemId: swordOk.itemId, patternId: swordOk.patternId },
      source: src,
    },
    guideWrong,
    draw,
    failureCount: failures.length,
  };

  mkdirSync(args.outDir, { recursive: true });
  writeFileSync(join(args.outDir, 'result.json'), JSON.stringify(result, null, 2) + '\n');
  writeFileSync(join(args.outDir, 'failures.json'), JSON.stringify({ ver: args.ver, sha, seed: SEED, failures }, null, 2) + '\n');
  return result;
}

function roundMins(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (!v || v.d === Infinity || v.d == null) { out[k] = { d: null, absent: true }; continue; }
    out[k] = { ...v, d: round4(v.d) };
    if (v.metric) out[k].metric = round4(v.metric);
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await runAudit(process.argv);
  console.log(JSON.stringify({
    ver: result.ver,
    sha: result.sha,
    seed: result.seed,
    sampleCount: result.sampleCount,
    overall: result.simClearance.overall,
    drawOverall: result.draw?.worst?.overall || null,
    journal: result.journal,
    failureCount: result.failureCount,
  }, null, 2));
}
