#!/usr/bin/env node
import { join } from 'node:path';
import {
  freshWorld, repairBran, takeSlip, returnSlip, forgeSword, deliver, consign,
  surplus, persistReload, cashOk, snapshotState,
} from '../../lib/world.mjs';
import { rngFor, pick } from '../../lib/rng.mjs';
import { writeJson, writeText, parseArgs } from '../../lib/io.mjs';
import { GROUPS, RESULTS, REPLAY } from '../../lib/paths.mjs';

const ACTIONS = [
  'bran', 'takePatrol', 'returnSlip', 'forge91w', 'forge82l', 'deliverPatrol',
  'takeDep', 'refundDep', 'consignLast', 'surplusLast', 'equipLast', 'reload',
  'doubleDeliver', 'forgeNoStock',
];

async function apply(m, action, bag) {
  const s = m.state.getWorldState();
  const last = bag.lastItem;
  if (action === 'bran') return repairBran(m);
  if (action === 'takePatrol') return takeSlip(m, 'smallGuildBatch');
  if (action === 'returnSlip') return returnSlip(m);
  if (action === 'forge91w') {
    const r = forgeSword(m, { iron: 9, steel: 1 }, { handle: 'wood', skilled: false, opId: `op-${bag.seq++}` });
    if (r.ok) bag.lastItem = r.itemId;
    return r;
  }
  if (action === 'forge82l') {
    const r = forgeSword(m, { iron: 8, steel: 2 }, { handle: 'leather', skilled: false, opId: `op-${bag.seq++}` });
    if (r.ok) bag.lastItem = r.itemId;
    return r;
  }
  if (action === 'deliverPatrol' && last) return deliver(m, last, 'smallGuildBatch');
  if (action === 'takeDep') return m.tx.takeSmallGuildDeposit();
  if (action === 'refundDep') return m.tx.refundSmallGuildDeposit();
  if (action === 'consignLast' && last) return consign(m, last);
  if (action === 'surplusLast' && last) return surplus(m, last);
  if (action === 'equipLast' && last) return m.tx.applyItemDestination(last, 'equip:smith');
  if (action === 'reload') { persistReload(m); return { ok: true, reloaded: true }; }
  if (action === 'doubleDeliver' && last) return deliver(m, last, 'smallGuildBatch');
  if (action === 'forgeNoStock') {
    return forgeSword(m, { iron: 0, steel: 10 }, { handle: 'wood', skilled: false, opId: `bad-${bag.seq++}` });
  }
  return { ok: false, reason: 'noop', gold: s.gold };
}

function ownerUnique(state) {
  const ids = Object.keys(state.items);
  return ids.length === new Set(ids).size;
}

export async function runH({ mode = 'quick', seed = 104729 } = {}) {
  const t0 = Date.now();
  const n = mode === 'full' ? 100000 : 250;
  const rng = rngFor(seed, 'H');
  let valid = 0;
  let cashFail = 0;
  let dupOwner = 0;
  let reloadMismatch = 0;
  const failures = [];

  for (let i = 0; i < n; i++) {
    const m = await freshWorld();
    const bag = { lastItem: null, seq: 1 };
    const len = 4 + Math.floor(rng() * 8);
    const trace = [];
    for (let k = 0; k < len; k++) {
      const action = pick(rng, ACTIONS);
      const before = snapshotState(m);
      const res = await Promise.resolve(apply(m, action, bag));
      const after = snapshotState(m);
      const cash = cashOk(m);
      if (!cash.ok) cashFail += 1;
      if (!ownerUnique(m.state.getWorldState())) dupOwner += 1;
      if (action === 'reload') {
        if (before.gold !== after.gold || before.materials.iron !== after.materials.iron) reloadMismatch += 1;
      }
      trace.push({ action, ok: res?.ok !== false, gold: after.gold });
    }
    valid += 1;
    if ((cashFail || reloadMismatch) && failures.length < 8) {
      failures.push({ i, trace, cash: cashOk(m) });
    }
  }

  // H3 targeted cases
  const m = await freshWorld();
  repairBran(m);
  const f = forgeSword(m, { iron: 9, steel: 1 }, { handle: 'wood', skilled: false, opId: 'same-op' });
  const dup = forgeSword(m, { iron: 9, steel: 1 }, { handle: 'wood', skilled: false, opId: 'same-op' });
  takeSlip(m, 'smallGuildBatch');
  deliver(m, f.itemId, 'smallGuildBatch');
  m.tx.takeSmallGuildDeposit();
  persistReload(m);
  const held = m.state.getWorldState().social.smallGuild.depositActive;
  const goldHeld = m.state.getWorldState().gold;
  const starter = m.state.getWorldState().items['sw-starter-01'];

  const summary = {
    group: 'H',
    mode,
    seed,
    n,
    valid,
    elapsedMs: Date.now() - t0,
    cashFail,
    dupOwner,
    reloadMismatch,
    targeted: {
      duplicateOpRejected: dup.ok === false,
      depositHeldAfterReload: held?.status === 'held',
      goldHeld,
      starterStillPresent: Boolean(starter),
      firstSwordOwner: m.state.getWorldState().items[f.itemId]?.owner,
    },
    failures,
    passed: valid === n && cashFail === 0 && dupOwner === 0 && reloadMismatch === 0 && dup.ok === false,
  };
  writeJson(join(GROUPS, 'H', 'summary.json'), summary);
  writeJson(join(REPLAY, 'h-failures.json'), failures);
  writeJson(join(RESULTS, 'h-min-fail.json'), failures[0] || { none: true, targeted: summary.targeted });
  writeText(join(GROUPS, 'H', 'PROGRESS.md'), [
    '# H 稳健性',
    '',
    `- 状态：${summary.passed ? '通过' : '未过'}`,
    `- 命令：\`node docs/collab/grok/round2/groups/H/run.mjs --${mode} --seed ${seed}\``,
    `- 有效轨迹：${valid} 现金失败 ${cashFail} 重载偏差 ${reloadMismatch}`,
    '',
  ].join('\n'));
  return summary;
}

const isMain = process.argv[1] && process.argv[1].endsWith('groups/H/run.mjs');
if (isMain) {
  const args = parseArgs();
  const s = await runH({ mode: args.mode, seed: args.seed });
  console.log(JSON.stringify({ group: 'H', passed: s.passed, n: s.n, cashFail: s.cashFail, ms: s.elapsedMs }));
  process.exit(s.passed ? 0 : 1);
}
