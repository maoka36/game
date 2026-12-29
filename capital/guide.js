import { hasFreightSlip } from '../docs/collab/gemini/world/src/returned-slip.js';
import { getOrderSpecById } from '../docs/collab/gemini/world/src/forge-data.js';
import { latestMatchingBlade, evaluateCraftOrder } from '../docs/collab/gemini/world/src/forge-rules.js';

// Resolve the order only on state changes, not on every camera frame.
export function workshopGoal(s) {
  const draft = s.forge.draftState;
  if (draft?.phase === 'anvil') return '回铁砧，接着锻打';
  if (draft?.phase === 'stamp') return '回铁砧，检查剑坯';
  const ps = s.social?.smallGuild?.patrolSupply;
  if (!s.social?.smallGuild?.smallOrderDone) {
    if (ps?.state === 'ready') return '客供巡防剑已成，去柜台交单';
    if (ps?.state === 'forging') return '梅芙客料在炉，去柜台续打';
  }
  const slip = s.forge.activeOrderSlip;
  if (!slip || s.forge.orderStates?.[slip.orderId] === 'settled') return '';
  const order = getOrderSpecById(slip.orderId);
  if (order.orderId !== slip.orderId) return '去柜台核对订单';
  if (latestMatchingBlade(order, s.items)) return '剑已合格，去右侧柜台';
  const last = s.items[s.forge.lastForgeSnapshot?.itemId];
  if (last?.owner === 'warehouse') {
    const reason = evaluateCraftOrder(order,last).reason;
    if (reason === 'needTwoHand') return '要双手重剑，回砧换剑型';
    if (reason === 'needOneHand') return '要单手剑，回砧换剑型';
    if (reason === 'tooHeavy') return '剑太重，回砧换轻料';
    if (reason === 'tooLight') return '剑太轻，回砧加重';
    if (reason === 'needSteel') return '钢不足，回砧调配比';
    if (reason === 'needPureGold') return '仪剑要用十份纯金';
  }
  return '往上，去铁砧照票配料';
}

// Directions are suggestions, never quest triggers. Prefer the player's map pin.
export function direction(s, goal = workshopGoal(s)) {
  const { area, x, y, streetSide } = s.location;
  const target = s.map.targetLandmark;
  const c = s.chapter1, guild = s.social.smallGuild;
  if (area === 'shop') {
    if (!s.smith.licensed) return '';
    if (s.bran?.state === 'inShop' && !s.bran.repaired) return '往上，布兰等着订剑';
    if (goal) return goal;
    if (guild.smallOrderAccepted && !guild.smallOrderDone) return '往右，到柜台拿巡防单';
    if (target && target.x !== 895) return '往下出门，沿街走';
    if (guild.smallOrderDone && !s.cityLife?.eileenMet) return '往下出门，去广场看看';
    if (!target && !guild.smallOrderDone && !c.grevenAsked && !c.maeveMet && !c.skippedForVeteran) {
      if (hasFreightSlip(s)) return '出门向右，去金狮公会';
      if (s.forge?.lastForgeSnapshot && s.lea?.state === 'atShopCounter' && !s.lea.deliveredItemId) return '莉雅在柜台等你接单';
      return '往下出门，去金狮公会';
    }
    if (c.slipDropped && !c.noraDrawnMap && !c.noraDeclined) return '出门向右，去找诺拉';
    return '往上打铁，往下出门';
  }
  if (area === 'royal-hall') return c.grevenAsked ? '右边看簿，往下出门' : '往左上找格雷文';
  if (area === 'lamp-backroom') return guild.smallOrderAccepted ? '门在下方' : '往左，梅芙在桌边';
  if (area === 'bakery-front') return '梅芙在临河后屋，出门往左';
  if (area === 'kettle-tavern') return '出门往左，穿过市场回广场';
  if (area !== 'capital') return '';
  if (x > 1990) {
    if (target) return '向左穿过市场，沿后巷回城';
    return x > 2610 ? '铜壶酒馆就在坡上' : '左边面包房，右边酒馆';
  }
  if (x > 1710 && !target) return '绿灯下是后屋，往右有集市';
  const home = !guild.smallOrderDone && target?.id === 'capital' && target?.x === 895;
  const route = home ? 'shop' : target?.id;
  if (route === 'shop') {
    if (x > 1550) return '沿巷子往左下走';
    if (streetSide === 'back') return '往左下穿过侧拱';
    return x < 232 ? '七号铺在上方' : '沿街往左回铺';
  }
  if (route === 'lanternAlley' || route === 'canalArcade') {
    if (x > 1550) return route === 'canalArcade' ? '往左下去河岸' : x < 1780 ? '往右找绿灯' : '面包房的后门';
    if (streetSide === 'back') return route === 'canalArcade' ? '沿河走一走' : '沿河往右，进小巷';
    return x < 1110 ? '往右到公会侧拱' : '穿过右上方的侧拱';
  }
  if (route && !['royalGuild','eileenPatrol','capital'].includes(route)) {
    return x < 360 ? '往右，沿坡巷向北' : x > 505 ? '往左，去铁匠街北口' : '往上出北门';
  }
  if (streetSide === 'back' || x > 1510) return '往左下回到广场';
  if (route === 'eileenPatrol') return x < 690 ? '往右去广场' : x > 1020 ? '往左下去广场' : '艾琳在广场南侧巡逻';
  if (route === "capital" && target.x === 895 && guild.smallOrderDone) return x < 705 ? "去广场找巡哨艾琳" : "巡哨在广场南侧";
  if (route === "capital") return x < 730 ? '往右，去广场' : '广场南侧有驿站';
  if (c.slipDropped && !c.noraDrawnMap && !c.noraDeclined) return x < 1090 ? '诺拉在台阶右边' : '找沟边的诺拉';
  if (x < 362) return '右边通往金狮广场';
  if (x < 550) return '往上出城，右行去广场';
  if (x < 850 && !c.grevenAsked) return '沿街向右，找蓝底狮旗';
  if (x < 1120 && !c.grevenAsked) return '上台阶，推开金狮大门';
  return x < 1170 ? '沿街左行可回铺' : '公会右侧有道拱门';
}
