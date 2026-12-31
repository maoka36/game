// Single Authoritative Forge Commit & Item Destination Transaction Layer (R02, R03, R04, R15).
// Enforces ALL invariants in ONE place:
//   - NEVER clamps negative materials to 0 (`Math.max(0, ...)` forbidden!).
//   - Checks exact 10-slot materials (including alloys & unreserved stock), unique opId, and `formed === true`.
//   - Blocks unformed blanks (`formed === false`) from equip, Bran assignment, delivery, surplus sale, or guild consignment!
//   - Enforces strict single-owner transitions (`warehouse` -> `equipped:smith` | `equipped:bran` | `consigned:guild` | `sold:<buyerId>`).
//   - Separates creatorName, firstWielder (null until actually equipped/delivered, never overwritten once set!), and buyerId/buyerOrg!

import { appendCashMut, commitAtomicWorldTx, getWorldState, mutateWorld } from './state.js';
import { consumeMaterialUnifiedMut, syncMaterialsView } from './inventory.js';
import { GRADE_META, HANDLE_LABELS } from '../../data/preview.js';
import { FORGE_PROFILES, checkForgeMaterialAvailability, checkHiddenPatternDiscovery, computeBilletMetrics, evaluateCraftOrder } from './forge-rules.js';
import { learnedRecipe } from './recipe-book.js';
import { expandRecipeToSlots, getOrderSpecById, regularOrder, GRIP_LABELS } from './forge-data.js';

/**
 * R02: Atomically validates & commits ONE real forged sword from a 10-slot recipe.
 * Fails cleanly (ZERO material deducted, ZERO item created, ZERO unlocks/discoveries) if:
 *   - opId already committed (rapid double-click guard)
 *   - !technique.formed (0-hit / unshaped blank!)
 *   - ANY material in `metrics.counts` is short by even 1 unit!
 */
