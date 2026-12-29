// Tasks 5, 6, 7, 8: Full Catalog of Six Neighbor Events (Maeve, Baker, Bran, Nora, Eileen, Barkeep).
// DESIGN GUARANTEES:
//   - Covers all 6 characters: 梅芙 (maeve), 面包师傅 (baker), 布兰 (bran), 诺拉 (nora), 艾琳 (eileen), 酒馆掌柜 (barkeep).
//   - 4 of 6 require ZERO blacksmithing (`requiresForging: false`, exceeding "at least 2").
//   - Preserves a quiet morning (`evt-baker-quiet-bread`, `isQuietMorning: true`).
//   - Covers ALL 4 verifiable condition types: `custody` (暂存), `borrow` (借物), `repair` (修补), `specific_sword` (指定剑).
//   - Every event has 1 concrete object, character motivation, aftermath change, short dialogues (<= 2 lines per node!),
//     >= 2 meaningful player choices, revisit dialogue differences, and pure narrative fallbacks using ONLY obtainable materials.
//   - Guards Streetlamp Small Guild, Golden Lion, and White Feather relationships — ZERO forced romance, combat, guild joining, or lore conclusions!

import {
  verifyBorrowCondition,
  verifyCustodyCondition,
  verifyRepairCondition,
  verifyFirstPatrolSword,
} from './conditions.js';

