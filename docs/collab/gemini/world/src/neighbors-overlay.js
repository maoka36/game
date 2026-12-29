import {getWorldState, mutateWorld, hasExternalStorageMutation} from './state.js';
import {getTotalAvailableMat} from './inventory.js';
import {readBoard,planVisit,commitVisit} from './shop-notes.js';
import {getEventById} from '../../p01-shop-life/src/events-catalog.js';
import {getEventRevisitDialogue} from '../../p01-shop-life/src/revisit.js';
import {sfx} from '../../audio/sfx.js';
import focus from '../../../../../capital/faces/art/ella/face_focus.png?inline';
import proud from '../../../../../capital/faces/art/ella/face_proud.png?inline';

const states = {offered:'新来信',accepted:'待办',deferred:'留待明日',settled:'办妥',declined:'婉拒'};
const titles = {
  bran:'驮车上的裂扣', barkeep:'铜壶的旧挂钩', baker:'借个墙角放长拨',
  nora:'借尺量门牌', maeve:'寄存铜丝挂签盒', eileen:'换班时的巡防剑',
};
const choices = {
  accept_custody:'挂上木签，替他保管', accept_quiet_tea:'先喝杯茶，再收下长拨',
  lend_ruler:'写借条，借她带走', measure_at_counter:'让她在柜台量完',
  repair_with_iron:'补焊弯钩 · 轻铁 ×1', repair_cold_straighten:'趁余温敲直 · 不耗料',
  repair_buckle_iron:'重铆铁扣 · 轻铁 ×2', repair_buckle_narrative:'磨去毛刺，绑上备绳 · 不耗料',
  verify_and_oil_sword:'核对炉印，给剑上油', verify_and_log_feel:'记下她用剑的手感',
  store_tag_box:'替她看管一晚', audit_on_counter:'当面核对挂签',
};
const finish = {baker:'归还长拨',nora:'收回直尺',maeve:'归还挂签盒',eileen:'交还巡防剑',bran:'交还铁扣',barkeep:'交还挂钩'};

export function mountNeighbors(root) {
  let selected, confirming=false, response;
  function node(tag,value,cls,parent=root) {
    const el=document.createElement(tag);
    el.textContent=value;
    if (cls) el.className=cls;
    parent.append(el);
    return el;
  }
  function button(label,key,fn,color='wood',parent=root) {
    const b=node('button',label,'btn btn-'+color,parent);
    b.type='button';
    b.dataset.visit=key;
    b.onclick=()=>{ if (b.isConnected) { sfx.tap(); fn(); } };
    return b;
  }
  function back() { selected=response=null; confirming=false; render(); }
  function change(action,choiceId) {
    if (hasExternalStorageMutation()) return render('另一页的进度已更新，请先刷新。');
    const plan = planVisit(getWorldState(),action,selected,choiceId);
    if (!plan.ok) return render(plan.reason==='insufficient_materials' ? '轻铁不够，补齐后再来吧。':'先看看手记，这件事有变化。');
    let done=false;
    mutateWorld(w=>{ done=commitVisit(w,plan); });
    if (!done) return render('进度有变，请重新查看。');
    confirming=false;
    response=plan.echo;
    render();
  }
  function render(message) {
    root.replaceChildren();
    root.scrollTop=0;
    const w=getWorldState(), board=readBoard(w);
    if (!board) { node('p','这本街坊簿暂时无法读取，原记录已保留。'); return; }
    const {journal:j,offers}=board, open=j.phase==='open', away=w.location.area!=='shop';
    const title=node('div','七号铺  ·  第 '+j.dayNumber+' 天','visit-head');
    node('span','轻铁 ×'+getTotalAvailableMat(w,'iron'),'',title);
    if (message) node('p',message,'visit-warning');
    if (confirming) {
      const pending=Object.values(j.events).filter(r=>['accepted','deferred'].includes(r.status)).length;
      if (w.smith.gender===1) {
        const portrait=node('img','','visit-portrait');
        portrait.alt='艾拉'; portrait.src=pending ? focus : proud;
      }
      node('p',pending ? '还有 '+pending+' 件事记在簿上。把它们留到明早？' : '今天的活儿就到这里？');
      node('p','收铺只让街坊簿翻到明天。炉上的剑、订金和正单都会保留。');
      button('确认收铺','confirm',()=>change('close'),'gold');
      button('再忙一会儿','back',back);
      return;
    }
    if (selected) {
      const ev=getEventById(selected), rec=j.events[selected], status=rec?.status || 'offered';
      const job=offers.find(o=>o.eventId===selected);
      const lineText = line=>line.startsWith(ev.npcName+'：') ? line.slice(ev.npcName.length+1) : line;
      node('strong',ev.npcName+' · '+titles[ev.npcId],'visit-title');
      if (status==='offered' || status==='accepted') {
        node('p',ev.npcId==='eileen' ? '换班了。帮我看看上回那把剑？护手上还留着你的炉印。' : lineText(ev.dialogue.opening[0]));
      } else {
        const lines=getEventRevisitDialogue(w,j,selected).lines;
        if (response && lines[0]===response) node('small','街坊回信','visit-title');
        for (const line of lines) node('p',lineText(line));
      }
      if (status==='accepted') node('p','已应下 · '+choices[rec.choiceId],'visit-title');
      if (!away && job && status==='accepted') {
        const qty=job.choices.find(c=>c.choiceId===rec.choiceId)?.requiresMaterials?.iron;
        if (rec.choiceId==='store_tag_box' && rec.acceptedDay===j.dayNumber) {
          node('p','挂签盒要过一夜。明天开铺后，梅芙会来取。');
        } else {
          button(finish[ev.npcId]+(qty?' · 扣轻铁 ×'+qty:''),'settle',()=>change('settle'),'gold');
        }
      } else if (!away && job && ['offered','deferred'].includes(status)) {
        if (status==='deferred') node('p',lineText(ev.dialogue.opening[0]));
        const options=node('div','','visit-options');
        for (const c of job.choices.filter(c=>c.kind==='accept')) {
          button(choices[c.choiceId],c.choiceId,()=>change('accept',c.choiceId),'teal',options);
        }
        const row=node('div','','visit-row');
        if (status!=='deferred') button('稍后再说','defer',()=>change('defer'),'wood',row);
        button('今天婉拒','decline',()=>change('decline'),'wood',row);
      }
      button('返回街坊簿','back',back);
      return;
    }

    if (away) node('p','路上可以翻看旧信。要接活或收铺，请回铁匠街七号。');
    else if (!open) {
      const previous=j.daySummaries.at(-1);
      node('p',previous ? '昨日办妥 '+previous.settledEventIds.length+' 件。再开门，看看今天谁来了。' : '铺里空下来时，也能帮街坊搭把手。接不接都由你。');
      button('开铺看信','open',()=>change('open'),'gold');
    } else if (offers.length===0) node('p','今天没人捎信。出门逛逛，或在炉边歇一会儿吧。');
    const rows = j.dailyOffers.eventIds.filter(id=>offers.some(o=>o.eventId===id));
    for (const id of Object.keys(j.events)) if (getEventById(id) && !rows.includes(id)) rows.push(id);
    for (const id of rows) {
      const ev=getEventById(id), rec=j.events[id];
      if (away && !rec) continue;
      const b=button('',id,()=>{selected=id;render();});
      b.classList.add('visit-entry');
      node('span',ev.npcName+' · '+titles[ev.npcId],'',b);
      node('small',states[rec?.status || 'offered'],'',b);
    }
    if (!away && open) button('收铺，留到明天','close',()=>{confirming=true;render();},'teal');
  }
  render();
}
