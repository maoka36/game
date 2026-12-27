// Shared lore, exact 24+24 candidate names (IDEA.md #idea17), guild rank data & demo ledger numbers.
// All amounts/materials/progress are explicitly labeled as prototype demo data (试玩数据).

export const CANDIDATE_NAMES = {
  // 男主角 24 名（4页 × 6）
  0: [
    '莱恩', '伊诺', '凯尔', '里昂', '亚瑟', '赛恩',
    '艾文', '洛克', '希尔', '奥伦', '米洛', '阿尔文',
    '诺恩', '维克', '尤里', '安德烈', '兰斯', '赫尔曼',
    '路易', '阿修', '雷欧', '索恩', '格伦', '西蒙',
  ],
  // 女主角 24 名（4页 × 6）
  1: [
    '艾拉', '希娅', '莉丝', '薇尔', '芙蕾', '安娜',
    '莫娜', '洛蒂', '苏菲', '妮娜', '米娅', '艾薇',
    '露娜', '茉莉', '塞拉', '黛安', '莉莉', '安雅',
    '维拉', '罗莎', '丝黛拉', '伊芙', '海伦', '菲奥娜',
  ],
};

export const GUILD_RANKS = {
  D: {
    code: 'D',
    title: 'D 级 · 见习',
    inkStyle: '铅笔记名',
    grevenAction: '留在柜台内侧，用铅笔把店名轻轻记在边角，不给预付款。',
    grevenQuote: (shopName) => `“${shopName}？名字先写铅笔。退单了，擦得掉。”`,
    nextQuest: {
      name: '《最后一袋面粉》',
      who: '磨坊主 · 米拉',
      where: '出北门 → 翠风麦田 → 风车溪村',
      alt: '单指沿路回收麦袋送达溪村，带回米拉签收与首批 6 份精钢',
      targetScene: 'opening-story',
      targetTab: 'village',
    },
  },
  C: {
    code: 'C',
    title: 'C 级 · 授印',
    inkStyle: '墨水描黑',
    grevenAction: '蘸满黑墨，当着你的面把铅笔店名一笔一画描黑盖印。',
    grevenQuote: (shopName) => `“米拉的签字？好，换墨水。${shopName}，从今天起能接白羽委托了。”`,
    nextQuest: {
      name: '《西桥第一车麦》',
      who: '白羽游侠 · 莉雅 或 护卫 · 布兰',
      where: '铁匠铺柜台 / 西桥古道',
      alt: '路线一：交付轻剑由莉雅护车；路线二：暂不交剑留重剑给布兰护车，两条路线均拿西桥通车凭据',
      targetScene: 'feather-order',
      targetTab: null,
    },
  },
  B: {
    code: 'B',
    title: 'B 级 · 护路',
    inkStyle: '朱戳订金',
    grevenAction: '走出柜台边搬了张木凳请掌柜坐下，主动提出后续大单预付三成订金。',
    grevenQuote: (shopName) => `“西桥那一车，我欠${shopName}一句谢谢。往后的行会大单，先付订金。”`,
    nextQuest: {
      name: '《井下还亮着一盏灯》（下一章线索）',
      who: '机修长 · 贝克',
      where: '东木桥 → 青石矿脉 · 萤火矿工营',
      alt: '已在北境羊皮地图标出东矿营线索，可先回店看账本与莉雅回访',
      targetScene: 'bag-map-ledger',
      targetTab: 'map',
    },
  },
};

export const MAP_NODES = [
  { id: 'capital', name: '晨曦王都', sub: '铁匠街七号 · 公会大厅', x: 50, y: 85, kind: 'town' },
  { id: 'northGate', name: '王都北门', sub: '石板路起点 · 城卫岗', x: 48, y: 70, kind: 'gate' },
  { id: 'windmill', name: '风车溪村', sub: '米拉磨坊 · 首批精钢', x: 78, y: 70, kind: 'village' },
  { id: 'westBridge', name: '西桥古道', sub: '粮车商路 · 马车返城', x: 25, y: 54, kind: 'bridge' },
  { id: 'eastBridge', name: '东木桥', sub: '矿车木栈道', x: 75, y: 52, kind: 'bridge' },
  { id: 'riverInn', name: '河湾商驿', sub: '罗兰驿长 · 卸货账簿', x: 24, y: 36, kind: 'inn' },
  { id: 'mineCamp', name: '青石矿营', sub: '下条线索 · 停转绞盘', x: 76, y: 36, kind: 'mine' },
];
