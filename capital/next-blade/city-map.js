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
  const river = streetSide === 'back' || x > 1530;
  if (!river) {
    if (x > 1140 && x < 1400 && y < 470) return [172, Math.max(114, 180 - (470 - y) * .39)];
    if (Math.abs(x-430) < 55 && y < 415) return [58, Math.max(130, 180 - (415-y)*.44)];
    if (x > 1120 && y > 500) return [172, Math.min(215, 180 + (y-500)*.4)];
    return [x > 955 ? Math.min(172,111+(x-955)*61/255) : Math.max(30,30+(x-160)*81/795),180];
  }
  let j=3;
  while (j<5 && x>streets[j+1][4]) j++;
  const a=streets[j], b=streets[j+1], k=Math.max(0,Math.min(1,(x-a[4])/(b[4]-a[4])));
  return [a[2]+(b[2]-a[2])*k,a[3]+(b[3]-a[3])*k];
}

// Project the two ends onto the same street tree. In particular the dashed
// line must cross the river at the arch, never diagonally through a building.
export function cityRoute(location, landmark) {
  const here=point(location);
  const end=landmark==='north' ? [58,130] : streets.find(p=>p[0]===landmark)?.slice(2,4);
  if (!end) return {here,path:[]};
  const [x,y]=here, [tx,ty]=end;
  const path=[here];
  if ((x===172 && ty<114 && y>=114) || (tx===172 && y<114 && ty>=114)) {
    path.push([172,114]);
  } else if (x!==tx && !(y<=114 && ty<=114)) {
    if (y<114) path.push([172,114]);
    if (y!==180) path.push([Math.min(172,x),180]);
    if (ty!==180) path.push([Math.min(172,tx),180]);
    if (ty<114) path.push([172,114]);
  }
  path.push(end);
  return {here,path:path.filter(([a,b],i)=>i===0 || a!==path[i-1][0] || b!==path[i-1][1])};
}

export function cityMap(location, story, close, target = null) {
  const gate=target?.landmark==='north';
  const goal=streets.findIndex(p=>p[0]===target?.landmark);
  const {here,path}=cityRoute(location,target?.landmark);
  const message=target?.route || target?.hint || '沿河再往东，面包房和铜壶酒馆还开着。';
  const el = document.createElement('section');
  el.className = 'nb-note nb-city-map';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', '王都街巷图');
  el.innerHTML = `<div class="nb-paper"><h2 class="px-big">王都街巷图</h2>
    <svg viewBox="0 0 316 233" aria-label="铁匠街在左，河岸在右，拱门相通">
      <path d="M-5 89 Q70 162 172 142 T324 70" stroke="#82b3ac" stroke-width="22" fill="none"/>
      <path d="M-5 89 Q70 162 172 142 T324 70" stroke="#c9e0c6" stroke-width="2" stroke-dasharray="11 8" fill="none"/>
      ${gate || story.phase==='done' ? '<path stroke="#bc8948" stroke-width="7" d="M58 180V135"/><rect x="52" y="126" height="9" width="12" fill="#63341f"/><text x="26" y="116" font-family="PX" font-size="14" fill="#5c3329">北门</text>' : ''}
      ${gate ? '<circle cx="58" cy="130" r="11" fill="none" stroke="#ab3320" stroke-width="3"/>' : ''}
      <path d="M5 180 H172 V114 L285 31 M172 180 V215" stroke="#bd834b" stroke-width="14" stroke-linejoin="round" fill="none"/>
      <path d="M5 180 H172 V114 L285 31 M172 180 V215" stroke="#ffeec0" stroke-width="8" fill="none"/>
      ${path.length ? `<polyline data-route points="${path.map(p=>p.map(Math.round).join(',')).join(' ')}" fill="none" stroke="#b4452d" stroke-width="3" stroke-dasharray="5 3" stroke-linejoin="round"/>` : ''}
      <g fill="#48261d"  font-family="PX,sans-serif" font-size="13">
        <text x="22" y="36" font-size="19">铁匠街</text><text x="22" y="58" fill="#7b4128">${path.length ? '跟红线走' : '往东到河边 →'}</text>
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
    </svg><p></p>
    <button type="button" class="btn btn-wood">收起地图</button></div>`;
  const caption=el.querySelector('p');
  if (target?.step) {
    const tip=document.createElement('strong');
    tip.textContent=target.step;
    caption.append(tip);
  }
  caption.append(message);
  const dismiss = () => { el.remove(); window.removeEventListener('keydown', escape, true); close(); };
  const escape = e => { if (e.key === 'Escape') { e.stopPropagation(); dismiss(); } };
  window.addEventListener('keydown', escape, true);
  el.querySelector('button').onclick = dismiss;
  el.addEventListener('pointerdown', e => e.stopPropagation());
  document.getElementById('world-app').append(el);
  el.querySelector('button').focus({ preventScroll: true });
}
