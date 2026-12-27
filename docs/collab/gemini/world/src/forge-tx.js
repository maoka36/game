// Single Authoritative Forge Commit & Item Destination Transaction Layer (R02, R03, R04, R15).
// Enforces ALL invariants in ONE place:
//   - NEVER clamps negative materials to 0 (`Math.max(0, ...)` forbidden!).
//   - Checks exact 10-slot materials (including alloys & unreserved stock), unique opId, and `formed === true`.
//   - Blocks unformed blanks (`formed === false`) from equip, Bran assignment, delivery, surplus sale, or guild consignment!
//   - Enforces strict single-owner transitions (`warehouse` -> `equipped:smith` | `equipped:bran` | `consigned:guild` | `sold:<buyerId>`).
//   - Separates creatorName, firstWielder (null until actually equipped/delivered, never overwritten once set!), and buyerId/buyerOrg!

import { getWorldState, mutateWorld, recordCash } from './state.js';
import { consumeMaterialUnifiedMut, syncMaterialsView } from './inventory.js';
import { GRADE_META, HANDLE_LABELS } from '../../data/preview.js';
import { checkForgeMaterialAvailability, checkHiddenPatternDiscovery } from './forge-rules.js';
import { getOrderSpecById } from './forge-data.js';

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
  const avail = checkForgeMaterialAvailability(s.materials, metrics.counts);
  if (!avail.ok) {
    return { ok: false, reason: 'insufficient_materials', missing: avail.missing };
  }

  const discovered = checkHiddenPatternDiscovery({ metrics, technique, keepRidge, guardFold });
  const isFirstDiscovery = Boolean(
    discovered && !s.forge.discoveredPatterns.some((d) => d.patternId === discovered.patternId)
  );

  const gm = GRADE_META[technique.grade] || GRADE_META[0];
  const hTxt = HANDLE_LABELS[handleChoice] || '木柄';
  const itemId = `sw-forged-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

  const chosenCustomName = (namePrefix && nameSuffix)
    ? `${namePrefix}·${nameSuffix}`
    : (discovered ? `燕返·${gm.name}` : null);

  const primaryRecipeLabel = metrics.isPureGold
    ? '十格纯金仪剑'
    : discovered
      ? `燕返（重${technique.finalWeight}）`
      : `手打${metrics.pureSteel}钢${metrics.counts.iron || 0}铁`;

  const newItem = {
    itemId,
    kind: 'sword',
    patternId: discovered ? discovered.patternId : 'standard',
    patternName: discovered ? discovered.name : (profileId === 'armorPiercer' ? '破甲重剑' : '单手剑'),
    customName: chosenCustomName,
    label: `${primaryRecipeLabel} · ${gm.tier}${hTxt}剑`,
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
    owner: 'warehouse',
    // R15: Unused sword has null firstWielder; set strictly on first actual equip or customer delivery!
    firstWielder: null,
    forgeSeq: (s.forge.forgeCount || 0) + 1,
  };

  let committed = false;
  mutateWorld((st) => {
    // Re-verify inside atomic mutation callback (eliminates any concurrent/stale-stock race!)
    if (opId && st.forge.committedOps.includes(opId)) return;
    syncMaterialsView(st);
    const recheck = checkForgeMaterialAvailability(st.materials, metrics.counts);
    if (!recheck.ok) return;

    // R05: Deduct from real disjoint physical containers (warehouse first, then carried bag slots!)
    // So ore mined into bag (e.g. 4 mithril for Swallow Return) is TRULY consumed from bag!
    for (const [matId, qty] of Object.entries(metrics.counts)) {
      const cRes = consumeMaterialUnifiedMut(st, matId, qty, { prefer: 'warehouse', reason: `forge:${itemId}` });
      if (!cRes.ok) return;
    }

    if (opId) {
      st.forge.committedOps.push(opId);
      if (st.forge.committedOps.length > 64) st.forge.committedOps.shift();
    }

    st.items[itemId] = newItem;
    st.forge.forgeCount = (st.forge.forgeCount || 0) + 1;
    st.forge.firstIronDone = true;
    // Progressive unlock: quench after 1st qualified blade, hone after 1st quench OR 2nd qualified blade (also checked in R12)
    st.forge.quenchUnlocked = true;
    if (st.forge.forgeCount >= 2 || (technique.quenchScore || 0) > 0) {
      st.forge.honeUnlocked = true;
    }
    st.forge.draftSlots = null;
    st.forge.draftState = null;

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

    if (metrics.counts.iron === 10 && !st.notebook.known.includes('basic_iron_sword')) st.notebook.known.push('basic_iron_sword');
    if (metrics.counts.steel === 2 && metrics.counts.iron === 8 && !st.notebook.known.includes('standard_steel_sword')) st.notebook.known.push('standard_steel_sword');
    if (metrics.counts.steel === 6 && metrics.counts.iron === 4 && !st.notebook.known.includes('heavy_steel_sword')) st.notebook.known.push('heavy_steel_sword');
    if (metrics.isPureGold && !st.notebook.known.includes('pure_gold_sword')) st.notebook.known.push('pure_gold_sword');

    if (isFirstDiscovery && discovered) {
      st.forge.discoveredPatterns.push({
        patternId: discovered.patternId,
        name: discovered.name,
        materials: { ...metrics.counts },
        craftRange: { weightMax: 11.5, sharpnessMin: 28, toughnessMin: 16, keepRidge: true, guardFold: 'inward' },
        firstWielder: null, // Populated when firstItemId is actually equipped/used/delivered (R15!)
        firstItemId: itemId,
        discoveredBy: s.smith.name,
      });
      if (!st.notebook.known.includes('swallow_return_blank')) st.notebook.known.push('swallow_return_blank');
    }
    committed = true;
  });

  if (!committed) {
    return { ok: false, reason: 'insufficient_materials' };
  }

  return {
    ok: true,
    itemId,
    item: getWorldState().items[itemId],
    discovered: isFirstDiscovery ? discovered : null,
  };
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
  if (it0.owner !== 'warehouse') return { ok: false, reason: 'owner_locked', owner: it0.owner };

  if (destination === 'equip:smith') {
    mutateWorld((st) => {
      const it = st.items[itemId];
      if (!it || !it.formed || it.owner !== 'warehouse') return;
      const prevId = st.smith.equippedWeaponId;
      if (prevId && st.items[prevId] && st.items[prevId].owner === 'equipped:smith') {
        st.items[prevId].owner = 'warehouse';
      }
      it.owner = 'equipped:smith';
      st.smith.equippedWeaponId = itemId;
      recordFirstWielderIfUnset(st, it, st.smith.name);
    });
    return { ok: true, owner: 'equipped:smith' };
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
    const cash = recordCash(
      price,
      'guild_consignment',
      `公会寄售到账：${it0.customName || it0.label}（${it0.makerMark}）`,
      `consign-${itemId}`
    );
    if (!cash) return { ok: false, reason: 'duplicate_op' };
    mutateWorld((st) => {
      const it = st.items[itemId];
      if (!it) return;
      it.owner = 'consigned:guild';
      st.social.guildConsignments.push({
        id: `cg-${itemId}`,
        itemId,
        itemLabel: it.customName || it.label,
        price,
        status: 'settled',
        ledgerId: cash.id,
      });
    });
    return { ok: true, owner: 'consigned:guild', paid: price, ledgerId: cash.id };
  }

  if (destination === 'sell:surplus') {
    const price = Number(opts.price) || 72;
    const cash = recordCash(
      price,
      'surplus_sale',
      `售出货架成品：${it0.customName || it0.label}（${it0.makerMark}）`,
      `sale-${itemId}`
    );
    if (!cash) return { ok: false, reason: 'duplicate_op' };
    mutateWorld((st) => {
      const it = st.items[itemId];
      if (!it) return;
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
        baseGold: price,
        tipGold: 0,
        paidGold: price,
        ledgerId: cash.id,
      });
    });
    return { ok: true, owner: 'sold:shop', paid: price, ledgerId: cash.id };
  }

  if (destination === 'deliver:order') {
    const slip = getOrderSpecById(opts.orderId || opts.slipKey);
    const evalRes = opts.evalRes;
    if (!evalRes || !evalRes.eligible) return { ok: false, reason: evalRes?.reason || 'ineligible' };
    const isWF = slip.orderId === 'order-white-feather-01';
    if (isWF && st0.lea.deliveredItemId) return { ok: false, reason: 'already_settled' };
    if (!isWF && st0.receipts.some((r) => r.orderId === slip.orderId)) return { ok: false, reason: 'already_settled' };

    const receiptNo = `${isWF ? 'WY' : 'OD'}-${String(Date.now()).slice(-4)}`;
    const cash = recordCash(
      evalRes.total,
      isWF ? 'feather_delivery' : 'order_delivery',
      `${slip.title}成交：${it0.customName || it0.label}（基${evalRes.base}+小费${evalRes.tip}）`,
      slip.orderId
    );
    if (!cash) return { ok: false, reason: 'duplicate_op' };

    mutateWorld((st) => {
      const it = st.items[itemId];
      if (!it) return;
      // R04: Independent buyerId (e.g., 'savin' for Gold Collector, NEVER 'smith'!)
      const buyerId = slip.buyerId || 'client';
      it.owner = `sold:${buyerId}`;
      recordFirstWielderIfUnset(st, it, slip.wielderName || slip.buyerName || slip.customer);

      // R04: Mark order settled & remove from carried anvil slip so finished slip does NOT return to anvil!
      st.forge.orderStates = st.forge.orderStates || {};
      st.forge.orderStates[slip.orderId] = 'settled';
      if (st.forge.activeOrderSlip?.orderId === slip.orderId) {
        st.forge.activeOrderSlip = null;
        st.forge.draftSlots = null;
        st.forge.draftState = null;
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

      // Small guild order fulfillment (NOTE: R18 will further stage growth steps in Batch 5!)
      if (slip.orderId === 'order-small-guild-01') {
        st.social.smallGuild.smallOrderAccepted = true;
        st.social.smallGuild.smallOrderDone = true;
        st.social.smallGuild.benchSlotUnlocked = true;
        st.social.smallGuild.depositUnlocked = true;
        st.social.smallGuild.bigGuildInvited = true;
        st.social.smallGuild.growthTier = Math.max(st.social.smallGuild.growthTier, 2);
        if (!st.notebook.contributions.some((c) => c.id === 'contrib-sg-01')) {
          st.notebook.contributions.push({
            id: 'contrib-sg-01',
            org: st.social.smallGuild.name,
            text: '完成首批巡防单履约，解锁工坊协力工位与订金资格',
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
        buyerId,
        buyerName: slip.buyerName || slip.customer,
        buyerOrg: slip.buyerOrg || slip.squad,
        wielderId: slip.wielderId || buyerId,
        wielderName: slip.wielderName || slip.buyerName || slip.customer,
        baseGold: evalRes.base,
        tipGold: evalRes.tip,
        paidGold: evalRes.total,
        ledgerId: cash.id,
      });
    });

    return { ok: true, owner: `sold:${slip.buyerId || 'client'}`, paid: evalRes.total, receiptNo, ledgerId: cash.id };
  }

  return { ok: false, reason: 'unknown_destination' };
}
