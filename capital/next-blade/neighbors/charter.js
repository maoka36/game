// Royal commissions use the existing rotating orders. Preserve the original
// owners, receipts and payments. Only the separate dispatch fee goes here.
import { appendCashMut } from '../../../docs/collab/gemini/world/src/state.js';
import { addMaterialToWarehouseMut, consumeMaterialUnifiedMut } from '../../../docs/collab/gemini/world/src/inventory.js';
import { regularOrder, supplyLeader } from '../../../docs/collab/gemini/world/src/forge-data.js';
import { write } from '../road/progress.js';
import { remember } from './life.js';

const cargo = (s,id,count,detail) => addMaterialToWarehouseMut(s,id,count,{source:'reward',detail});
const pay = (s,amount,detail,id) => appendCashMut(s,amount,'road_work',detail,id);
export const breadReady = s => s.westCart.cleared && s.village.windmillFixed && !s.neighbors?.breadRun;
export function bridgeStory(s) {
  const escort=s.westCart.escortActual;
  const line=escort==='lea' ? '莉雅松开缰绳，左手全是红印。'
    :escort==='bran' ? '布兰扛了两袋麦，偏说只扛一袋。'
    :escort==='smith' ? '你护车那会儿，我听见两声响。'
    :'这趟麦子好歹到了。';
  return line+'车栏颠掉两颗铆钉，能打个新箍吗？';
}
export function mineStory(s) {
  return (s.road?.rubbing==='borrow'?'贝克借给你的导轮样件已经挂回了井壁。':'秘银导轮还在转，粮袋缝的担架洗干净了。')+
    '蒂娅捎来一盏蓝灯。“井口值夜的老是绊着绳子。帮我试试灯该怎么挂？”';
}
// Read fresh quantities inside the same transaction as the event flag.
// Leaving the scene or failing a write keeps both the job and its materials.
export function helpTown(scene,choice) {
  return write((s,r)=>{
    const n=s.neighbors, bridge=scene==='breadRun';
    if (!bridge && scene!=='pitLamp')return false;
    if (n[scene] || (bridge ? !breadReady(s) : !['borrow','mithril'].includes(r.rubbing)))return false;
    if (choice==='make') {
      if (!bridge && !n.lit)return false;
      if (!consumeMaterialUnifiedMut(s,bridge?'iron':'copper',1,{reason:bridge?'粮车 · 加固车栏':'井口 · 铜灯架'}).ok)return false;
      if (bridge) {
        if (!pay(s,22,'面包房 · 车栏新箍','town-bread-run'))return false;
      } else cargo(s,'steel',2,'蒂娅 · 井口挂灯');
    } else if (choice==='share') {
      if (bridge) cargo(s,'iron',2,'面包房 · 回收旧铆钉');
      else cargo(s,'steel',1,'蒂娅 · 井绳标记');
    } else return false;
    remember(n,scene,bridge?'baker':'tia',choice);
  });
}

export const royalTerms = {
  lamp:{name:'街灯领办',fee:78,steel:0,desc:'自己备料。三处都签收后，王室另付 78 金。'},
  joint:{name:'两会联署',fee:36,steel:2,desc:'金狮先送 2 份精钢。三处都签收后，王室另付 36 金。'},
};
export function missingForCourt(s){
  const n=s.neighbors||{};
  const missing=[];
  if(!s.road?.newcomer)missing.push('铸钟后，在柜台招呼抱箱的新人');
  if(!n.guild)missing.push('去后屋答复梅芙，会员和外援都能接');
  if(!n.finn)missing.push('请铺里的芬恩记下熟客要求');
  if(!s.social.smallGuild.bigGuildCoopDone)missing.push(s.social.smallGuild.bigGuildInvited?'在订单簿交付金狮试单':'在订单簿交街灯续单，再交金狮试单');
  if(!s.lea.deliveredItemId)missing.push('回柜台给莉雅交剑');
  else if(!n.lion)missing.push('带巡防和白羽的收据去见格雷文');
  else if(!n.chair)missing.push('把金狮的答复带给梅芙');
  return missing;
}

export function signCourt(mode) {
  return write((s,r)=>{
    const n=s.neighbors;
    if(!Object.hasOwn(royalTerms,mode)||n.court||!regularOrder(s)||missingForCourt(s).length)return false;
    if(mode==='lamp' && !supplyLeader(s))return false;
    const base=r.repeats??0;
    if(!Number.isSafeInteger(base)||base<0)return false;
    const steel=royalTerms[mode].steel;
    if(steel)cargo(s,'steel',steel,'金狮 · 王室联署备料');
    n.court={mode,base};
    remember(n,'royalSign',mode==='joint'?'greven':'maeve');
  });
}
export function courtProgress(s) {
  const c=s.neighbors?.court;
  if(!c||!Object.hasOwn(royalTerms,c.mode)||!Number.isSafeInteger(c.base)||c.base<0)return;
  const route=[];
  for(let i=0;i<3;i++){
    const serial=c.base+i+1;
    const order=regularOrder({...s,road:{...s.road,repeats:serial-1}});
    if(!order)return;
    const rc=s.receipts.find(entry=>entry.orderId===order.orderId);
    const item=rc && s.items[rc.itemId];
    const signed=!!(item?.formed && rc.buyerId===order.buyerId && item.owner==='sold:'+order.buyerId &&
      s.ledger.some(row=>row.id===rc.ledgerId && row.kind==='order_delivery' && row.refId===order.orderId && row.delta===rc.paidGold));
    route.push({serial,order,receipt:signed?rc:null});
  }
  return {route,count:route.filter(row=>row.receipt).length,terms:royalTerms[c.mode],paid:!!c.paid};
}
export function settleCourt() {
  return write(s=>{
    const p=courtProgress(s);
    if (!p || p.paid || p.count!==3)return false;
    const line=pay(s,p.terms.fee,'王室 · '+p.terms.name+'三路调度费','court-watch-1');
    if(!line)return false;
    s.neighbors.court.paid=line.id;
    remember(s.neighbors,'royalSeal','maeve');
  });
}
