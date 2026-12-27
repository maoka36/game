// L01–L04, L06–L07, L11: Pure Read-Only City-Life Fact Queries & P00 Two-Room Display State Outputs.
// STRICT GUARANTEES:
//   - 100% pure read-only: NEVER mutates `state`, gold, items, ownership, receipts, ledger, or events!
//   - Anchors every delivery strictly on `orderId + itemId + ledgerId` + buyer/wielder/ownership verification
//     (`receiptNo` is display-only and immune to collisions!).
//   - Missing, stale boolean-only, broken-link, or conflicting records degrade conservatively without inventing facts.
//   - Outputs exact `docs/collab/p00/ROOMS.md` v1 display states for `royal-hall/register` and `lamp-backroom/rack`.

import { ORDER_SLIPS, getOrderSpecById } from './forge-data.js';
import { HANDLE_LABELS } from '../../data/preview.js';

export const ROOMS_SCHEMA_VERSION = 'p00-rooms-v1';

/** Field specification for Codex & Claude integration (L03 / ROOMS.md). */
export const ROOM_DISPLAY_FIELD_SPEC = Object.freeze({
  schemaVersion: ROOMS_SCHEMA_VERSION,
  rooms: Object.freeze({
    'royal-hall': Object.freeze({
      doorKey: 'guild',
      spotKey: 'guild-door',
      anchorId: 'royalGuildSteps',
      worldAnchor: Object.freeze({ x: 1235, y: 3355 }),
      points: Object.freeze({
        register: Object.freeze({
          states: Object.freeze(['plain', 'pencilled']),
          meaning: 'pencilled ONLY after player explicitly replied to Greven at Royal Steps and was pencilled into waitlist margin; veteran skip stays plain.',
          extraFields: Object.freeze(['responseKind', 'veteranSkipped', 'smallGuildVerified', 'followupVerified', 'bigGuildCoopStatus', 'summary']),
        }),
      }),
    }),
    'lamp-backroom': Object.freeze({
      doorKey: 'lamp-guild',
      spotKey: 'lamp-door',
      anchorId: 'bakeryBackroom',
      worldAnchor: Object.freeze({ x: 1560, y: 3475 }),
      points: Object.freeze({
        rack: Object.freeze({
          states: Object.freeze(['empty', 'delivered']),
          meaning: 'delivered ONLY when order-small-guild-01 has verified receipt + item(sold:hark) + ledger(order_delivery); follow-up orders never replace the first sword.',
          extraFields: Object.freeze(['itemName', 'makerMark', 'receiptNo', 'orderId', 'itemId', 'ledgerId', 'buyerId', 'buyerName', 'wielderId', 'wielderName', 'weight', 'handle', 'reason', 'followUp']),
        }),
      }),
    }),
  }),
});

