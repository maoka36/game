// Walkable interior & dungeon layouts (Shop W03, Guild W09, Mine Cave W28) with solid collision boxes & doors.
// Zero bounce-back: entering puts player slightly INSIDE the doorway facing inward; exiting puts player at exterior doorstep.

export const INTERIORS = {
  shop: {
    id: 'shop',
    name: '铁匠街七号 · 自家铁匠铺',
    width: 440,
    height: 320,
    floorColor: '#6d4b31',
    wallColor: '#3a2317',
    entrySpawn: { x: 220, y: 262 }, // Inside near south door, safe margin away from exit trigger (y >= 292)
    exitPoint: { x: 220, y: 300, radius: 34, targetArea: 'overworld', targetX: 895, targetY: 3430 },
    obstacles: [
      { id: 'hearth', x: 34, y: 40, w: 96, h: 66, label: '暖炉' },
      { id: 'anvil', x: 162, y: 82, w: 72, h: 42, label: '铁砧工作台' },
      { id: 'counter', x: 274, y: 98, w: 126, h: 46, label: '销售柜台' },
      { id: 'finnBench', x: 34, y: 176, w: 66, h: 52, label: '学徒代班台' },
    ],
    interactables: [
      { id: 'shop-door', x: 220, y: 294, radius: 42, label: '推门出铺（回王都广场）', action: 'exit-shop' },
      { id: 'shop-anvil', x: 198, y: 128, radius: 52, label: '铁砧开炉锻打', action: 'open-forge' },
      { id: 'shop-hearth', x: 82, y: 112, radius: 50, label: '查看炉火与账本', action: 'open-ledger' },
      { id: 'shop-counter', x: 314, y: 158, radius: 58, label: '柜台接单 / 交剑（莉雅）', action: 'open-counter' },
      { id: 'shop-bran', x: 365, y: 196, radius: 54, label: '与布兰交谈（断剑首单）', action: 'talk-bran', dynamic: 'branInShop' },
      { id: 'shop-apprentice', x: 74, y: 232, radius: 52, label: '学徒芬恩 · 代班委派', action: 'open-apprentice' },
    ],
  },

  guild: {
    id: 'guild',
    name: '晨曦王都 · 冒险者公会大厅',
    width: 440,
    height: 320,
    floorColor: '#7a634b',
    wallColor: '#352522',
    entrySpawn: { x: 220, y: 262 },
    exitPoint: { x: 220, y: 300, radius: 34, targetArea: 'overworld', targetX: 1310, targetY: 3430 },
    obstacles: [
      { id: 'guildDesk', x: 96, y: 78, w: 248, h: 48, label: '公会登记台' },
      { id: 'questBoard', x: 36, y: 170, w: 54, h: 64, label: '委托公告板' },
    ],
    interactables: [
      { id: 'guild-door', x: 220, y: 294, radius: 42, label: '离开公会（回王都广场）', action: 'exit-guild' },
      { id: 'guild-nora', x: 165, y: 138, radius: 56, label: '与诺拉交谈（执照/指引）', action: 'talk-nora' },
      { id: 'guild-greven', x: 280, y: 138, radius: 56, label: '见会长格雷文（D→B 晋升）', action: 'talk-greven' },
    ],
  },

  mine: {
    id: 'mine',
    name: '青石矿洞 · 井下支巷',
    width: 560,
    height: 400,
    floorColor: '#3e4a54',
    wallColor: '#1f262e',
    entrySpawn: { x: 280, y: 340 },
    exitPoint: { x: 280, y: 378, radius: 34, targetArea: 'overworld', targetX: 1690, targetY: 1960 },
    // Central rock pillar splits the cave into a clear LEFT safe crystal branch and RIGHT risky collapse branch (W28)!
    obstacles: [
      { id: 'pillar-center', x: 226, y: 118, w: 108, h: 148, label: '矿柱岩壁' },
      { id: 'rock-left', x: 34, y: 230, w: 60, h: 48, label: '落石' },
      { id: 'rock-right', x: 466, y: 220, w: 60, h: 48, label: '支护木架' },
    ],
    interactables: [
      { id: 'mine-exit', x: 280, y: 370, radius: 44, label: '攀回井口（返回萤火矿营）', action: 'exit-mine' },
      { id: 'mine-vein-left', x: 112, y: 102, radius: 56, label: '开采左巷精钢矿脉（稳妥）', action: 'mine-vein-left' },
      { id: 'mine-vein-right', x: 448, y: 104, radius: 58, label: '开采右巷深层富矿（高风险）', action: 'mine-vein-right' },
    ],
  },
};

export function clampInteriorPos(areaId, oldX, oldY, nx, ny) {
  const room = INTERIORS[areaId];
  if (!room) return [nx, ny];
  const pad = 26;
  let x = Math.max(pad, Math.min(room.width - pad, nx));
  let y = Math.max(54, Math.min(room.height - 20, ny));

  // Axis-separated AABB collision against interior obstacles (smooth sliding along walls!)
  const r = 16;
  for (const ob of room.obstacles) {
    const left = ob.x - r;
    const right = ob.x + ob.w + r;
    const top = ob.y - r;
    const bottom = ob.y + ob.h + r;
    if (x > left && x < right && y > top && y < bottom) {
      const fromLeft = oldX <= left;
      const fromRight = oldX >= right;
      const fromTop = oldY <= top;
      const fromBottom = oldY >= bottom;
      if (fromLeft || fromRight) {
        x = fromLeft ? left : right;
      } else if (fromTop || fromBottom) {
        y = fromTop ? top : bottom;
      } else {
        // Push out along shallowest axis
        const dL = Math.abs(x - left);
        const dR = Math.abs(x - right);
        const dT = Math.abs(y - top);
        const dB = Math.abs(y - bottom);
        const m = Math.min(dL, dR, dT, dB);
        if (m === dL) x = left;
        else if (m === dR) x = right;
        else if (m === dT) y = top;
        else y = bottom;
      }
    }
  }
  return [x, y];
}