export function commitForgedSword({
  opId,
  metrics,
  technique,
  profileId = 'light',
  handleChoice = 'leather',
  keepRidge = false,
  guardFold = 'standard',
  namePrefix = '',
  nameSuffix = '',
  look = null, // how this exact blade was hammered, for the painter
  history = null,
  workshopPattern = null, // Optional post-chapter pattern, resolved from the final billet in workshop/
  commission = null, // an order spec whose client brought the metal: no stock is touched, the sword is theirs
}) {
  const s = getWorldState();
  if (opId && Array.isArray(s.forge.committedOps) && s.forge.committedOps.includes(opId)) {
    return { ok: false, reason: 'duplicate_op' };
  }
  if (!metrics || metrics.slotCount !== 10) {
    return { ok: false, reason: 'invalid_slots' };
  }
  if (!technique || technique.formed !== true) {
    return { ok: false, reason: 'unformed' };
  }

  // Strict pre-commit stock check (NEVER clamps negative!)
  const avail = checkForgeMaterialAvailability(commission ? commission.suppliedCounts : s.materials, metrics.counts);
  if (!avail.ok) {
    return { ok: false, reason: 'insufficient_materials', missing: avail.missing };
  }

  const prof = FORGE_PROFILES[profileId] || FORGE_PROFILES.light;
  const discovered = checkHiddenPatternDiscovery({ metrics, technique, keepRidge, guardFold }) ||
    (!commission && workshopPattern ? workshopPattern : null);
  const isFirstDiscovery = Boolean(
    discovered && !s.forge.discoveredPatterns.some((d) => d.patternId === discovered.patternId)
  );

  const gm = GRADE_META[technique.grade] || GRADE_META[0];
  const hTxt = HANDLE_LABELS[handleChoice] || '木柄';
  const itemId = `sw-forged-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

  const chosenCustomName = (namePrefix && nameSuffix)
    ? `${namePrefix}·${nameSuffix}`
    : (discovered ? `${discovered.name}·${gm.name}` : null);

  const primaryRecipeLabel = metrics.isPureGold
    ? '十格纯金仪剑'
    : discovered
      ? `${discovered.name}（重${technique.finalWeight}）`
      : metrics.counts.iron === 10
        ? '十份轻铁'
        : `手打${metrics.pureSteel}钢${metrics.counts.iron || 0}铁`;

  const newItem = {
    itemId,
    kind: 'sword',
    patternId: discovered ? discovered.patternId : 'standard',
    patternName: discovered ? discovered.name : GRIP_LABELS[prof.grip],
    profileId: prof.id,
    grip: prof.grip,
    customName: chosenCustomName,
    label: `${primaryRecipeLabel} · ${gm.tier}${hTxt}${prof.grip === 'two' ? '重剑' : '剑'}`,
    creatorId: s.smith.smithId,
    creatorName: s.smith.name,
    makerMark: `${s.smith.name}·${s.smith.makerMark}`,
    grade: technique.grade,
    handle: handleChoice,
    weight: technique.finalWeight,
    steel: metrics.pureSteel,
    pureSteel: metrics.pureSteel,
    steelEquiv: metrics.steelEquiv,
    sharpness: technique.finalSharpness,
    toughness: technique.finalToughness,
    materialCost: metrics.materialCost,
    materialCounts: { ...metrics.counts },
    isPureGold: metrics.isPureGold,
    formed: true,
    fit: technique.fit,
    technique: { ...technique },
    ...(look ? { look } : {}),
    ...(history ? { history } : {}),
    ...(commission ? { commissionOrderId: commission.orderId } : {}),
    ...(commission?.suppliedBy ? { suppliedBy: commission.suppliedBy } : {}),
    ...(commission?.suppliedCounts ? { suppliedCounts: { ...commission.suppliedCounts } } : {}),
    ...(Number.isFinite(commission?.suppliedMaterialCost) ? { suppliedMaterialCost: commission.suppliedMaterialCost } : {}),
    owner: commission ? 'reserved' : 'warehouse',
    // R15: Unused sword has null firstWielder; set strictly on first actual equip or customer delivery!
    firstWielder: null,
    forgeSeq: (s.forge.forgeCount || 0) + 1,
  };

  return commitAtomicWorldTx((st) => {
    // Re-verify inside atomic mutation callback (eliminates any concurrent/stale-stock race!)
    if (opId && st.forge.committedOps.includes(opId)) {
      return { ok: false, reason: 'duplicate_op' };
    }
    syncMaterialsView(st);
    if (!commission) {
      const recheck = checkForgeMaterialAvailability(st.materials, metrics.counts);
      if (!recheck.ok) return { ok: false, reason: 'insufficient_materials', missing: recheck.missing };

      // R05: Deduct from real disjoint physical containers (warehouse first, then carried bag slots!)
      // So ore mined into bag (e.g. 4 mithril for Swallow Return) is TRULY consumed from bag!
      for (const [matId, qty] of Object.entries(metrics.counts)) {
        const cRes = consumeMaterialUnifiedMut(st, matId, qty, { prefer: 'warehouse', reason: `forge:${itemId}` });
        if (!cRes.ok) return { ok: false, reason: 'insufficient_materials' };
      }
    }

    if (opId) {
      st.forge.committedOps.push(opId);
      if (st.forge.committedOps.length > 64) st.forge.committedOps.shift();
    }

    st.items[itemId] = newItem;
    st.forge.forgeCount = (st.forge.forgeCount || 0) + 1;
    st.forge.firstIronDone = true;
    // Every forge now quenches and grinds by hand. The flags stay for older screens and saves.
    st.forge.quenchUnlocked = true;
    if (st.forge.forgeCount >= 2 || (technique.quenchScore || 0) > 0) {
      st.forge.honeUnlocked = true;
    }
    if (!commission) {
      st.forge.draftSlots = null;
      st.forge.draftState = null;
    } else if (commission.orderId === 'order-bran-first-01') {
      st.bran.commission = { ...st.bran.commission, state: 'ready', itemId, craft: null };
    } else if (commission.orderId === 'order-small-guild-01' && commission.suppliedBy === 'maeve') {
      st.social.smallGuild.patrolSupply = {
        ...(st.social.smallGuild.patrolSupply || {}),
        state: 'ready',
        itemId,
        craft: null,
      };
    }

    if (!(commission?.orderId === 'order-small-guild-01' && commission?.suppliedBy === 'maeve')) {
      st.forge.lastForgeSnapshot = {
        itemId,
        forgeSeq: newItem.forgeSeq,
        label: newItem.customName || newItem.label,
        weight: newItem.weight,
        sharpness: newItem.sharpness,
        toughness: newItem.toughness,
        fit: newItem.fit,
        critRate: technique.craftCritRate,
        critMult: technique.craftCritMult,
        durability: technique.durability,
        repairCost: technique.repairCost,
        counts: { ...metrics.counts },
        handle: handleChoice,
        quenchScore: technique.quenchScore || 0,
        honeScore: technique.honeScore || 0,
      };
    }

    const recipeId = learnedRecipe(metrics.counts);
    if (recipeId && !st.notebook.known.includes(recipeId)) st.notebook.known.push(recipeId);

    if (isFirstDiscovery && discovered) {
      st.forge.discoveredPatterns.push({
        patternId: discovered.patternId,
        name: discovered.name,
        materials: { ...metrics.counts },
        craftRange: discovered.craftRange || { weightMax: 11.5, sharpnessMin: 28, toughnessMin: 16, keepRidge: true, guardFold: 'inward' },
        firstWielder: null, // Populated when firstItemId is actually equipped/used/delivered (R15!)
        firstItemId: itemId,
        discoveredBy: st.smith.name,
      });
      if (discovered.patternId === 'swallow_return' && !st.notebook.known.includes('swallow_return_blank')) st.notebook.known.push('swallow_return_blank');
    }

    return {
      ok: true,
      itemId,
      item: st.items[itemId],
      discovered: isFirstDiscovery ? discovered : null,
    };
  });
}

// A finished sword may be named while it still lies in the shop. Ownership and numbers stay as they are.
export function nameFreshSword(itemId, name) {
  if (getWorldState().items[itemId]?.owner !== 'warehouse') return false;
  mutateWorld((st) => {
    st.items[itemId].customName = name;
    if (st.forge.lastForgeSnapshot?.itemId === itemId) st.forge.lastForgeSnapshot.label = name;
  });
  return true;
}

/**
 * Helper to record the first real wielder of an item (and sync discoveredPatterns if it was the discovery blade!)
 * NEVER overwrites an existing firstWielder on later ownership transfers (R15).
 */
function recordFirstWielderIfUnset(st, item, wielderName) {
  if (!item || !wielderName) return;
  if (!item.firstWielder) {
    item.firstWielder = wielderName;
  }
  for (const pat of st.forge.discoveredPatterns || []) {
    if (pat.firstItemId === item.itemId && !pat.firstWielder) {
      pat.firstWielder = item.firstWielder;
    }
  }
}

/**
 * R02 & R04: Single authoritative post-forge / warehouse item destination transition.
 * Strictly guards:
 *   - item exists
 *   - item.formed === true (unformed blanks CANNOT be equipped, given, sold, consigned, or delivered!)
 *   - item.owner === 'warehouse' (already equipped/sold/reserved/consigned CANNOT be disposed again!)
 */
export function applyItemDestination(itemId, destination, opts = {}) {
  const st0 = getWorldState();
  const it0 = st0.items[itemId];
  if (!it0) return { ok: false, reason: 'not_found' };
  if (it0.formed !== true) return { ok: false, reason: 'unformed' };
  const isMaevePatrol = Boolean(
    it0.owner === 'reserved'
    && it0.suppliedBy === 'maeve'
    && it0.commissionOrderId === 'order-small-guild-01'
  );
  if (it0.owner !== 'warehouse') {
    const targetSlip = destination === 'deliver:order' ? getOrderSpecById(opts.orderId || opts.slipKey) : null;
    if (!(isMaevePatrol && targetSlip?.orderId === 'order-small-guild-01')) {
      return { ok: false, reason: 'owner_locked', owner: it0.owner };
    }
  }

  if (destination === 'equip:smith') {
    return commitAtomicWorldTx((st) => {
      const it = st.items[itemId];
      if (!it || !it.formed || it.owner !== 'warehouse') return { ok: false, reason: 'owner_locked' };
      const prevId = st.smith.equippedWeaponId;
      if (prevId && st.items[prevId] && st.items[prevId].owner === 'equipped:smith') {
        st.items[prevId].owner = 'warehouse';
      }
      it.owner = 'equipped:smith';
      st.smith.equippedWeaponId = itemId;
      recordFirstWielderIfUnset(st, it, st.smith.name);
      return { ok: true, owner: 'equipped:smith' };
    });
  }

  if (destination === 'equip:bran') {
    mutateWorld((st) => {
      const it = st.items[itemId];
      if (!it || !it.formed || it.owner !== 'warehouse') return;
      const prevBranId = st.bran.assignedWeaponId;
      if (prevBranId && st.items[prevBranId] && st.items[prevBranId].owner === 'equipped:bran') {
        st.items[prevBranId].owner = 'warehouse';
      }
      it.owner = 'equipped:bran';
      st.bran.assignedWeaponId = itemId;
      recordFirstWielderIfUnset(st, it, '布兰');
    });
    return { ok: true, owner: 'equipped:bran' };
  }

  if (destination === 'consign:guild') {
    const price = Math.max(1, Number(opts.price) || Math.max(48, Math.round((it0.materialCost || 80) * 1.15 + (it0.grade || 0) * 14)));
    return commitAtomicWorldTx((st) => {
      const it = st.items[itemId];
      if (!it || it.formed !== true || it.owner !== 'warehouse') {
        return { ok: false, reason: 'owner_locked', owner: it?.owner };
      }
      const refId = `consign-${itemId}`;
      const alreadyConsigned = st.social.guildConsignments.some((c) => c.itemId === itemId);
      if (alreadyConsigned) return { ok: false, reason: 'duplicate_op' };
      const existingCash = st.ledger.find((e) => e.kind === 'guild_consignment' && e.refId === refId);
      const recoveredFromHalfWrite = Boolean(existingCash);
      const cash = existingCash || appendCashMut(
        st,
        price,
        'guild_consignment',
        `公会寄售到账：${it.customName || it.label}（${it.makerMark}）`,
        refId
      );
      if (!cash) return { ok: false, reason: 'duplicate_op' };
      it.owner = 'consigned:guild';
      st.social.guildConsignments.push({
        id: `cg-${itemId}`,
        itemId,
        itemLabel: it.customName || it.label,
        price: recoveredFromHalfWrite ? existingCash.delta : price,
        status: 'settled',
        ledgerId: cash.id,
      });
      return {
        ok: true,
        owner: 'consigned:guild',
        paid: recoveredFromHalfWrite ? 0 : price,
        ...(recoveredFromHalfWrite ? { alreadyPaidGold: existingCash.delta, recoveredFromHalfWrite: true } : {}),
        ledgerId: cash.id,
      };
    });
  }

  if (destination === 'sell:surplus') {
    const price = Number(opts.price) || 72;
    return commitAtomicWorldTx((st) => {
      const it = st.items[itemId];
      if (!it || it.formed !== true || it.owner !== 'warehouse') {
        return { ok: false, reason: 'owner_locked', owner: it?.owner };
      }
      const refId = `sale-${itemId}`;
      if (st.receipts.some((r) => r.orderId === `surplus-${itemId}`)) {
        return { ok: false, reason: 'duplicate_op' };
      }
      const existingCash = st.ledger.find((e) => e.kind === 'surplus_sale' && e.refId === refId);
      const recoveredFromHalfWrite = Boolean(existingCash);
      const cash = existingCash || appendCashMut(
        st,
        price,
        'surplus_sale',
        `售出货架成品：${it.customName || it.label}（${it.makerMark}）`,
        refId
      );
      if (!cash) return { ok: false, reason: 'duplicate_op' };
      const settledPrice = recoveredFromHalfWrite ? existingCash.delta : price;
      it.owner = 'sold:shop';
      st.receipts.push({
        receiptNo: `SH-${String(Date.now()).slice(-4)}`,
        orderId: `surplus-${itemId}`,
        itemId,
        itemLabel: it.customName || it.label,
        creatorId: it.creatorId,
        creatorName: it.creatorName,
        makerMark: it.makerMark,
        buyerId: 'merchant',
        buyerName: '王都行商',
        buyerOrg: '王都行商队',
        wielderId: 'merchant',
        wielderName: '王都行商',
        baseGold: settledPrice,
        tipGold: 0,
        paidGold: settledPrice,
        ledgerId: cash.id,
      });
      return {
        ok: true,
        owner: 'sold:shop',
        paid: recoveredFromHalfWrite ? 0 : price,
        ...(recoveredFromHalfWrite ? { alreadyPaidGold: existingCash.delta, recoveredFromHalfWrite: true } : {}),
        ledgerId: cash.id,
      };
    });
  }

  if (destination === 'deliver:order') {
    const key = opts.orderId || opts.slipKey;
    return commitAtomicWorldTx((st) => {
      const repeat = typeof key === 'string' && key.startsWith('order-route-');
      const slip = repeat ? regularOrder(st) : getOrderSpecById(key);
      if (!slip || (key && key !== slip.orderId && key !== slip.slipKey)) return { ok:false, reason:'unknown_order' };
      const it = st.items[itemId];
      if (!it) return { ok: false, reason: 'not_found' };
      if (it.formed !== true) return { ok: false, reason: 'unformed' };
      const isMaeve = Boolean(
        it.owner === 'reserved'
        && it.suppliedBy === 'maeve'
        && it.commissionOrderId === 'order-small-guild-01'
      );
      if (it.owner !== 'warehouse' && !(isMaeve && slip.orderId === 'order-small-guild-01')) {
        return { ok: false, reason: 'owner_locked', owner: it.owner };
      }

      const isWF = slip.orderId === 'order-white-feather-01';
      if (isWF && st.lea.deliveredItemId) return { ok: false, reason: 'already_settled' };
      if (!isWF && st.receipts.some((r) => r.orderId === slip.orderId)) return { ok: false, reason: 'already_settled' };
      if (slip.orderId === 'order-small-guild-01') {
        const boundMaeve = Object.values(st.items).find((x) => (
          x
          && x.kind === 'sword'
          && x.formed === true
          && x.owner === 'reserved'
          && x.suppliedBy === 'maeve'
          && x.commissionOrderId === 'order-small-guild-01'
        )) || null;
        if (boundMaeve && boundMaeve.itemId !== itemId) {
          return { ok: false, reason: 'maeve_supply_bound', boundItemId: boundMaeve.itemId };
        }
        const ps = st.social?.smallGuild?.patrolSupply;
        const isCampaignTrial = ps?.mode === 'campaign_trial' && ps?.grantSource === 'maeve_campaign_grant';
        if (isCampaignTrial && !isMaeve) {
          return { ok: false, reason: 'trial_requires_hand_forged' };
        }
      }

      const freshEval = evaluateCraftOrder(slip, it);
      const evalRes = opts.evalRes || freshEval;
      if (!evalRes || !evalRes.eligible || !freshEval.eligible) {
        return { ok: false, reason: freshEval?.reason || evalRes?.reason || 'ineligible' };
      }
      if (slip.orderId === 'order-small-guild-deposit-01' && !st.social.smallGuild.depositUnlocked) {
        return { ok: false, reason: 'stage_locked' };
      }
      if (slip.orderId === 'order-big-guild-coop-01' && !st.social.smallGuild.bigGuildInvited) {
        return { ok: false, reason: 'stage_locked' };
      }

      // R18: If delivering the Small Guild deposit-backed follow-up order while a deposit is held, deduct deposit from final balance!
      const heldDep = (slip.orderId === 'order-small-guild-deposit-01' && st.social.smallGuild.depositActive?.status === 'held')
        ? st.social.smallGuild.depositActive
        : null;
      const depositDeducted = heldDep ? Number(heldDep.amount) || 0 : 0;
      const suppliedDeduction = (isMaeve && slip.orderId === 'order-small-guild-01')
        ? computeBilletMetrics(expandRecipeToSlots(it.suppliedCounts || { iron: 8, steel: 2 })).materialCost
        : 0;
      const netPaid = Math.max(0, freshEval.total - depositDeducted - suppliedDeduction);

      const receiptNo = repeat ? 'LD-' + (1 + (st.road.repeats || 0)) : `${isWF ? 'WY' : 'OD'}-${String(Date.now()).slice(-4)}`;
      const cashKind = isWF ? 'feather_delivery' : 'order_delivery';
      const cashLabel = suppliedDeduction > 0
        ? `${slip.title}客供净加工费（梅芙借料8铁2钢·料值${suppliedDeduction}金）：${it.customName || it.label}（总价${freshEval.total}-客料${suppliedDeduction}=${netPaid}金，基${freshEval.base}+小费${freshEval.tip}）`
        : depositDeducted > 0
          ? `${slip.title}余款结清：${it.customName || it.label}（总额${freshEval.total}-已收订金${depositDeducted}=${netPaid}）`
          : `${slip.title}成交：${it.customName || it.label}（基${freshEval.base}+小费${freshEval.tip}）`;

      // Recover legacy half-written save (ledger paid cash in old 2-write path, receipt/ownership missing)
      // WITHOUT paying twice, and refuse to fabricate if the existing ledger amount does not match!
      const existingCash = st.ledger.find((e) => e.kind === cashKind && e.refId === slip.orderId);
      let cash = existingCash || null;
      let recoveredFromHalfWrite = false;
      if (existingCash) {
        if (typeof existingCash.delta !== 'number' || existingCash.delta !== netPaid) {
          return { ok: false, reason: 'legacy_ledger_mismatch', ledgerId: existingCash.id };
        }
        recoveredFromHalfWrite = true;
      } else {
        cash = appendCashMut(st, netPaid, cashKind, cashLabel, slip.orderId);
        if (!cash) return { ok: false, reason: 'duplicate_op' };
      }

      // R04: Independent buyerId (e.g., 'savin' for Gold Collector, NEVER 'smith'!)
      const buyerId = slip.buyerId || 'client';
      it.owner = `sold:${buyerId}`;
      recordFirstWielderIfUnset(st, it, slip.wielderName || slip.buyerName || slip.customer);

      // R04: Mark order settled & remove from carried anvil slip so finished slip does NOT return to anvil!
      st.forge.orderStates = st.forge.orderStates || {};
      st.forge.orderStates[slip.orderId] = 'settled';
      if (st.forge.activeOrderSlip?.orderId === slip.orderId) {
        st.forge.activeOrderSlip = null;
        if (!isMaeve) {
          st.forge.draftSlots = null;
          st.forge.draftState = null;
        }
      }

      if (repeat) {
        st.road.repeats = (st.road.repeats || 0) + 1;
        if(st.road.ticket === 'regular') delete st.road.ticket;
      }
      if (isWF) {
        st.lea.orderAccepted = true;
        st.lea.deliveredItemId = itemId;
        st.lea.deliveredReceiptNo = receiptNo;
        st.lea.state = 'walkingToBridge';
        st.lea.pathIndex = 0;
        st.lea.x = 895;
        st.lea.y = 3430;
        if (!st.notebook.memories.some((m) => m.id === 'mem-lea-sword')) {
          st.notebook.memories.push({
            id: 'mem-lea-sword',
            who: '莉雅',
            text: `亲手接过「${it.customName || it.label}」（${it.makerMark}），满意其单手出鞘手感。`,
          });
        }
        if (!st.notebook.contributions.some((c) => c.id === 'contrib-wf-01')) {
          st.notebook.contributions.push({
            id: 'contrib-wf-01',
            org: '白羽游侠队',
            text: `交付西桥护运定制单手剑（收据 ${receiptNo}）`,
          });
        }
      }

      // R18: Real staged Small Guild growth — Stage 1 unlocks ONLY the real playable Advance Deposit desk!
      // Stage 2 (Big Guild Cooperation Invite) opens ONLY after completing the real deposit-backed follow-up order!
      if (slip.orderId === 'order-small-guild-01') {
        st.social.smallGuild.smallOrderAccepted = true;
        st.social.smallGuild.smallOrderDone = true;
        st.social.smallGuild.depositUnlocked = true;
        st.social.smallGuild.growthTier = Math.max(st.social.smallGuild.growthTier || 0, 1);
        if (isMaeve) {
          st.social.smallGuild.patrolSupply = {
            ...(st.social.smallGuild.patrolSupply || {}),
            state: 'delivered',
            craft: null,
            itemId,
            ledgerId: cash.id,
            receiptNo,
          };
        } else if (st.social.smallGuild.patrolSupply?.state === 'forging') {
          st.social.smallGuild.patrolSupply = {
            state: 'none',
            craft: null,
            opId: null,
            itemId: null,
            ledgerId: null,
            receiptNo: null,
          };
        }
        if (st.chapter1) {
          st.chapter1.smallGuildDoorSignChanged = true;
          st.chapter1.smallGuildProofReceiptNo = receiptNo;
        }
        if (!st.notebook.memories.some((m) => m.id === 'mem-hark-first')) {
          st.notebook.memories.push({
            id: 'mem-hark-first',
            who: slip.buyerName || '哈克',
            text: `签收首批巡防剑「${it.customName || it.label}」，为店铺开通互助会订金预付续单资格。`,
          });
        }
        if (!st.notebook.contributions.some((c) => c.id === 'contrib-sg-01')) {
          st.notebook.contributions.push({
            id: 'contrib-sg-01',
            org: st.social.smallGuild.name,
            text: `完成首批巡防单履约（收据 ${receiptNo}），开通真实可用的订金预付续单`,
          });
        }
      }

      if (slip.orderId === 'order-small-guild-deposit-01') {
        if (st.social.smallGuild.depositActive && st.social.smallGuild.depositActive.status === 'held') {
          st.social.smallGuild.depositActive.status = 'settled';
          st.social.smallGuild.depositActive.settledReceiptNo = receiptNo;
        }
        st.social.smallGuild.depositOrdersCompleted = (st.social.smallGuild.depositOrdersCompleted || 0) + 1;
        st.social.smallGuild.bigGuildInvited = true;
        st.social.smallGuild.growthTier = Math.max(st.social.smallGuild.growthTier || 0, 2);
        if (!st.notebook.memories.some((m) => m.id === 'mem-hark-deposit')) {
          st.notebook.memories.push({
            id: 'mem-hark-deposit',
            who: slip.buyerName || '哈克',
            text: `按约交付订金续单「${it.customName || it.label}」${depositDeducted > 0 ? `（抵扣 ${depositDeducted} 金订金结清余款）` : ''}，替店铺递上大公会合作引荐信。`,
          });
        }
        if (!st.notebook.contributions.some((c) => c.id === 'contrib-sg-02')) {
          st.notebook.contributions.push({
            id: 'contrib-sg-02',
            org: st.social.smallGuild.name,
            text: `履约互助会订金续单（收据 ${receiptNo}，${depositDeducted > 0 ? `抵扣订金 ${depositDeducted} 金` : '全款结清'}），开启大公会合作试单机会`,
          });
        }
      }

      if (slip.orderId === 'order-big-guild-coop-01') {
        st.social.smallGuild.bigGuildCoopAccepted = true;
        st.social.smallGuild.bigGuildCoopDeclined = false;
        st.social.smallGuild.bigGuildCoopDone = true;
        st.social.smallGuild.growthTier = Math.max(st.social.smallGuild.growthTier || 0, 3);
        if (!st.notebook.memories.some((m) => m.id === 'mem-aldric-coop')) {
          st.notebook.memories.push({
            id: 'mem-aldric-coop',
            who: slip.buyerName || '奥德里克',
            text: `验收大公会合作试单「${it.customName || it.label}」，将店铺列入北境商路协作工坊名册。`,
          });
        }
        if (!st.notebook.contributions.some((c) => c.id === 'contrib-bg-01')) {
          st.notebook.contributions.push({
            id: 'contrib-bg-01',
            org: slip.buyerOrg || '晨曦大公会商路处',
            text: `完成大公会护路钢刃合作试单（收据 ${receiptNo}，与个人评级分开记录）`,
          });
        }
      }

      st.receipts.push({
        receiptNo,
        orderId: slip.orderId,
        itemId,
        itemLabel: it.customName || it.label,
        creatorId: it.creatorId,
        creatorName: it.creatorName,
        makerMark: it.makerMark,
        grip: it.grip || null,
        buyerId,
        buyerName: slip.buyerName || slip.customer,
        buyerOrg: slip.buyerOrg || slip.squad,
        wielderId: slip.wielderId || buyerId,
        wielderName: slip.wielderName || slip.buyerName || slip.customer,
        baseGold: freshEval.base,
        tipGold: freshEval.tip,
        grossTotal: freshEval.total,
        depositDeducted,
        depositLedgerId: heldDep?.ledgerId || null,
        ...(suppliedDeduction > 0 ? {
          suppliedBy: 'maeve',
          suppliedCounts: { ...(it.suppliedCounts || { iron: 8, steel: 2 }) },
          suppliedMaterialCost: suppliedDeduction,
        } : {}),
        paidGold: netPaid,
        ledgerId: cash.id,
      });

      return {
        ok: true,
        owner: `sold:${buyerId}`,
        paid: recoveredFromHalfWrite ? 0 : netPaid,
        ...(recoveredFromHalfWrite ? { alreadyPaidGold: netPaid, recoveredFromHalfWrite: true } : {}),
        grossTotal: freshEval.total,
        depositDeducted,
        suppliedDeduction,
        receiptNo,
        ledgerId: cash.id,
      };
    });
  }

  return { ok: false, reason: 'unknown_destination' };
}

/** R18: Collect traceable Advance Deposit (+35g) on Small Guild follow-up order! */
export function takeSmallGuildDeposit() {
  return commitAtomicWorldTx((st) => {
    const sg = st.social.smallGuild;
    const slip = getOrderSpecById('smallGuildDeposit');
    if (!sg.depositUnlocked) return { ok: false, reason: 'not_unlocked' };
    if (st.receipts.some((r) => r.orderId === slip.orderId)) return { ok: false, reason: 'already_settled' };
    if (sg.depositActive?.status === 'held') return { ok: false, reason: 'already_held' };

    const seq = (sg.depositSeq || 0) + 1;
    const amount = slip.depositGold || 35;
    const refId = `sg-deposit-take-${seq}`;
    const existingCash = st.ledger.find((e) => e.kind === 'small_guild_deposit' && e.refId === refId);
    const cash = existingCash || appendCashMut(
      st,
      amount,
      'small_guild_deposit',
      `${sg.name}续单订金预收（第 ${seq} 笔，交剑时自动抵扣余款）`,
      refId
    );
    if (!cash) return { ok: false, reason: 'duplicate_op' };

    st.social.smallGuild.depositSeq = seq;
    st.social.smallGuild.depositActive = {
      orderId: slip.orderId,
      seq,
      amount,
      ledgerId: cash.id,
      status: 'held',
    };
    st.forge.orderStates = st.forge.orderStates || {};
    st.forge.orderStates[slip.orderId] = 'carried';
    st.forge.activeOrderSlip = { ...slip, slipKey: 'smallGuildDeposit', accepted: true };
    st.forge.slipCollapsed = false;
    return { ok: true, amount, ledgerId: cash.id, seq };
  });
}

/** R18: Cancel / refund unfulfilled Small Guild Advance Deposit (-35g) cleanly without negative gold! */
export function refundSmallGuildDeposit() {
  return commitAtomicWorldTx((st) => {
    const sg = st.social.smallGuild;
    const dep = sg.depositActive;
    if (!dep || dep.status !== 'held') return { ok: false, reason: 'no_active_deposit' };
    const amount = Number(dep.amount) || 35;
    const refId = `sg-deposit-refund-${dep.seq || 1}`;
    const existingCash = st.ledger.find((e) => e.kind === 'small_guild_deposit_refund' && e.refId === refId);
    if (!existingCash && st.gold < amount) {
      return { ok: false, reason: 'insufficient_gold', need: amount, have: st.gold };
    }
    const cash = existingCash || appendCashMut(
      st,
      -amount,
      'small_guild_deposit_refund',
      `${sg.name}续单取消 · 退还预收订金（原流水 ${dep.ledgerId}）`,
      refId
    );
    if (!cash) return { ok: false, reason: 'duplicate_op' };

    st.social.smallGuild.depositActive = {
      ...dep,
      status: 'refunded',
      refundLedgerId: cash.id,
    };
    st.forge.orderStates = st.forge.orderStates || {};
    st.forge.orderStates[dep.orderId] = 'returned';
    if (st.forge.activeOrderSlip?.orderId === dep.orderId) {
      st.forge.activeOrderSlip = null;
      st.forge.draftSlots = null;
      st.forge.draftState = null;
    }
    return { ok: true, amount, ledgerId: cash.id };
  });
}
