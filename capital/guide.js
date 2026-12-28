// Directions are suggestions, never quest triggers. Prefer the player's map pin.
export function direction(s) {
  const { area, x, y, streetSide } = s.location;
  const target = s.map.targetLandmark;
  const c = s.chapter1, guild = s.social.smallGuild;
  if (area === 'shop') {
    if (!s.smith.licensed) return '';
    const slip = s.forge.activeOrderSlip;
    if (s.forge.draftState?.phase === 'anvil') return '铁砧边还有一炉剑';
    if (slip && s.forge.orderStates?.[slip.orderId] !== 'settled') {
      const made = Object.values(s.items).some(i => i.owner === 'warehouse' && i.itemId?.startsWith('sw-forged-'));
      return made ? '右手柜台可验货' : '往上，去铁砧照票配料';
    }
    if (guild.smallOrderAccepted && !guild.smallOrderDone) return '往右，到柜台拿巡防单';
    if (target && target.x !== 895) return '往下出门，沿街走';
    if (guild.smallOrderDone && !s.cityLife?.eileenMet) return '往下出门，去广场看看';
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
  if (route === 'eileenPatrol') return x < 690 ? '往右去广场' : x > 915 ? '往左下去广场' : '艾琳在广场南侧巡逻';
  if (route === "capital" && target.x === 895 && guild.smallOrderDone) return x < 705 ? "去广场找巡哨艾琳" : "巡哨在广场南侧";
  if (route === "capital") return x < 730 ? '往右，去广场' : '广场南侧有驿站';
  if (c.slipDropped && !c.noraDrawnMap && !c.noraDeclined) return x < 1090 ? '诺拉在台阶右边' : '找沟边的诺拉';
  if (x < 362) return '右边通往金狮广场';
  if (x < 550) return '往上出城，右行去广场';
  if (x < 1120 && !c.grevenAsked) return '上台阶，推开金狮大门';
  return x < 1170 ? '沿街左行可回铺' : '公会右侧有道拱门';
}
