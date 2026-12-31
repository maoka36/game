// A walking map. The city folds at the arch and continues on the far bank.
const streets = [
  ['shop', '七号铺', 30, 180, 160],
  ['royal-hall', '金狮公会', 111, 180, 955],
  ['fountain', '喷泉', 172, 215, 1160],
  ['arch', '拱门', 172, 114, 1226],
  ['lamp-backroom', '街灯后屋', 218, 87, 1828],
  ['bakery-front', '面包房', 255, 59, 2257],
  ['kettle-tavern', '铜壶酒馆', 285, 31, 2721],
];
function point({ area, x, y, streetSide }) {
  const room = streets.find(p => p[0] === area);
  if (room) return room.slice(2, 4);
  const i = streetSide === 'back' || x > 1530 ? 3 : 0;
  if (i === 0 && x > 1130 && y < 490) return [172, Math.max(114, 180 - (490 - y) * 0.39)];
  let j = i;
  while (j < (i ? 5 : 1) && x > streets[j + 1][4]) j++;
  const a = streets[j], b = streets[j + 1], k = Math.max(0, Math.min(1, (x - a[4]) / (b[4] - a[4])));
  return [a[2] + (b[2] - a[2]) * k, i ? a[3] + (b[3] - a[3]) * k : 180];
}

export function cityMap(location, story, close, target = null) {
  const here = point(location), p = story.phase;
  const back = ['carry', 'forge', 'signed'].includes(p);
  const gate = target?.landmark === 'north';
  const goal = target ? streets.findIndex(p => p[0] === target.landmark) : back ? 0 : p === 'walk' ? 1 : p === 'nora' ? 4 : p === 'done' ? -1 : 2;
  const route = [
    '沿河向左，穿过拱门往下走。回到大街再向左，七号铺门口挂着锤子。',
    '出铺往右走，蓝底金狮旗下就是公会大门。',
    '走下台阶，往右去喷泉边。', '',
    '跟诺拉往右，穿过拱门，沿河找挂绿灯的侧门。',
  ][goal] || '沿河再往东，面包房和铜壶酒馆还开着。';
  let message = target?.hint || route;
  if (gate) message = '七号铺右边，朝上穿北门。' + message;
  const { area, x, y, streetSide } = location;
  if (back && area === 'shop') {
    message = p === 'signed' ? '艾琳就在铺外，顺着地毯往下走。' :
      p === 'carry' ? '你回到铺里了，背着料去铁砧旁找芬恩。' : '去铁砧旁，点下方金色按钮，接着做巡防剑。';
  } else if (back && area === 'capital' && streetSide !== 'back' && x > 1150 && x < 1530 && y < 410) {
    message = '顺着墙往下走，看到广场再向左。沿着大街就能回到七号铺。';
  } else if (back && area === 'capital' && streetSide !== 'back' && x < 1530) {
    message = x > 235 ? '沿街往左走，挂着锤子的那扇门就是七号铺。' :
      p === 'signed' ? '艾琳在七号铺门口，往路中间走几步。' : '你到七号铺了，走到门前推门进去。';
  } else if (p === 'walk' && area === 'royal-hall') {
    message = '沿着地毯往里走，到柜台前排队。';
  } else if (p === 'nora' && area === 'capital' && streetSide === 'back') {
    message = x > 1780 ? '绿灯就在侧门上，走近门口跟诺拉进去。' : '往右沿河走，诺拉会在绿灯下等你。';
  } else if (p === 'rejected') {
    message = '沿着地毯往下走，先出大厅。';
  }
  const el = document.createElement('section');
  el.className = 'nb-note nb-city-map';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', '王都街巷图');
  el.innerHTML = `<div class="nb-paper"><h2 class="px-big">王都街巷图</h2>
    <svg viewBox="0 0 316 233" aria-label="铁匠街在左，河岸在右，拱门相通">
      <path d="M-5 89 Q70 162 172 142 T324 70" stroke="#82b3ac" stroke-width="22" fill="none"/>
      <path d="M-5 89 Q70 162 172 142 T324 70" stroke="#c9e0c6" stroke-width="2" stroke-dasharray="11 8" fill="none"/>
      ${target ? '<path stroke="#bc8948" stroke-width="7" d="M58 180V135"/><rect x="52" y="126" height="9" width="12" fill="#63341f"/><text x="26" y="116" font-family="PX" font-size="14" fill="#5c3329">北门</text>' : ''}
      ${gate ? '<circle cx="58" cy="130" r="11" fill="none" stroke="#ab3320" stroke-width="3"/>' : ''}
      <path d="M5 180 H172 V114 L285 31 M172 180 V215" stroke="#bd834b" stroke-width="14" stroke-linejoin="round" fill="none"/>
      <path d="M5 180 H172 V114 L285 31 M172 180 V215" stroke="#ffeec0" stroke-width="8" fill="none"/>
      <g fill="#48261d" font-family="PX,sans-serif" font-size="13">
        <text x="22" y="36" font-size="19">铁匠街</text><text x="22" y="58" fill="#7b4128">往东到河边 →</text>
        ${streets.map(([id, label, x, y], i) => {
          const [dx, dy] = [[-15, 28], [-25, 28], [16, 5], [-42, 2], [-62, -9], [-47, -10], [-62, -8]][i];
          const ink = goal === i ? '#ab3320' : '#553326';
          return `<rect x="${x-5}" y="${y-5}" width="10" height="10" fill="${ink}"/>
            <text x="${x+dx}" y="${y+dy}" fill="${ink}">${i === 4 && !story.met ? '绿灯侧门' : label}</text>`;
        }).join('')}
        <text x="225" y="181" fill="#0d6456">● 你在这里</text>
        ${goal >= 0 || gate ? '<text x="225" y="204" fill="#ab3320">◎ 目的地</text>' : ''}
      </g>
      ${goal >= 0 ? `<circle cx="${streets[goal][2]}" cy="${streets[goal][3]}" r="11" stroke="#ab3320" stroke-width="3" fill="none"/>` : ''}
      <circle cx="${here[0]}" cy="${here[1]}" r="6" fill="#0d6456" stroke="#fff5ca" stroke-width="2"/>
    </svg><p class="px-big">${message}</p>
    <button type="button" class="btn btn-wood">收起地图</button></div>`;
  const dismiss = () => { el.remove(); window.removeEventListener('keydown', escape, true); close(); };
  const escape = e => { if (e.key === 'Escape') { e.stopPropagation(); dismiss(); } };
  window.addEventListener('keydown', escape, true);
  el.querySelector('button').onclick = dismiss;
  el.addEventListener('pointerdown', e => e.stopPropagation());
  document.getElementById('world-app').append(el);
  el.querySelector('button').focus({ preventScroll: true });
}