function isPlainObj(v) {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function deepFreeze(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  Object.freeze(obj);
  for (const k of Object.keys(obj)) {
    deepFreeze(obj[k]);
  }
  return obj;
}

function finiteOrNull(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function nonEmptyStrOrNull(v) {
  return typeof v === 'string' && v.trim().length > 0 ? v.trim() : null;
}

/**
 * L02: Single-source-of-truth read-only verification for any real delivered order.
 * Links strictly by `orderId + itemId + ledgerId` (NEVER trusts `receiptNo` alone or bare boolean flags!).
 * Verifies buyerId, wielderId, and item ownership (`sold:<buyerId>`) without mutating state.
 */
export function verifyOrderDelivery(state, orderId) {
  if (!isPlainObj(state) || typeof orderId !== 'string' || !orderId) {
    return deepFreeze({
      verified: false,
      status: 'invalid_input',
      reason: 'invalid_input',
      orderId: orderId || null,
      itemId: null,
      ledgerId: null,
      receiptNo: null,
    });
  }

  const spec = Object.values(ORDER_SLIPS).find((o) => o.orderId === orderId) || null;
  const expectedBuyerId = spec?.buyerId || null;
  const expectedWielderId = spec?.wielderId || expectedBuyerId || null;
  const receipts = Array.isArray(state.receipts) ? state.receipts : [];
  const items = isPlainObj(state.items) ? state.items : {};
  const ledger = Array.isArray(state.ledger) ? state.ledger : [];

  const matchingReceipts = receipts.filter((r) => isPlainObj(r) && r.orderId === orderId);
  if (matchingReceipts.length === 0) {
    // Distinguish boolean-only stale flags (e.g. smallOrderDone=true without receipt/item/ledger)
    const flagOnly = (
      (orderId === 'order-small-guild-01' && (state.social?.smallGuild?.smallOrderDone || state.chapter1?.smallGuildDoorSignChanged))
      || (orderId === 'order-small-guild-deposit-01' && (state.social?.smallGuild?.depositOrdersCompleted || 0) > 0)
      || (orderId === 'order-big-guild-coop-01' && state.social?.smallGuild?.bigGuildCoopDone)
    );
    return deepFreeze({
      verified: false,
      status: flagOnly ? 'unverified_flag_only' : 'not_delivered',
      reason: flagOnly ? 'unverified_flag_only' : 'not_delivered',
      orderId,
      itemId: null,
      ledgerId: null,
      receiptNo: null,
    });
  }

  // Detect conflicting multiple receipts claiming the same single-fulfillment orderId with different items or ledgers
  const firstRc = matchingReceipts[0];
  if (matchingReceipts.length > 1) {
    const inconsistent = matchingReceipts.some(
      (r) => r.itemId !== firstRc.itemId || r.ledgerId !== firstRc.ledgerId
    );
    if (inconsistent) {
      return deepFreeze({
        verified: false,
        status: 'conflict',
        reason: 'conflicting_receipts',
        orderId,
        itemId: null,
        ledgerId: null,
        receiptNo: null,
      });
    }
  }

  const itemId = nonEmptyStrOrNull(firstRc.itemId);
  const ledgerId = nonEmptyStrOrNull(firstRc.ledgerId);
  if (!itemId || !ledgerId) {
    return deepFreeze({
      verified: false,
      status: 'broken_link',
      reason: !itemId ? 'missing_item_id' : 'missing_ledger_id',
      orderId,
      itemId,
      ledgerId,
      receiptNo: nonEmptyStrOrNull(firstRc.receiptNo),
    });
  }

  const item = items[itemId];
  if (!isPlainObj(item)) {
    return deepFreeze({
      verified: false,
      status: 'broken_link',
      reason: 'missing_item',
      orderId,
      itemId,
      ledgerId,
      receiptNo: nonEmptyStrOrNull(firstRc.receiptNo),
    });
  }

  if (item.kind !== 'sword' || item.formed !== true) {
    return deepFreeze({
      verified: false,
      status: 'conflict',
      reason: 'invalid_item_state',
      orderId,
      itemId,
      ledgerId,
      receiptNo: nonEmptyStrOrNull(firstRc.receiptNo),
    });
  }

  // Verify buyerId & ownership consistency (`owner === sold:<buyerId>`)
  const receiptBuyerId = nonEmptyStrOrNull(firstRc.buyerId);
  if (expectedBuyerId && receiptBuyerId && receiptBuyerId !== expectedBuyerId) {
    return deepFreeze({
      verified: false,
      status: 'conflict',
      reason: 'buyer_mismatch',
      orderId,
      itemId,
      ledgerId,
      receiptNo: nonEmptyStrOrNull(firstRc.receiptNo),
    });
  }
  const effectiveBuyerId = receiptBuyerId || expectedBuyerId;
  const expectedOwner = effectiveBuyerId ? `sold:${effectiveBuyerId}` : null;
  if (typeof item.owner !== 'string' || !item.owner.startsWith('sold:') || (expectedOwner && item.owner !== expectedOwner)) {
    return deepFreeze({
      verified: false,
      status: 'conflict',
      reason: 'owner_mismatch',
      orderId,
      itemId,
      ledgerId,
      receiptNo: nonEmptyStrOrNull(firstRc.receiptNo),
    });
  }

  // Verify wielder consistency if explicitly recorded on receipt
  const receiptWielderId = nonEmptyStrOrNull(firstRc.wielderId);
  if (expectedWielderId && receiptWielderId && receiptWielderId !== expectedWielderId) {
    return deepFreeze({
      verified: false,
      status: 'conflict',
      reason: 'wielder_mismatch',
      orderId,
      itemId,
      ledgerId,
      receiptNo: nonEmptyStrOrNull(firstRc.receiptNo),
    });
  }

  // Verify ledger entry exists and matches orderId (never trust receipt without real ledger entry!)
  const ledgerEntry = ledger.find((e) => isPlainObj(e) && e.id === ledgerId) || null;
  if (!ledgerEntry) {
    return deepFreeze({
      verified: false,
      status: 'broken_link',
      reason: 'missing_ledger',
      orderId,
      itemId,
      ledgerId,
      receiptNo: nonEmptyStrOrNull(firstRc.receiptNo),
    });
  }
  if (ledgerEntry.refId && ledgerEntry.refId !== orderId) {
    return deepFreeze({
      verified: false,
      status: 'conflict',
      reason: 'ledger_order_mismatch',
      orderId,
      itemId,
      ledgerId,
      receiptNo: nonEmptyStrOrNull(firstRc.receiptNo),
    });
  }
  if (ledgerEntry.kind && ledgerEntry.kind !== 'order_delivery' && ledgerEntry.kind !== 'feather_delivery') {
    return deepFreeze({
      verified: false,
      status: 'conflict',
      reason: 'ledger_kind_mismatch',
      orderId,
      itemId,
      ledgerId,
      receiptNo: nonEmptyStrOrNull(firstRc.receiptNo),
    });
  }

  // Verify another order doesn't claim the exact same physical itemId
  const duplicateItemClaim = receipts.some(
    (r) => isPlainObj(r) && r.orderId !== orderId && r.itemId === itemId
  );
  if (duplicateItemClaim) {
    return deepFreeze({
      verified: false,
      status: 'conflict',
      reason: 'item_double_claimed',
      orderId,
      itemId,
      ledgerId,
      receiptNo: nonEmptyStrOrNull(firstRc.receiptNo),
    });
  }

  const customName = nonEmptyStrOrNull(item.customName);
  const baseLabel = nonEmptyStrOrNull(item.label) || nonEmptyStrOrNull(firstRc.itemLabel);
  const itemName = customName || baseLabel || null;
  const makerMark = nonEmptyStrOrNull(item.makerMark) || nonEmptyStrOrNull(firstRc.makerMark) || null;

  return deepFreeze({
    verified: true,
    status: 'verified',
    reason: 'ok',
    orderId,
    itemId: item.itemId || itemId,
    ledgerId: ledgerEntry.id,
    receiptNo: nonEmptyStrOrNull(firstRc.receiptNo),
    itemName,
    baseLabel,
    customName,
    makerMark,
    buyerId: effectiveBuyerId,
    buyerName: nonEmptyStrOrNull(firstRc.buyerName) || spec?.buyerName || null,
    buyerOrg: nonEmptyStrOrNull(firstRc.buyerOrg) || spec?.buyerOrg || null,
    wielderId: receiptWielderId || expectedWielderId,
    wielderName: nonEmptyStrOrNull(firstRc.wielderName) || spec?.wielderName || null,
    owner: item.owner,
    paidGold: finiteOrNull(firstRc.paidGold) ?? finiteOrNull(ledgerEntry.delta),
    grossTotal: finiteOrNull(firstRc.grossTotal) ?? finiteOrNull(firstRc.paidGold),
    depositDeducted: finiteOrNull(firstRc.depositDeducted) ?? 0,
    depositLedgerId: nonEmptyStrOrNull(firstRc.depositLedgerId),
    weight: finiteOrNull(item.weight),
    handle: nonEmptyStrOrNull(item.handle),
    grade: finiteOrNull(item.grade),
    patternId: nonEmptyStrOrNull(item.patternId),
    patternName: nonEmptyStrOrNull(item.patternName),
    sharpness: finiteOrNull(item.sharpness),
    toughness: finiteOrNull(item.toughness),
    quenchScore: finiteOrNull(item.technique?.quenchScore),
    honeScore: finiteOrNull(item.technique?.honeScore),
    keepRidge: Boolean(item.technique?.keepRidge),
    guardFold: nonEmptyStrOrNull(item.technique?.guardFold),
    materialCounts: isPlainObj(item.materialCounts) ? { ...item.materialCounts } : null,
  });
}

/**
 * L02 & L11: Derives complete read-only status of the Small Guild first patrol order,
 * the deposit-backed follow-up order (`order-small-guild-deposit-01`), and the Big Guild
 * cooperation trial (`order-big-guild-coop-01`), keeping the first patrol sword immutable!
 */
export function querySmallGuildFollowUpFacts(state) {
  const sg = isPlainObj(state?.social?.smallGuild) ? state.social.smallGuild : {};
  const ledger = Array.isArray(state?.ledger) ? state.ledger : [];

  const firstOrder = verifyOrderDelivery(state, 'order-small-guild-01');
  const depositDelivery = verifyOrderDelivery(state, 'order-small-guild-deposit-01');
  const bigGuildDelivery = verifyOrderDelivery(state, 'order-big-guild-coop-01');

  const depActive = isPlainObj(sg.depositActive) ? sg.depositActive : null;
  const depTakeLedger = depActive?.ledgerId
    ? ledger.find((e) => isPlainObj(e) && e.id === depActive.ledgerId && e.kind === 'small_guild_deposit')
    : null;
  const depRefundLedger = depActive?.refundLedgerId
    ? ledger.find((e) => isPlainObj(e) && e.id === depActive.refundLedgerId && e.kind === 'small_guild_deposit_refund')
    : null;

  let depositStatus = 'locked';
  if (depositDelivery.verified) {
    depositStatus = 'settled';
  } else if (depActive?.status === 'held' && depTakeLedger) {
    depositStatus = 'held';
  } else if (depActive?.status === 'refunded' && depRefundLedger) {
    depositStatus = 'refunded';
  } else if (sg.depositUnlocked && firstOrder.verified) {
    depositStatus = 'available';
  }

  let bigGuildCoopStatus = 'locked';
  if (bigGuildDelivery.verified) {
    bigGuildCoopStatus = 'settled';
  } else if (sg.bigGuildInvited) {
    if (sg.bigGuildCoopAccepted) bigGuildCoopStatus = 'accepted';
    else if (sg.bigGuildCoopDeclined) bigGuildCoopStatus = 'declined';
    else bigGuildCoopStatus = 'invited';
  }

  return deepFreeze({
    guildName: nonEmptyStrOrNull(sg.name) || '铁炉互助会',
    growthTier: finiteOrNull(sg.growthTier) ?? 0,
    firstOrder,
    depositOrder: {
      orderId: 'order-small-guild-deposit-01',
      status: depositStatus,
      amount: finiteOrNull(depActive?.amount) ?? (ORDER_SLIPS.smallGuildDeposit?.depositGold || 35),
      depositLedgerId: depTakeLedger ? depTakeLedger.id : null,
      refundLedgerId: depRefundLedger ? depRefundLedger.id : null,
      delivery: depositDelivery,
    },
    bigGuildCoop: {
      orderId: 'order-big-guild-coop-01',
      status: bigGuildCoopStatus,
      delivery: bigGuildDelivery,
    },
  });
}

/**
 * L03: Exact `docs/collab/p00/ROOMS.md` v1 read-only display state output for:
 *   - `royal-hall/register`: 'plain' | 'pencilled'
 *   - `lamp-backroom/rack`:  'empty' | 'delivered'
 */
export function queryGuildRoomDisplays(state) {
  const c1 = isPlainObj(state?.chapter1) ? state.chapter1 : {};
  const followUpFacts = querySmallGuildFollowUpFacts(state);
  const firstOrder = followUpFacts.firstOrder;
  const dep = followUpFacts.depositOrder;
  const coop = followUpFacts.bigGuildCoop;

  const validGrevenReply = c1.grevenResponse === 'polite_wait' || c1.grevenResponse === 'firm_self';
  const veteranSkipped = Boolean(c1.skippedForVeteran && !c1.grevenAsked);
  const registerPencilled = Boolean(c1.grevenAsked === true && validGrevenReply && !veteranSkipped);

  const registerPoint = {
    roomId: 'royal-hall',
    pointId: 'register',
    fullKey: 'royal-hall/register',
    state: registerPencilled ? 'pencilled' : 'plain',
    responseKind: registerPencilled ? c1.grevenResponse : null,
    veteranSkipped,
    smallGuildVerified: firstOrder.verified,
    followupVerified: dep.delivery.verified,
    bigGuildCoopStatus: coop.status,
    summary: registerPencilled
      ? (firstOrder.verified
        ? '候补簿边保留铅笔小字，格雷文已记下你替互助会交出的巡防剑实绩。'
        : '候补簿页边留有一行铅笔店名，尚未正式签字担保。')
      : (veteranSkipped
        ? '高阶名店径直入厅议事，候补簿上未虚构冷遇铅笔记号。'
        : '候补簿页边干净空白，尚未记入铅笔候补字迹。'),
  };

  const rackDelivered = firstOrder.verified === true;
  const rackPoint = {
    roomId: 'lamp-backroom',
    pointId: 'rack',
    fullKey: 'lamp-backroom/rack',
    state: rackDelivered ? 'delivered' : 'empty',
    reason: firstOrder.reason,
    orderId: rackDelivered ? firstOrder.orderId : null,
    itemId: rackDelivered ? firstOrder.itemId : null,
    ledgerId: rackDelivered ? firstOrder.ledgerId : null,
    receiptNo: rackDelivered ? firstOrder.receiptNo : null,
    itemName: rackDelivered ? firstOrder.itemName : null,
    makerMark: rackDelivered ? firstOrder.makerMark : null,
    buyerId: rackDelivered ? firstOrder.buyerId : null,
    buyerName: rackDelivered ? firstOrder.buyerName : null,
    wielderId: rackDelivered ? firstOrder.wielderId : null,
    wielderName: rackDelivered ? firstOrder.wielderName : null,
    weight: rackDelivered ? firstOrder.weight : null,
    handle: rackDelivered ? firstOrder.handle : null,
    // L11: Follow-up business tracked cleanly alongside — NEVER overwrites primary first-order sword!
    followUp: {
      depositStatus: dep.status,
      depositLedgerId: dep.depositLedgerId,
      refundLedgerId: dep.refundLedgerId,
      depositOrderId: dep.delivery.verified ? dep.delivery.orderId : null,
      depositItemId: dep.delivery.verified ? dep.delivery.itemId : null,
      depositLedgerClearId: dep.delivery.verified ? dep.delivery.ledgerId : null,
      depositItemName: dep.delivery.verified ? dep.delivery.itemName : null,
      depositReceiptNo: dep.delivery.verified ? dep.delivery.receiptNo : null,
      bigGuildCoopStatus: coop.status,
      bigGuildCoopOrderId: coop.delivery.verified ? coop.delivery.orderId : null,
      bigGuildCoopItemId: coop.delivery.verified ? coop.delivery.itemId : null,
      bigGuildCoopLedgerId: coop.delivery.verified ? coop.delivery.ledgerId : null,
      bigGuildCoopReceiptNo: coop.delivery.verified ? coop.delivery.receiptNo : null,
    },
  };

  return deepFreeze({
    schemaVersion: ROOMS_SCHEMA_VERSION,
    rooms: {
      'royal-hall': {
        roomId: 'royal-hall',
        doorKey: 'guild',
        spotKey: 'guild-door',
        anchorId: 'royalGuildSteps',
        worldAnchor: { x: 1235, y: 3355 },
        points: {
          register: registerPoint,
        },
      },
      'lamp-backroom': {
        roomId: 'lamp-backroom',
        doorKey: 'lamp-guild',
        spotKey: 'lamp-door',
        anchorId: 'bakeryBackroom',
        worldAnchor: { x: 1560, y: 3475 },
        points: {
          rack: rackPoint,
        },
      },
    },
    byKey: {
      'royal-hall/register': registerPoint,
      'lamp-backroom/rack': rackPoint,
    },
  });
}

/**
 * L06: Generates Eileen's concrete 1–2 sentence usage feel strictly from verified real sword attributes
 * (`weight`, `handle`, `patternId`, `quenchScore`, `honeScore`, `materialCounts`).
 * Never invents unrecorded numbers or grants extra combat stats!
 */
export function describePatrolSwordFeel(fact) {
  if (!fact || fact.verified !== true) {
    return {
      hasSpecificFeel: false,
      weightBand: null,
      handleKey: null,
      craftTag: null,
      summary: '城内日常巡防一切平稳，还没换上铁匠街七号的新巡防剑。',
    };
  }

  const parts = [];
  let weightBand = null;
  if (typeof fact.weight === 'number' && Number.isFinite(fact.weight)) {
    const wTxt = Number.isInteger(fact.weight) ? String(fact.weight) : fact.weight.toFixed(1);
    if (fact.weight <= 11.5) {
      weightBand = 'light';
      parts.push(`分量才重 ${wTxt}，沿着城墙绕完两圈手腕也不发沉`);
    } else if (fact.weight <= 13.5) {
      weightBand = 'balanced';
      parts.push(`分量压在 ${wTxt}，配着城防盾格挡再反手削击正好趁手`);
    } else {
      weightBand = 'sturdy';
      parts.push(`重 ${wTxt} 的厚实身板压得住冲撞，夜里守门握着心里踏实`);
    }
  }

  let handleKey = null;
  if (fact.handle === 'wood') {
    handleKey = 'wood';
    parts.push('木柄握着干爽不黏手，下雨天巡街也省得打理');
  } else if (fact.handle === 'leather') {
    handleKey = 'leather';
    parts.push('皮缠柄咬手防滑，戴手套出汗也抓得稳');
  } else if (fact.handle) {
    handleKey = fact.handle;
    parts.push(`${HANDLE_LABELS[fact.handle] || fact.handle}握感贴手`);
  }

  let craftTag = null;
  if (fact.patternId === 'swallow_return') {
    craftTag = 'swallow_return';
    parts.push('内折护手收得利落，背脊也有劲道');
  } else if (typeof fact.honeScore === 'number' && fact.honeScore >= 70) {
    craftTag = 'sharp_hone';
    parts.push('开刃利落，试劈草靶毫不拖泥带水');
  } else if (typeof fact.quenchScore === 'number' && fact.quenchScore >= 70) {
    craftTag = 'solid_quench';
    parts.push('淬火匀实，磕碰几回也没卷刃');
  } else if (fact.materialCounts && (fact.materialCounts.steel || 0) >= 4) {
    craftTag = 'high_steel';
    parts.push('多掺了精钢，剑身挺括耐耗');
  } else if (fact.materialCounts && ((fact.materialCounts.copper || 0) >= 1 || (fact.materialCounts.redCopperSteel || 0) >= 1)) {
    craftTag = 'copper_blend';
    parts.push('里头掺了铜料，韧性稳当');
  }

  if (parts.length === 0) {
    return {
      hasSpecificFeel: false,
      weightBand: null,
      handleKey: null,
      craftTag: null,
      summary: '这把巡防剑用着扎实顺手，巡哨队里都夸七号铺肯交实货。',
    };
  }

  return {
    hasSpecificFeel: true,
    weightBand,
    handleKey,
    craftTag,
    summary: `${parts.join('，')}。`,
  };
}

/**
 * L07: Grounded read-only dialogue state for the 3 acquaintances (Maeve, Greven, Nora) + Eileen.
 * Strictly prohibits claiming events the player never experienced (e.g., declined Nora map,
 * self-discovered alley, skipped Greven, or veteran save)!
 */
export function queryAcquaintanceDialogues(state) {
  const c1 = isPlainObj(state?.chapter1) ? state.chapter1 : {};
  const cl = isPlainObj(state?.cityLife) ? state.cityLife : {};
  const rooms = queryGuildRoomDisplays(state);
  const register = rooms.byKey['royal-hall/register'];
  const rack = rooms.byKey['lamp-backroom/rack'];
  const followUp = querySmallGuildFollowUpFacts(state);
  const first = followUp.firstOrder;
  const dep = followUp.depositOrder;
  const coop = followUp.bigGuildCoop;
  const feel = describePatrolSwordFeel(first);

  // 1) Greven (Royal Steps + Guild Hall) — cautious, remembers real work without fabricating waitlist encounter!
  let grevenLine = null;
  if (first.verified) {
    const swordLabel = first.itemName || '巡防剑';
    if (register.state === 'pencilled') {
      grevenLine = dep.delivery.verified
        ? `候补簿边那行铅笔字我一直留着。先是艾琳佩着你交的「${swordLabel}」巡街，如今互助会的订金续单你也按约结清了——七号铺的履约我记下了，但大公会的整车担保规矩仍要一步步看。`
        : `候补簿边那行铅笔字我还没擦。听城防那边回话，你替互助会交出的「${swordLabel}」已经配到巡哨艾琳手上——小铺肯交实货，我记下了，不过整车大单仍看长期履约。`;
    } else if (register.veteranSkipped) {
      grevenLine = `城防那边提过你替互助会交出的「${swordLabel}」，老牌工坊的手艺果然稳当。`;
    } else {
      grevenLine = dep.delivery.verified
        ? `虽未曾在候补簿边留过名，但城防巡哨佩着你交的「${swordLabel}」，连互助会订金续单也实打实结清了——这份口碑我认，不过大公会整车门槛仍在。`
        : `虽未曾在候补簿边留过名，但城防那边传回话，你替互助会交出的「${swordLabel}」已在艾琳巡哨手上用着。大公会依然谨慎，但这家小铺做成的事我记下了。`;
    }
    if (coop.status === 'settled') {
      grevenLine += ' 商路处那笔合作试单也验收入册了。';
    } else if (coop.status === 'declined') {
      grevenLine += ' 商路处合作试单你暂辞了也无妨，随时可重谈。';
    }
  }

  // 2) Nora — ONLY mentions events she personally participated in!
  let noraLine = null;
  if (c1.noraDrawnMap === true) {
    noraLine = first.verified
      ? `还记得我在退单背面画的那盏小灯吗？听说你真替互助会交出了巡防剑「${first.itemName || '铁钢剑'}」，艾琳已经佩着它巡城啦。`
      : '退单背面我画的小灯与两条巷子还在手记里，什么时候想顺路去面包房后屋看看都可以。';
  } else if (c1.noraDeclined === true) {
    noraLine = first.verified
      ? `上次你说想自己逛逛，没想到你靠自己摸到后屋还真替互助会交出了一把巡防剑，厉害！`
      : null;
  } else if (first.verified) {
    // Player never asked Greven or never took Nora's map -> Nora NEVER claims she drew a map or saw Greven reject them!
    noraLine = `广场上都在说，你们铺子替铁炉互助会打出的巡防剑已经配到城防队手上了。`;
  }

  // 3) Maeve (Bakery Backroom) — real rack tag + follow-up continuity
  let maeveFollowUpLine = null;
  if (rack.state === 'delivered') {
    if (dep.status === 'settled') {
      maeveFollowUpLine = `首单那把「${rack.itemName}」挂签好好留在架边，后续订金续单「${dep.delivery.itemName}」（收据 ${dep.delivery.receiptNo}）也已入册，互助会和商路处都认你的炉印。`;
    } else if (dep.status === 'held') {
      maeveFollowUpLine = `首单挂签还在桌边留着；续单的 ${dep.amount} 金订金（流水 ${dep.depositLedgerId}）已经记在账上，交剑前绝不会替你提前算履约。`;
    } else if (dep.status === 'refunded') {
      maeveFollowUpLine = `首单挂签原样留着；之前那笔续单订金已经退清取消，随时手头宽裕了还能在柜台重开。`;
    } else {
      maeveFollowUpLine = `桌边木架挂着首单的巡防剑挂签，可以随时凑近核对物品、炉印与收据；巡哨艾琳也在广场一带佩着这把剑走动。`;
    }
  }

  return deepFreeze({
    eileen: {
      hasDeliveredSword: first.verified,
      firstOrder: first,
      feel,
      depositSettled: dep.delivery.verified,
      depositItemName: dep.delivery.verified ? dep.delivery.itemName : null,
      alreadyRecordedInNotebook: Boolean(first.verified && cl.eileenSwordSeenItemId === first.itemId),
    },
    greven: {
      registerState: register.state,
      hasWorkMemory: Boolean(grevenLine),
      line: grevenLine,
    },
    nora: {
      participatedInLampSketch: c1.noraDrawnMap === true,
      declinedByPlayer: c1.noraDeclined === true,
      line: noraLine,
    },
    maeve: {
      rackState: rack.state,
      rackChecked: Boolean(rack.state === 'delivered' && cl.rackCheckedItemId === rack.itemId),
      followUpLine: maeveFollowUpLine,
    },
  });
}

/** Unified frozen snapshot for hooks, tests & overlays (zero state mutation). */
export function queryCityLifeSummary(state) {
  const followUp = querySmallGuildFollowUpFacts(state);
  const rooms = queryGuildRoomDisplays(state);
  const dialogues = queryAcquaintanceDialogues(state);
  const cl = isPlainObj(state?.cityLife) ? state.cityLife : {};
  const first = followUp.firstOrder;
  return deepFreeze({
    schemaVersion: ROOMS_SCHEMA_VERSION,
    patrolSword: first,
    followUp,
    rooms,
    dialogues,
    crossVerified: Boolean(
      first.verified
      && cl.eileenSwordSeenItemId === first.itemId
      && cl.rackCheckedItemId === first.itemId
    ),
    eileenSeenMatches: Boolean(first.verified && cl.eileenSwordSeenItemId === first.itemId),
    rackCheckedMatches: Boolean(first.verified && cl.rackCheckedItemId === first.itemId),
  });
}

/**
 * L03: Concrete Blank & Delivered sample outputs for Codex / Claude integration tests & docs.
 */
export const ROOM_DISPLAY_SAMPLES = deepFreeze({
  blank: queryGuildRoomDisplays({
    chapter1: { grevenAsked: false, grevenResponse: null, skippedForVeteran: false },
    social: { smallGuild: { name: '铁炉互助会', smallOrderDone: false, depositUnlocked: false, growthTier: 0 } },
    receipts: [],
    items: {},
    ledger: [],
  }),
  delivered: queryGuildRoomDisplays({
    chapter1: { grevenAsked: true, grevenResponse: 'polite_wait', skippedForVeteran: false, smallGuildDoorSignChanged: true, smallGuildProofReceiptNo: 'OD-4012' },
    social: { smallGuild: { name: '铁炉互助会', smallOrderDone: true, depositUnlocked: true, growthTier: 1 } },
    receipts: [{
      receiptNo: 'OD-4012',
      orderId: 'order-small-guild-01',
      itemId: 'sw-sample-patrol-01',
      itemLabel: '手打2钢8铁 · 精品木柄剑',
      makerMark: '艾拉·燕羽炉印',
      buyerId: 'hark',
      buyerName: '巡防队长·哈克',
      buyerOrg: '铁炉互助会',
      wielderId: 'eileen',
      wielderName: '艾琳（城防巡防）',
      paidGold: 108,
      ledgerId: 'led-4',
    }],
    items: {
      'sw-sample-patrol-01': {
        itemId: 'sw-sample-patrol-01',
        kind: 'sword',
        label: '手打2钢8铁 · 精品木柄剑',
        makerMark: '艾拉·燕羽炉印',
        formed: true,
        owner: 'sold:hark',
        weight: 12,
        handle: 'wood',
        grade: 2,
      },
    },
    ledger: [{
      id: 'led-4',
      delta: 108,
      kind: 'order_delivery',
      refId: 'order-small-guild-01',
    }],
  }),
});
