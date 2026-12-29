// The paper follows real encounters. Reading it never visits a place or accepts an order.
export function hasFreightSlip(s) {
  return s.bran?.commission?.state === 'delivered' && s.bran.commission.epilogue;
}

export function freightFront() {
  return '<div class="slip-face"><b>运钢单　·　铁匠街七号</b><br>精钢　　担保人　＿＿＿＿<i>退</i></div>';
}

// Nora's sketch follows the walkable path from the stairs, through the side arch, along the canal.
export function lanternSketch(settings, drawing = false) {
  const animate = drawing && !settings.skipAnim && !settings.reduceFlash;
  return `<div class="slip-map${animate ? ' tracing' : ''}">
    <svg viewBox="0 0 264 52" aria-hidden="true" shape-rendering="crispEdges">
      <g fill="none" stroke="#997953" stroke-width="1.5">
        <path d="M6 45h28v-5H12v-5h19v-5H17v-6h12M20 23V5h15v12H20" fill="#b4c4bb"/>
        <path d="M85 38V18h4v-5h6V9h18v4h6v5h4v20h-10V22h-4v-4H99v4h-4v16Z" fill="#d5af77"/>
        <path d="M129 31h18v-3h33v3h16m-72 4h19m28 0h21m-39 3h15" stroke="#518887"/>
        <path d="M207 41V10h39v32m-44-32 9-7h30l10 7zM215 42V21h12v20m4-22h11" fill="#c89659"/>
      </g>
      <path class="ink-route" d="M36 40h16V26h17v14h36V26h39v-6h41v14h12" fill="none" stroke="#97452c" stroke-width="2.5" pathLength="100"/>
      <path d="M40 15h17m-6-5 6 5-6 5m101-8h15l-5-4m0 8 5-4" fill="none" stroke="#97452c" stroke-width="2"/>
      <g stroke="#254d43" stroke-width="2"><path fill="#208878" d="M192 12h13v14h-13zM190 12h17l-7-6h-3z"/><path d="M198 7V3h11" fill="none"/></g>
      <path fill="#ffe771" d="M196 16h5v7h-5z"/>
    </svg>
    <div><span>金狮台阶</span><span>右侧拱门</span><span>沿河向东</span><span>绿灯后屋</span></div>
  </div>`;
}

export function slipJournal(s, summary) {
  const c = s.chapter1;
  const freight = hasFreightSlip(s);
  if (!freight && !c.noraDrawnMap && c.maeveDecision !== 'guided_small_guild') return '';
  const promised = c.maeveDecision === 'guided_small_guild';
  const signed = summary.patrolSword?.verified;
  // The little guarantee covers one patrol sword. The large freight order remains unsigned.
  const note = signed ? (summary.eileenSeenMatches
    ? '今天在广场上，看见那枚炉印跟着艾琳走远了。'
    : '哈克签收了。听说剑给了广场上的巡哨。')
    : promised ? '梅芙把巡防单送去了七号铺柜台。'
    : c.maeveMet ? '想再看看那根旧轴销，去面包房后屋找梅芙。'
    : c.noraDrawnMap ? '沿河找绿灯。梅芙在面包房后屋。'
    : c.grevenAsked ? (c.noraDeclined ? '格雷文只肯把七号铺写在页边。' : '下回路过台阶，去问问右边的诺拉。')
    : '担保人一栏空着。去蓝底狮旗下的金狮公会问问。';
  return `<div class="slip-journal" id="nb-returned-slip">
    ${freight ? freightFront() : ''}
    ${c.noraDrawnMap ? lanternSketch(s.settings) : ''}
    ${promised ? '<div class="slip-pledge">另保　巡防剑一把　　梅芙</div>' : ''}
    <div>${note}</div>
  </div>`;
}

// Either conversation with Nora can keep the map. A later visit must not replace the route home.
export function keepLanternSketch(st) {
  st.chapter1.noraDrawnMap = true;
  st.chapter1.noraDeclined = false;
  if (!st.map.heard.includes('lanternAlley')) st.map.heard.push('lanternAlley');
  if (!st.chapter1.maeveMet && !st.social.smallGuild.smallOrderDone) {
    st.map.targetLandmark = { id: 'lanternAlley', name: '街灯小巷·面包房后屋', x: 1560, y: 3475 };
  }
  if (!st.notebook.memories.some(m => m.id === 'mem-ch1-nora-lamp')) {
    st.notebook.memories.push({
      id: 'mem-ch1-nora-lamp', who: '诺拉',
      text: '她在退单背面画了盏绿灯。穿过金狮右边的拱门，沿河往东走。',
    });
  }
}

export function grevenReply(choice, delivered) {
  if (choice === 'firm_self') return delivered
    ? '“你说过，自己打的自己担。早上我问艾琳要不要换剑。她把手往剑柄上一搭，摇了摇头。”'
    : '“你肯担自己的刀。这趟车上，还有九家铺子。”';
  return delivered
    ? '“上回你说要带回执来。收着吧。艾琳每天佩着那把剑从我窗下过两趟。”'
    : '“我答应过给你留个地方。瞧，页边上。”';
}
