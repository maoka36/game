// Catalog adapter for P01 Shop Life events.
// Batch 1 provides foundational daily shop beats so Batch 1 is 100% standalone & cherry-pickable;
// Batch 2 expands this catalog with the complete 6 neighbor events (Maeve, Baker, Bran, Nora, Eileen, Barkeep),
// 4 verifiable condition types (borrow, repair, specific_sword, custody), strict first-sword verification, and revisit variants.

export const CORE_DAY_BEATS = Object.freeze([
  Object.freeze({
    eventId: 'evt-shop-morning-hearth',
    npcId: 'baker',
    npcName: '面包师傅',
    title: '早班余温与开炉整理',
    category: 'custody',
    requiresForging: false,
    isQuietMorning: true,
    minDay: 1,
    concreteObject: Object.freeze({ id: 'bakery_oven_peel', name: '松了铆钉的烤炉长拨' }),
    motivation: '清晨送完第一批面包，先借七号铺墙角暂存长拨，不催打铁。',
    aftermath: '收早市来取时门边多一句熟客招呼，铺内保持安静营业节奏。',
    choices: Object.freeze([
      Object.freeze({
        choiceId: 'accept_custody',
        label: '接下暂存并挂上台签',
        kind: 'accept',
        custodyObject: Object.freeze({ objectId: 'bakery_oven_peel', objectName: '松了铆钉的烤炉长拨', ownerNpcId: 'baker' }),
      }),
      Object.freeze({
        choiceId: 'defer_later',
        label: '暂缓到明天早班再放',
        kind: 'defer',
      }),
      Object.freeze({
        choiceId: 'decline_politely',
        label: '只寒暄两句，今天不收暂存',
        kind: 'decline',
      }),
    ]),
    dialogue: Object.freeze({
      opening: Object.freeze([
        '面包师傅：早班刚出炉，这根烤炉长拨铆钉松了，方便在你墙角先寄放半天吗？',
        '你：放门边木架就好，不用急着今天敲。',
      ]),
      revisitAccepted: Object.freeze([
        '面包师傅：多亏你替我看住长拨，早班面包给你留着余温。',
      ]),
      revisitDeclined: Object.freeze([
        '面包师傅：炉台忙就别添乱，下回顺路再聊。',
      ]),
    }),
  }),
  Object.freeze({
    eventId: 'evt-shop-counter-check',
    npcId: 'nora',
    npcName: '诺拉',
    title: '登记处借尺核门牌',
    category: 'borrow',
    requiresForging: false,
    isQuietMorning: false,
    minDay: 1,
    concreteObject: Object.freeze({ id: 'shop_brass_ruler', name: '铺中铜边直尺' }),
    motivation: '登记处核对铁匠街门牌尺码，临时借用铺里铜边直尺，用完原样送还。',
    aftermath: '归还时在借条背面留下清晰街区抄录，不触碰大公会审核。',
    choices: Object.freeze([
      Object.freeze({
        choiceId: 'lend_ruler',
        label: '记张借条，把铜边直尺借给她',
        kind: 'accept',
        loanObject: Object.freeze({ objectId: 'shop_brass_ruler', objectName: '铺中铜边直尺', borrowerNpcId: 'nora' }),
      }),
      Object.freeze({
        choiceId: 'defer_later',
        label: '稍后再来借',
        kind: 'defer',
      }),
      Object.freeze({
        choiceId: 'decline_politely',
        label: '今天铁砧正要用尺，婉拒借出',
        kind: 'decline',
      }),
    ]),
    dialogue: Object.freeze({
      opening: Object.freeze([
        '诺拉：门牌册差两寸对不上，借你柜台那把铜边直尺用半日行吗？',
        '你：记上借条带走吧，用完放回柜台。',
      ]),
      revisitAccepted: Object.freeze([
        '诺拉：直尺原样送回来了，顺手替你把街口新门牌抄在纸背。',
      ]),
      revisitDeclined: Object.freeze([
        '诺拉：铁砧正要用就不打扰了，我回登记处翻旧卷尺去。',
      ]),
    }),
  }),
  Object.freeze({
    eventId: 'evt-shop-evening-rest',
    npcId: 'bran',
    npcName: '布兰',
    title: '驮车铁扣顺手小修',
    category: 'repair',
    requiresForging: false,
    isQuietMorning: false,
    minDay: 1,
    concreteObject: Object.freeze({ id: 'bran_wagon_buckle', name: '裂口的驮车铁扣环' }),
    motivation: '出车前发现驮车扣环裂了一丝，拿来请七号铺看看是否能用现料补或先暂缓。',
    aftermath: '补牢后布兰路过铺口顺手照看招牌，缺料推辞也完全不伤交情。',
    materialCost: Object.freeze({ iron: 1 }),
    narrativeFallback: '不耗库存原料，趁炉边余温把旧扣环敲回原位应急。',
    choices: Object.freeze([
      Object.freeze({
        choiceId: 'repair_with_iron',
        label: '用 1 份轻铁补牢扣环（输出扣料意图）',
        kind: 'accept',
        requiresMaterials: Object.freeze({ iron: 1 }),
      }),
      Object.freeze({
        choiceId: 'repair_narrative_only',
        label: '仅趁余温敲直应急（纯叙事不耗料）',
        kind: 'accept',
        narrativeOnly: true,
      }),
      Object.freeze({
        choiceId: 'defer_later',
        label: '暂缓留单，补料后再修',
        kind: 'defer',
      }),
      Object.freeze({
        choiceId: 'decline_politely',
        label: '手头料紧，婉拒这桩小修',
        kind: 'decline',
      }),
    ]),
    dialogue: Object.freeze({
      opening: Object.freeze([
        '布兰：驮车铁扣裂了道缝，有一份轻铁补上最好；要是料紧我就先去别处借个扣。',
        '你：我先看看料筐，行就帮你敲牢。',
      ]),
      revisitAccepted: Object.freeze([
        '布兰：铁扣稳得很，路过顺手替你紧了下门口招牌钉。',
      ]),
      revisitDeclined: Object.freeze([
        '布兰：料留着打正经剑要紧，我找车行借了个备扣顶上了。',
      ]),
    }),
  }),
]);

export function getEventsCatalog(customCatalog) {
  return Array.isArray(customCatalog) && customCatalog.length > 0 ? customCatalog : CORE_DAY_BEATS;
}

export function getEventById(eventId, customCatalog) {
  return getEventsCatalog(customCatalog).find((e) => e.eventId === eventId) || null;
}
