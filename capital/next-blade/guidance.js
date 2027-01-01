import { trailPoint } from './street-trail.js';
// One decision at a time. The slip, journal and city map all read the same
// snapshot. Moving between steps never advances a quest or writes a save.
export function bearing(dx, dy) {
  return ['→','↘','↓','↙','←','↖','↑','↗'][(Math.round(Math.atan2(dy, dx) * 4 / Math.PI) + 8) % 8];
}

export function atShop({ x, y }, near, station, action) {
  const bench = station === 'shop-anvil';
  if (near?.id === station) return action;
  return bearing((bench ? 204 : 292) - x, (bench ? 352 : 424) - y) + (bench ? ' 走到铁砧前' : ' 去右侧柜台');
}

function leaveRoom({area, x, y}, near) {
  if (area === 'shop') return near?.id === 'shop-door' ? '点金色按钮出铺' : bearing(212-x,546-y)+' 走到铺门口';
  if (near?.action === 'hall-exit' || near?.id === 'exit') return '点金色按钮出门';
  if (area === 'royal-hall') return bearing(380-x,564-y)+' 沿地毯出大厅';
  if (area === 'lamp-backroom') return bearing(192-x,297-y)+' 从身后小门出去';
  return '先出门，回到街上';
}

function streetStep(l, to, near) {
  const { area, x, y, streetSide } = l;
  const id = near?.id;
  if (area === 'royal-hall' && to === area)
    return id === 'greven' ? '点金色按钮找格雷文' : bearing(262-x,467-y)+' 沿地毯到柜台前';
  if (area !== 'capital') return leaveRoom(l, near);
  const river = streetSide === 'back' || x > 1530;
  const arch = x > 1140 && x < 1400 && y < 470;
  if (x>2290 && x<2430 && y<194) return '↓ 绕出面包房旁的小巷';
  if (to === 'lamp-backroom') {
    if (river) {
      if (id === 'lamp-door') return near.action === 'nb-wait' ? '在绿灯旁等诺拉开门' : '点金色按钮进侧门';
      if (x < 1775) return '→ 沿河找绿灯';
      if (x > 1885) return '← 折回绿灯侧门';
      return bearing(1828-x,190-y)+' 靠近绿灯侧门';
    }
    if (x < 1150 && y < 438) return '↓ 先下到广场';
    if (x < 1150 || x > 1310) return (x < 1150 ? '→' : '←')+' 到喷泉上方的拱门';
    return '↑ 穿拱门去河边';
  }
  if (river) return x > 1260 ? '← 沿河走回拱门' : '↓ 穿拱门回广场';
  if (arch) return '↓ 走到广场再左转';
  if (to === 'fountain') return y < 465 ? '↓ 走下公会台阶' : '↘ 往右走到水边';
  const [door, at, name, enter] = {
    shop: ['shop-door',160,'锤子招牌','回铺'],
    'royal-hall': ['guild-door',955,'蓝底金狮旗','进公会'],
    north: ['gate',430,'北门','出北门'],
    eileen: [null,250,'七号铺',''],
  }[to];
  if (door && id === door) return '点金色按钮'+enter;
  if (Math.abs(at-x) <= 42) {
    if (to === 'eileen') return bearing(at-x,408-y)+' 靠近艾琳';
    return to === 'north' ? '↑ 走到北门下' : to === 'shop' ? '↑ 走到七号铺门前' : '↑ 上台阶到公会门口';
  }
  if (y < 500 && Math.abs(x-955)<125) return '↓ 先走下台阶';
  if (at>900 && x>370 && x<680 && y<583) return '↘ 绕过街角的房子';
  if (at<500 && x>540 && x<946 && y<584) return '↙ 从房子下方绕回去';
  if (to==='royal-hall' && x>=704 && x<913) return '↗ 往台阶中间走';
  if (y < 388) return '↓ 先走到大街上';
  return (x < at ? '→' : '←')+' 沿街找'+name;
}

export function streetGuide(l, to, near) {
  const text=streetStep(l,to,near);
  if (l.area!=='capital' || !text.includes(' ')) return {step:text};
  const point=trailPoint(l,to);
  if (!point) return {step:text};
  const arrow=bearing(point[0]-l.x,point[1]-l.y);
  return {point,step:arrow+text.slice(text.indexOf(' '))};
}

const back = '出后屋沿河往左，穿拱门往下。回大街向左找锤子招牌。';
const stages = {
  walk: ['royal-hall','布兰的驮队每月都向金狮订剑。想让新铺有活干，先找会长格雷文申请入会。','出铺右转，从房子下方绕过去。蓝底金狮旗下进门，沿地毯排队。'],
  rejected: ['fountain','格雷文还不肯把整批剑交给一家新铺。先出去透口气。','沿地毯出大厅，下台阶后往右走，喷泉在广场边上。'],
  steps: ['fountain','一把剑还没能说服格雷文。去水边坐坐，想想还有谁肯试试你的手艺。','下台阶往右，走到喷泉边。'],
  nora: ['lamp-backroom','诺拉说街灯公会正缺个铁匠。跟她去见会长梅芙，问问能不能先试一单。','从喷泉上方穿过拱门，沿河往右。诺拉会在绿灯下等你。'],
  carry: ['shop','街灯给了你一单试活。把领来的料带回铺里，和芬恩一起看订单。',back],
  forge: ['shop','艾琳要空出一只手举盾。做单手巡防剑，重 9–15，至少用一份精钢。','在铁砧前点金色按钮。中途收工也能回这里接着打。'],
  signed: ['shop','哈克签了收据。剑到了举盾的人手里，用着合不合适？','从铺门出去，向右走到艾琳身边。'],
};

export function firstGuide(s, story, near) {
  const phase = story.phase, stage = stages[phase];
  if (!stage) return null;
  const l = s.location, [landmark, reason, route] = stage;
  if (l.area === 'shop' && (phase === 'carry' || phase === 'forge')) {
    const submit = story.goal === '请哈克验剑';
    const step = phase === 'carry' ? '↑ 到铁砧旁找芬恩' : atShop(l,near,'shop-anvil',submit ? '点金色按钮请哈克验剑' : '点金色按钮开炉');
    return {landmark, step, reason: submit ? '剑已经打好了。让哈克核对订单，验过再签收。' : reason,
      route: submit ? '回到铁砧前，点「请哈克验剑」。' : phase === 'carry' ? '沿铺子中央向上走，芬恩在炉边等你。' : route};
  }
  const path = phase==='walk' && l.area==='royal-hall' ? '沿地毯走到柜台前，站到队尾。'
    : phase==='nora' && (l.streetSide==='back'||l.x>1530) ? '沿河找挂着绿灯的那扇小门，等诺拉敲开门再进去。'
    : (phase==='carry' || phase==='forge') && l.area==='capital' && l.streetSide!=='back' && l.x<1140
      ? '沿街往左，从房子下方绕回七号铺。进门到铁砧旁。' : route;
  return {landmark, reason, route:path, ...streetGuide(l, phase === 'signed' ? 'eileen' : landmark, near)};
}
