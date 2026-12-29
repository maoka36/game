// Presentation adapter. Keep the actual buttons and their game handlers. No writes to the game state.
import { MATERIALS_TABLE, getOrderSpecById, gripText } from '../../docs/collab/gemini/world/src/forge-data.js';
import { dressForge, forgetSkin } from './forge-skin.js';
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
function button(label, fn, cls='btn btn-wood') {
  const node = el('button', cls, label);
  node.type = 'button';
  node.addEventListener('click', fn);
  return node;
}

const labels = {mix:'配料', craft:'工艺', presets:'方案', info:'详情'};
const fresh = () => ({ page:'mix', scroll:0 });
export function installForgeBoard(layer, getState) {
  let ui = fresh();
  // Both game versions rebuild the direct child on every edit. Observe only that boundary.
  function mount() {
    const host = layer.querySelector(':scope > [data-forge-mode="composer"]');
    if (!host) { ui=fresh(); forgetSkin(); return; }
    if (host.classList.contains('forge-board')) return;
    const one = q => host.querySelector(q);
    const many = q => [...host.querySelectorAll(q)];
    const raw = {
      close:one('#wf-close'), cancel:one('#wf-cancel'), start:one('#wf-start'),
      slip:one('#wf-kraft-slip'), slots:one('#wf-10slots'), locks:many('[data-slot-lock]'),
      adds:many('[data-mat-add]'), subs:many('[data-mat-sub]'),
      plans:one('.book-plans'), choices:many('[data-wb]'), saved:many('[data-load-preset]'),
      save:one('#wf-save-preset'), undo:one('#wf-undo-slot'), conflict:one('#wf-lock-conflict-box'),
      toggle:one('#wf-toggle-alloy'), lab:one('#wf-alloy-panel'),
      profiles:many('[data-prof]'), structure:many('#wf-keep-ridge,#wf-inward-guard'), handles:many('[data-wh]'),
      stats:many('[data-prev-weight],[data-prev-sharp],[data-prev-tough],[data-prev-cost]'),
      verdict:one('[data-hard-verdict]'), missing:one('[data-missing-source]')
    };
    const preview=raw.verdict?.parentElement;
    const all=[...host.querySelectorAll('button')];
    // Unknown controls must stay available on an upstream layout change.
    const known=Object.values(raw).flat().filter(Boolean).concat(preview);
    if (!preview || !raw.start || !raw.close || raw.stats.length!==4 || raw.locks.length!==10 ||
        !raw.undo || !raw.save || !raw.toggle || raw.adds.length!==raw.subs.length ||
        all.some(b=>!known.some(k=>k?.contains(b)))) return;

    const s=getState(), carried=s.forge.activeOrderSlip;
    const order=carried && s.forge.orderStates?.[carried.orderId]!=='settled' ? getOrderSpecById(carried.orderId) : null;
    const mats=raw.locks.map(n=>Object.values(MATERIALS_TABLE).find(m=>m.name===n.textContent.replace('🔒','').trim()));
    if(mats.some(m=>!m)) return;
    const locked = new Set(s.forge.lockedSlotIndices || []);
    const counts = new Map();
    for(const mat of mats) counts.set(mat.id,(counts.get(mat.id)||0)+1);
    const head=el('header','fb-head');
    const title=el('div','fb-title');
    title.append(el('b','',order ? order.signature+' · '+order.title.split(' · ')[0] : '自由锻造'));
    const weight=order?.minWeight ? order.minWeight+'–'+order.maxWeight : '≤ '+order?.maxWeight;
    const conditions = !order ? '十份成坯 · 预览不扣料'
      : order.requirePureMaterial==='gold' ? '十份纯金 · 重量 '+weight
      : '重量 '+weight+'　'+(order.acceptAlloySteelEquiv?'钢当量':'精钢')+' ≥ '+order.minSteel;
    title.append(el('div','',(order?.grip ? gripText(order)+'　' : '') + conditions));
    head.append(title,raw.close);
    const bar=el('div','fb-tabs'), area=el('div','fb-area'), foot=el('footer','fb-foot');
    const parts={};
    for (const key of [...Object.keys(labels),'lock','stock']) parts[key]=el('div','fb-part fb-'+key);
    function go(key, reset=true) {
      if(reset) { ui.scroll=0; }
      ui.page=key;
      for(const [k,part] of Object.entries(parts)) part.hidden=k!==key;
      for(const tab of bar.children) {
        const active=tab.dataset.page === (key==='lock'||key==='stock'?'mix':key);
        tab.setAttribute('aria-pressed',String(active));
      }
      area.scrollTop=ui.scroll;
    }
    for(const [key,text] of Object.entries(labels)) {
      const tab=button(text,()=>go(key),'fb-tab');
      tab.dataset.page=key;bar.append(tab);
    }
    const blade=el('div','fb-blade');
    blade.setAttribute('aria-label',mats.map(m=>m.name).join('、'));
    const guard=el('span','fb-guard');
    blade.append(guard);
    for(const [idx,m] of mats.entries()){
      const n=el('i',locked.has(idx)?'pinned':'');
      n.style.setProperty('--ore',m.color);blade.append(n);
      const pin=raw.locks[idx];
      pin.setAttribute('aria-pressed',String(locked.has(idx)));
      pin.setAttribute('aria-label','第'+(idx+1)+'格 '+m.name);
      pin.style.setProperty('--ore',m.color);
    }
    const toolbar=el('div','fb-tools');
    const pinLabel=locked.size?'锁格 '+locked.size:'锁格';
    raw.undo.textContent='撤回';
    toolbar.append(button('换料',()=>go('stock')),button(pinLabel,()=>go('lock')),raw.undo);
    if (!s.forge.forgeCount) {
      const cue = el('p','fb-help','十格已配好。点 ＋ 或 − 换一份料。');
      parts.mix.append(cue);
    }
    parts.mix.append(blade);
    const rows=el('div','fb-rows');
    const stock=el('div','fb-stock-list');
    // Capture before the game handler rebuilds the DOM. A mutation observer
    // may remount the board between two bubbling click listeners.
    function backToMix() { ui.page='mix'; ui.scroll=0; }
    const ordered=[...new Set([...counts.keys(),'iron','steel'])];
    for(const id of ordered) {
      const m=MATERIALS_TABLE[id], plus=raw.adds.find(a=>a.dataset.matAdd===id);
      if(!plus) continue;
      const row=el('div','fb-mat');
      const label=el('span','fb-metal',m.name);
      label.style.setProperty('--ore',m.color);
      const sub=raw.subs.find(n=>n.dataset.matSub===id);
      const have=s.materials[id]||0, used=counts.get(id)||0;
      const remaining=el('small',have<used?'short':'','库存 '+have);
      sub.textContent='−'; plus.textContent='+';
      sub.setAttribute('aria-label','减少一份'+m.name);
      plus.setAttribute('aria-label','增加一份'+m.name);
      for(const b of [sub,plus]) b.removeAttribute('style');
      row.append(label,remaining,sub,el('b','',used),plus);
      rows.append(row);
    }
    parts.mix.append(rows,toolbar);
    // Other materials are selected once here. Newly used ones move into the quantity list.
    for(const b of raw.adds) {
      const id=b.dataset.matAdd;
      if(rows.contains(b)) continue;
      const m=MATERIALS_TABLE[id];
      b.removeAttribute('style'); b.className='btn fb-ore';b.style.setProperty('--ore',m.color);
      const name=el('span','fb-metal',m.name);
      b.replaceChildren(name,el('small','', '库存 '+(s.materials[id]||0)+'　+'));
      b.addEventListener('click',backToMix,true);
      stock.append(b);
    }
    const back=()=>button('返回配料',()=>go('mix'),'btn btn-teal');
    parts.stock.append(back(),el('p','','添加一份，替换未锁的材料'),stock,raw.toggle);
    if(raw.lab) parts.stock.append(raw.lab);
    parts.lock.append(back(),el('p','','点格子锁定，再点解锁'),raw.slots);
    for (const [caption,list] of [['剑身',raw.profiles],['护手与剑脊',raw.structure],['握柄',raw.handles]]) {
      const group=el('div','fb-pair');group.append(...list);
      parts.craft.append(el('p','',caption),group);
    }
    if (raw.plans) {
      parts.presets.append(raw.plans);
      for (const b of raw.plans.querySelectorAll('[data-plan]')) {
        b.addEventListener('click',backToMix,true);
      }
    }
    const recipes=el('div','fb-pair');recipes.append(...raw.choices);
    parts.presets.append(el('p','','快速试配'),recipes,raw.save,...raw.saved);
    if(raw.slip) parts.info.append(raw.slip);
    parts.info.append(preview);
    if(raw.cancel) parts.info.append(raw.cancel);
    const summary=el('div','fb-stats');
    raw.stats.forEach((n,i)=>summary.append(el('span','',['重 ','锋利 ','韧性 ','料值 '][i]+n.textContent)));
    const result=raw.verdict.querySelector('span')?.textContent.trim();
    const hint=el('div','fb-verdict');
    hint.setAttribute('role','status');
    const bad=!!raw.missing || !!order && raw.verdict.dataset.hardVerdict!=='ok';
    hint.classList.toggle('fb-bad',bad);
    hint.textContent=raw.missing?'缺料 · 查看详情':order? result||'查看详情':'预览不扣料';
    if (bad && order && !raw.missing) {
      const reason = raw.verdict.dataset.hardVerdict;
      const fixes = {
        tooHeavy:'太重 · 需 ≤ '+order.maxWeight,
        tooLight:'太轻 · 需 ≥ '+order.minWeight,
        needSteel:(order.acceptAlloySteelEquiv?'钢当量':'精钢')+'不足 · 需 ≥ '+order.minSteel,
        needPureGold:'需十份纯金',
        needTwoHand:'换双手重剑 · 见工艺',
        needOneHand:'换单手剑 · 见工艺',
      };
      if (fixes[reason]) hint.textContent = fixes[reason];
    }
    const gap=raw.verdict.querySelector('[data-order-gap]');
    if (!bad && order && gap) {
      const detail=el('div','fb-gap',gap.textContent);
      if (Number(gap.dataset.orderGap)<0) detail.classList.add('fb-bad');
      hint.append(detail);
    }
    const line=el('div','fb-line');
    raw.start.textContent=raw.missing?'试坯练习':'点火上砧';
    line.append(hint,raw.start);
    foot.append(summary,line);
    area.append(...Object.values(parts));
    host.classList.add('forge-board');
    host.replaceChildren(head,bar,area,foot);
    if (raw.conflict) {
      area.prepend(raw.conflict); ui.scroll=0;
      raw.start.disabled=true;
      for (const part of Object.values(parts)) part.inert = true;
      bar.inert = true;
    }
    go(ui.page,false);
    dressForge(host,{ mats, locked, bad, order, calm:!!s.settings?.reduceFlash });
    area.addEventListener('scroll',()=>{if(host.isConnected)ui.scroll=area.scrollTop;});
  }
  const observer=new MutationObserver(mount);
  observer.observe(layer,{childList:true});
  mount();
  return ()=>observer.disconnect();
}