export const SIX_NEIGHBOR_EVENTS = Object.freeze([
  // 1) 面包师傅 (baker) — 暂存 (custody) + 安静的早晨 + 不要求打铁
  Object.freeze({
    eventId: 'evt-baker-quiet-bread',
    npcId: 'baker',
    npcName: '面包师傅',
    sceneIds: Object.freeze(['shop', 'bakery-front']),
    title: '安静早晨与烤炉长拨',
    category: 'custody',
    requiresForging: false,
    isQuietMorning: true,
    minDay: 1,
    concreteObject: Object.freeze({
      id: 'bakery_oven_peel',
      name: '松了铆钉的烤炉木柄长拨（配早班小麦面包纸包）',
    }),
    motivation: '清晨头炉刚出锅，面包师傅赶早市送货，顺手把余温面包放门边，请七号铺暂存一根松了铆钉的长拨，不催今天打铁。',
    aftermath: '收早市来取时门边多一句暖心招呼，铺子保持轻松安静的晨间节奏。',
    narrativeFallback: '长拨与早班纸包仅以独立 journal.custody 台签追踪，不向正式背包发道具。',
    relationshipGuard: '仅邻里照面，不强加商业捆绑或额外系统经济。',
    choices: Object.freeze([
      Object.freeze({
        choiceId: 'accept_custody',
        label: '接下长拨暂存，挂上铺中台签',
        kind: 'accept',
        custodyObject: Object.freeze({
          objectId: 'bakery_oven_peel',
          objectName: '松了铆钉的烤炉木柄长拨',
          ownerNpcId: 'baker',
        }),
      }),
      Object.freeze({
        choiceId: 'accept_quiet_tea',
        label: '一起喝半杯热茶，把长拨靠在干爽墙角暂存',
        kind: 'accept',
        narrativeOnly: true,
        custodyObject: Object.freeze({
          objectId: 'bakery_oven_peel',
          objectName: '松了铆钉的烤炉木柄长拨',
          ownerNpcId: 'baker',
        }),
      }),
      Object.freeze({
        choiceId: 'defer_later',
        label: '暂缓到明天早班再寄放',
        kind: 'defer',
      }),
      Object.freeze({
        choiceId: 'decline_politely',
        label: '只寒暄两句，今天暂不收寄放',
        kind: 'decline',
      }),
    ]),
    dialogue: Object.freeze({
      opening: Object.freeze([
        '面包师傅：早班刚出炉，这根烤炉长拨铆钉松了，先借你墙角寄放半天行吗？不急着打铁。',
        '你：放门边干爽木架就行，忙完早市再来拿。',
      ]),
      revisitByChoice: Object.freeze({
        accept_custody: Object.freeze([
          '面包师傅：台签挂得真整齐，长拨一点没受潮。',
          '面包师傅：往后早班出炉，窗边照旧给你留个温热的。',
        ]),
        accept_quiet_tea: Object.freeze([
          '面包师傅：早上那半杯热茶喝得舒坦，长拨我顺手带回去啦。',
          '面包师傅：清早不急着敲锤，街上才像过日子。',
        ]),
        deferred: Object.freeze([
          '面包师傅：明早出炉我还路过门口，方便时再放你那儿。',
        ]),
        declined: Object.freeze([
          '面包师傅：炉台忙就别添事，我先搁自己灶边靠着。',
        ]),
      }),
    }),
    verifyOnAccept(world, journal) {
      return verifyCustodyCondition(world, journal, {
        phase: 'accept',
        objectId: 'bakery_oven_peel',
        ownerNpcId: 'baker',
        eventId: 'evt-baker-quiet-bread',
      });
    },
    verifyCondition(world, journal, _shopDay, opts = {}) {
      const phase = opts.eventState?.status === 'accepted' ? 'settle' : 'accept';
      return verifyCustodyCondition(world, journal, {
        phase,
        objectId: 'bakery_oven_peel',
        ownerNpcId: 'baker',
        eventId: 'evt-baker-quiet-bread',
      });
    },
  }),

  // 2) 诺拉 (nora) — 借物 (borrow) + 不要求打铁 + 严守金狮/登记处边界
  Object.freeze({
    eventId: 'evt-nora-ink-measure',
    npcId: 'nora',
    npcName: '诺拉',
    sceneIds: Object.freeze(['shop', 'capital', 'royal-hall']),
    title: '登记处借尺核门牌',
    category: 'borrow',
    requiresForging: false,
    isQuietMorning: false,
    minDay: 1,
    concreteObject: Object.freeze({
      id: 'shop_brass_ruler',
      name: '铺中铜边直尺',
    }),
    motivation: '诺拉在公共登记处核对铁匠街门牌册，临时找不到卷尺，来借七号铺量剑胚的铜边直尺，用完原样送还。',
    aftermath: '还尺时在借条背面抄清附近门牌与常规料行情小注，不擅自替金狮公会改审核、不杜撰未画过的小灯图。',
    narrativeFallback: '以独立 journal.loans 借物条登记铜边直尺去向，不新增正式道具。',
    relationshipGuard: '区分公共登记处书记职责与金狮皇家公会审批，绝不越权许诺。',
    choices: Object.freeze([
      Object.freeze({
        choiceId: 'lend_ruler',
        label: '记一张短借条，把铜边直尺借给她带走',
        kind: 'accept',
        loanObject: Object.freeze({
          objectId: 'shop_brass_ruler',
          objectName: '铺中铜边直尺',
          borrowerNpcId: 'nora',
        }),
      }),
      Object.freeze({
        choiceId: 'measure_at_counter',
        label: '让她在柜台边当场对照门牌册量完（仍记一次借还）',
        kind: 'accept',
        narrativeOnly: true,
        loanObject: Object.freeze({
          objectId: 'shop_brass_ruler',
          objectName: '铺中铜边直尺',
          borrowerNpcId: 'nora',
        }),
      }),
      Object.freeze({
        choiceId: 'defer_later',
        label: '手边正在量坯，晚点或明天再来借',
        kind: 'defer',
      }),
      Object.freeze({
        choiceId: 'decline_politely',
        label: '今天铁砧离不开直尺，礼貌婉拒',
        kind: 'decline',
      }),
    ]),
    dialogue: Object.freeze({
      opening: Object.freeze([
        '诺拉：门牌册差两寸对不上，借你柜台那把铜边直尺核对一下行吗？',
        '你：记上名字拿去吧，核完放回柜台就好。',
      ]),
      revisitByChoice: Object.freeze({
        lend_ruler: Object.freeze([
          '诺拉：直尺原样送回，边角一点没磕，我把街口新门牌号抄在借条背面了。',
          '诺拉：大公会那头的排期我动不了，但这点街面杂录倒能帮你省腿脚。',
        ]),
        measure_at_counter: Object.freeze([
          '诺拉：就在柜台量完真省心，省得我又把尺落台阶上！',
          '诺拉：登记处的规矩还是照章走，不过七号铺的门牌我已经标清了。',
        ]),
        deferred: Object.freeze([
          '诺拉：等你炉前忙完我再拐过来借，不急这一刻。',
        ]),
        declined: Object.freeze([
          '诺拉：铁砧正要用尺就别耽搁你，我回登记处翻抽屉找旧卷尺去。',
        ]),
      }),
    }),
    verifyOnAccept(world, journal) {
      return verifyBorrowCondition(world, journal, {
        phase: 'accept',
        objectId: 'shop_brass_ruler',
        borrowerNpcId: 'nora',
        eventId: 'evt-nora-ink-measure',
      });
    },
    verifyCondition(world, journal, _shopDay, opts = {}) {
      const phase = opts.eventState?.status === 'accepted' ? 'settle' : 'accept';
      return verifyBorrowCondition(world, journal, {
        phase,
        objectId: 'shop_brass_ruler',
        borrowerNpcId: 'nora',
        eventId: 'evt-nora-ink-measure',
      });
    },
  }),

  // 3) 酒馆掌柜 (barkeep) — 修补 (repair) + 可选纯叙事不耗料 / 1 份轻铁
  Object.freeze({
    eventId: 'evt-barkeep-kettle-hook',
    npcId: 'barkeep',
    npcName: '酒馆掌柜',
    sceneIds: Object.freeze(['shop', 'kettle-tavern']),
    title: '门檐铜壶旧挂钩',
    category: 'repair',
    requiresForging: false,
    isQuietMorning: false,
    minDay: 1,
    concreteObject: Object.freeze({
      id: 'tavern_kettle_hook',
      name: '弯折的门檐铁挂钩',
    }),
    motivation: '昨夜河风把铜壶酒馆门檐的招牌铜壶吹晃了，掌柜拎着旧铁挂钩来求修直加固，舍不得换掉老挂钩。',
    aftermath: '修稳后酒馆门外铜壶不再乱晃，炉边多一句街坊实话；不额外发钱，不编造未交付巡防剑的传闻。',
    materialCost: Object.freeze({ iron: 1 }),
    narrativeFallback: '缺轻铁时可选「趁余温冷敲归正（纯叙事不耗料）」或暂缓/婉拒。',
    relationshipGuard: '沿用试演铜壶酒馆定位，不新增第二套经济、不绑定主线势力结论。',
    choices: Object.freeze([
      Object.freeze({
        choiceId: 'repair_with_iron',
        label: '用 1 份轻铁补焊弯钩（输出上游扣料意图）',
        kind: 'accept',
        requiresMaterials: Object.freeze({ iron: 1 }),
      }),
      Object.freeze({
        choiceId: 'repair_cold_straighten',
        label: '不耗原料，趁余温敲直旧钩应急（纯叙事替代）',
        kind: 'accept',
        narrativeOnly: true,
      }),
      Object.freeze({
        choiceId: 'defer_later',
        label: '料紧先暂缓，补到轻铁再加固',
        kind: 'defer',
      }),
      Object.freeze({
        choiceId: 'decline_politely',
        label: '手头忙不过来，请掌柜先把铜壶收进门内',
        kind: 'decline',
      }),
    ]),
    dialogue: Object.freeze({
      opening: Object.freeze([
        '酒馆掌柜：河风把门外铜壶挂钩吹弯了，有份轻铁补一道最好，料紧也能先敲直顶一顶。',
        '你：拿来给我瞧瞧，看是补铁还是先归正。',
      ]),
      revisitByChoice: Object.freeze({
        repair_with_iron: Object.freeze([
          '酒馆掌柜：补过铁的挂钩稳得很，昨晚起风门外一点没晃。',
          '酒馆掌柜：火边空椅随时给你留着，鞋湿了进来烤烤。',
        ]),
        repair_cold_straighten: Object.freeze([
          '酒馆掌柜：敲直的旧钩先挂稳了，老壶看着还是顺眼。',
          '酒馆掌柜：等过阵子料宽裕了，我再提过来请你加道铁箍。',
        ]),
        deferred: Object.freeze([
          '酒馆掌柜：没事，我先把铜壶挪进柜台，等你轻铁宽裕了再补。',
        ]),
        declined: Object.freeze([
          '酒馆掌柜：先挂屋里也挡不了客人进门，不耽搁你打正经活。',
        ]),
      }),
    }),
    verifyOnAccept(world, journal, shopDay, opts = {}) {
      const narrativeOnly = opts.choiceId === 'repair_cold_straighten';
      return verifyRepairCondition(world, journal, shopDay, {
        requiredMaterials: narrativeOnly ? null : { iron: 1 },
        narrativeOnly,
        narrativeFallback: '不耗原料，趁余温敲直旧钩应急。',
      });
    },
    verifyCondition(world, journal, shopDay, opts = {}) {
      const choiceId = opts.choiceId || opts.eventState?.choiceId || 'repair_with_iron';
      const narrativeOnly = choiceId === 'repair_cold_straighten';
      return verifyRepairCondition(world, journal, shopDay, {
        requiredMaterials: narrativeOnly ? null : { iron: 1 },
        narrativeOnly,
        narrativeFallback: '不耗原料，趁余温敲直旧钩应急。',
      });
    },
  }),

  // 4) 布兰 (bran) — 修补 (repair) + 需轻微炉活，缺料可暂缓/推辞/纯叙事替代
  Object.freeze({
    eventId: 'evt-bran-cart-buckle',
    npcId: 'bran',
    npcName: '布兰',
    sceneIds: Object.freeze(['shop', 'capital']),
    title: '驮车裂扣与备绳',
    category: 'repair',
    requiresForging: true,
    isQuietMorning: false,
    minDay: 1,
    concreteObject: Object.freeze({
      id: 'bran_wagon_buckle',
      name: '裂口的驮车绑绳铁扣环',
    }),
    motivation: '布兰替驮队检车时发现绑麦袋的铁扣裂了口，拿来找七号铺重铆或讨个应急法子，不催促出城也不强加战斗。',
    aftermath: '补牢后布兰路过铺门顺手紧一下木招牌钉子；守住驮队与白羽、街灯各干各活的默契。',
    materialCost: Object.freeze({ iron: 2 }),
    narrativeFallback: '若暂缺 2 份轻铁，可选「旧扣收口配双结应急（纯叙事替代）」、暂缓留单或婉拒。',
    relationshipGuard: '不强加出城战斗或虚构西桥功劳；未结伴出城绝不写成同场历险。',
    choices: Object.freeze([
      Object.freeze({
        choiceId: 'repair_buckle_iron',
        label: '用 2 份轻铁热锻重铆铁扣（输出上游扣料意图）',
        kind: 'accept',
        requiresMaterials: Object.freeze({ iron: 2 }),
      }),
      Object.freeze({
        choiceId: 'repair_buckle_narrative',
        label: '敲平毛刺并绑牢备绳应急（纯叙事不耗料）',
        kind: 'accept',
        narrativeOnly: true,
      }),
      Object.freeze({
        choiceId: 'defer_later',
        label: '轻铁先紧着正单，这扣暂缓到明天',
        kind: 'defer',
      }),
      Object.freeze({
        choiceId: 'decline_politely',
        label: '婉拒，让布兰先向驮队车棚借个备扣',
        kind: 'decline',
      }),
    ]),
    dialogue: Object.freeze({
      opening: Object.freeze([
        '布兰：驮车绑绳的铁扣裂了一道，你炉上有两份轻铁能帮我重铆一下吗？',
        '你：我先核一眼料筐，料够就给你铆实，料紧也能先应急。',
      ]),
      revisitByChoice: Object.freeze({
        repair_buckle_iron: Object.freeze([
          '布兰：重铆的铁扣死结实，拉满车绳都没松半寸。',
          '布兰：顺手把你门口招牌歪掉的那颗钉子又敲稳了。',
        ]),
        repair_buckle_narrative: Object.freeze([
          '布兰：毛刺敲平后绳子不磨手了，这趟先稳稳顶着。',
          '布兰：等下趟进城宽裕了，我再带料来请你打个新的。',
        ]),
        deferred: Object.freeze([
          '布兰：不急，发车还早，等你空出炉火我再拎过来。',
        ]),
        declined: Object.freeze([
          '布兰：正经订单要紧，我已经在车棚借到备扣换上了。',
        ]),
      }),
    }),
    verifyOnAccept(world, journal, shopDay, opts = {}) {
      const narrativeOnly = opts.choiceId === 'repair_buckle_narrative';
      return verifyRepairCondition(world, journal, shopDay, {
        requiredMaterials: narrativeOnly ? null : { iron: 2 },
        narrativeOnly,
        narrativeFallback: '敲平毛刺并绑牢备绳应急，不耗库存材料。',
      });
    },
    verifyCondition(world, journal, shopDay, opts = {}) {
      const choiceId = opts.choiceId || opts.eventState?.choiceId || 'repair_buckle_iron';
      const narrativeOnly = choiceId === 'repair_buckle_narrative';
      return verifyRepairCondition(world, journal, shopDay, {
        requiredMaterials: narrativeOnly ? null : { iron: 2 },
        narrativeOnly,
        narrativeFallback: '敲平毛刺并绑牢备绳应急，不耗库存材料。',
      });
    },
  }),

  // 5) 艾琳 (eileen) — 指定剑 (specific_sword) + 严苛五重核验（Task 7）
  Object.freeze({
    eventId: 'evt-eileen-patrol-check',
    npcId: 'eileen',
    npcName: '艾琳',
    sceneIds: Object.freeze(['shop', 'capital']),
    title: '换班拭刃与首把巡防剑核验',
    category: 'specific_sword',
    requiresForging: false,
    isQuietMorning: false,
    minDay: 1,
    concreteObject: Object.freeze({
      id: 'eileen_first_patrol_sword',
      name: '艾琳所佩首把城防巡防剑（含真实收据与炉印）',
    }),
    motivation: '艾琳城防换班路过七号铺，只认通过真实 receipt + ledger + item + 买方(哈克) + 执用人(艾琳) 验明正身的首把巡防剑。',
    aftermath: '按实剑重量、握柄和淬火/开刃记录真实使用反馈，绝不把旧剑、寄售、已佩戴、训练坯或续单冒充首把剑。',
    narrativeFallback: '未交付首把巡防剑时不可触发拭刃结算，可暂缓或婉拒，只保留平常巡街致意。',
    relationshipGuard: '公事公办的城防巡哨交情，不强加恋爱、额外战斗数值或防具提前剧透。',
    choices: Object.freeze([
      Object.freeze({
        choiceId: 'verify_and_oil_sword',
        label: '核验首把巡防剑真伪并免费拭刃上油',
        kind: 'accept',
        narrativeOnly: true,
      }),
      Object.freeze({
        choiceId: 'verify_and_log_feel',
        label: '核对炉印与收据，把艾琳真实手感记入手记',
        kind: 'accept',
        narrativeOnly: true,
      }),
      Object.freeze({
        choiceId: 'defer_later',
        label: '暂缓，待首把巡防剑交实后再核验',
        kind: 'defer',
      }),
      Object.freeze({
        choiceId: 'decline_politely',
        label: '婉拒拭刃，只隔柜点头致意',
        kind: 'decline',
      }),
    ]),
    dialogue: Object.freeze({
      opening: Object.freeze([
        '艾琳：换班路过铁匠街。若铺里交出的首把巡防剑已配到我腰上，可以顺手核对一下炉印与护手。',
        '你：拿上柜台来对照收据号吧，只认真正交出那一把。',
      ]),
      revisitByChoice: Object.freeze({
        verify_and_oil_sword: Object.freeze([
          '艾琳：上过油后收鞘顺手多了，巡完南广场也没见水汽锈斑。',
        ]),
        verify_and_log_feel: Object.freeze([
          '艾琳：记下的分量和握柄贴手处很准，往后再打城防单能派上用场。',
        ]),
        deferred: Object.freeze([
          '艾琳：不急，哪天首把巡防剑真交到巡防队手上，我换班再来核。',
        ]),
        declined: Object.freeze([
          '艾琳：明白，我先回广场值下一班巡防。',
        ]),
      }),
    }),
    verifyOnAccept(world, _journal, _shopDay, opts = {}) {
      return verifyFirstPatrolSword(world, opts.candidateItemId || null);
    },
    verifyCondition(world, _journal, _shopDay, opts = {}) {
      return verifyFirstPatrolSword(world, opts.candidateItemId || opts.eventState?.metadata?.candidateItemId || null);
    },
    buildSettleIntents(world, _journal, _shopDay, opts = {}) {
      const check = verifyFirstPatrolSword(world, opts.candidateItemId || opts.eventState?.metadata?.candidateItemId || null);
      if (!check.ok) return [];
      return [
        {
          kind: 'verify_patrol_sword_echo',
          orderId: check.orderId,
          itemId: check.itemId,
          ledgerId: check.ledgerId,
          receiptNo: check.receiptNo,
          buyerId: check.buyerId,
          wielderId: check.wielderId,
          feelSummary: check.feel.summary,
          choiceId: opts.choiceId,
        },
      ];
    },
  }),

  // 6) 梅芙 (maeve) — 暂存 (custody) + 挂签/订金真伪对照 + 守街灯/金狮/白羽关系边界
  Object.freeze({
    eventId: 'evt-maeve-tag-ledger',
    npcId: 'maeve',
    npcName: '梅芙',
    sceneIds: Object.freeze(['shop', 'lamp-backroom']),
    title: '后屋铜丝挂签盒暂存与核账',
    category: 'custody',
    requiresForging: false,
    isQuietMorning: false,
    minDay: 1,
    concreteObject: Object.freeze({
      id: 'maeve_rack_tag_box',
      name: '街灯后屋铜丝挂签盒',
    }),
    motivation: '面包房后屋墙角返潮，梅芙把装空白木牌和旧垫款票根的铜丝盒送来暂存一夜，顺便核对真实剑架挂签与 35 金订金。',
    aftermath: '次日取回时按真实单据留记录；尊重玩家是否入会，既不贬低金狮也不替白羽拿主意。',
    narrativeFallback: '铜丝挂签盒以独立 journal.custody 追踪过夜与交还，无需新增正式库存道具。',
    relationshipGuard: '街灯小公会互保自立，绝不强求入会、不制造金狮敌对、不强推大公会合作或恋爱剧情。',
    choices: Object.freeze([
      Object.freeze({
        choiceId: 'store_tag_box',
        label: '暂存铜丝挂签盒过夜，顺手核对真实收据与订金',
        kind: 'accept',
        custodyObject: Object.freeze({
          objectId: 'maeve_rack_tag_box',
          objectName: '街灯后屋铜丝挂签盒',
          ownerNpcId: 'maeve',
        }),
      }),
      Object.freeze({
        choiceId: 'audit_on_counter',
        label: '当面核完木牌签号，请她先寄放柜台干爽格再带回',
        kind: 'accept',
        narrativeOnly: true,
        custodyObject: Object.freeze({
          objectId: 'maeve_rack_tag_box',
          objectName: '街灯后屋铜丝挂签盒',
          ownerNpcId: 'maeve',
        }),
      }),
      Object.freeze({
        choiceId: 'defer_later',
        label: '暂缓，明天再来放挂签盒与核账',
        kind: 'defer',
      }),
      Object.freeze({
        choiceId: 'decline_politely',
        label: '铺里今晚也要淬火有水汽，建议放回面包炉暖墙边',
        kind: 'decline',
      }),
    ]),
    dialogue: Object.freeze({
      opening: Object.freeze([
        '梅芙：后屋墙角昨晚返潮，这只铜丝挂签盒能在你干爽柜台借放一晚吗？不催你接新单。',
        '你：放账本旁就好，明早收铺开门都能核清取走。',
      ]),
      revisitByChoice: Object.freeze({
        store_tag_box: Object.freeze([
          '梅芙：挂签干爽没起毛边，账上订金和收据也都对得上号。',
          '梅芙：街灯和金狮、白羽各走各的规矩，七号铺想接哪笔活由你自己定。',
        ]),
        audit_on_counter: Object.freeze([
          '梅芙：当面核完签号心里踏实多了，挂签盒我原样带回后屋木架。',
          '梅芙：不管你以后愿不愿正式挂街灯名册，这间铺子的手艺我们都认。',
        ]),
        deferred: Object.freeze([
          '梅芙：不打紧，明天有空再核挂签，后屋门一直给你留着。',
        ]),
        declined: Object.freeze([
          '梅芙：说得在理，我这就把盒子挪回面包炉隔壁暖墙边烘着。',
        ]),
      }),
    }),
    verifyOnAccept(world, journal) {
      return verifyCustodyCondition(world, journal, {
        phase: 'accept',
        objectId: 'maeve_rack_tag_box',
        ownerNpcId: 'maeve',
        eventId: 'evt-maeve-tag-ledger',
      });
    },
    verifyCondition(world, journal, _shopDay, opts = {}) {
      const phase = opts.eventState?.status === 'accepted' ? 'settle' : 'accept';
      return verifyCustodyCondition(world, journal, {
        phase,
        objectId: 'maeve_rack_tag_box',
        ownerNpcId: 'maeve',
        eventId: 'evt-maeve-tag-ledger',
      });
    },
  }),
]);

// Maintain backwards-compatible export name for Batch 1 callers while defaulting to the full 6 neighbor events!
export const CORE_DAY_BEATS = SIX_NEIGHBOR_EVENTS;

export function getEventsCatalog(customCatalog) {
  return Array.isArray(customCatalog) && customCatalog.length > 0 ? customCatalog : SIX_NEIGHBOR_EVENTS;
}

export function getEventById(eventId, customCatalog) {
  return getEventsCatalog(customCatalog).find((e) => e.eventId === eventId) || null;
}
