// A receipt is evidence of the next working shift. Neither walking through
// the shop door nor advancing the local clock should bring a customer back.
import { write } from '../road/progress.js';
import { remember } from './life.js';

const customers={
  hark:['哈克','哈克的巡防剑','哈克拿盾边磕了磕，说巡防队在窄巷里也拔得出来。'],
  kane:['凯恩','凯恩的开路重剑','凯恩说，两只手都冻僵了，还好能隔着手套握住。'],
  roland:['罗兰','罗兰的护车剑','罗兰提着缰绳比画了一下，剑尖离马耳朵还有一指。'],
};
function signed(s,orderId){
  const rc=s.receipts.find(b=>b.orderId===orderId);
  if(!rc || !Object.hasOwn(customers,rc.buyerId))return;
  const item=s.items[rc.itemId];
  if(!item?.formed || item.owner!=='sold:'+rc.buyerId)return;
  if(s.ledger.some(e=>e.id===rc.ledgerId && e.kind==='order_delivery' && e.refId===rc.orderId && e.delta===rc.paidGold))return rc;
}
export function returnVisit(s){
  const r=s.road, n=s.neighbors || {};
  if(!r?.bell || !['teach','introduce'].includes(r.newcomer) || n.keepsake)return;
  const start=r.firstVisitAt??0;
  if(!Number.isSafeInteger(start)||start<0||!(r.repeats>start))return;
  const receipt=signed(s,'order-route-'+(start+1));
  if(!receipt)return;
  const [who,title]=customers[receipt.buyerId];
  const intro=r.newcomer==='teach'?'“上次您让我在这儿试刀。锻剩的那点铁，我也没舍得扔。”':
    '“您带我去街灯那天，梅芙真给了我一炉料。这是边角。”';
  return {id:receipt.orderId,who,title,
    line:'“我叫洛安。上次背着一捆剑胚，站在门口那个。”他递来'+who+'的回单。'+intro+
      '他摊开掌心，一只小铁燕。“尾巴还没弯。您看，弯成什么好？”'};
}
export function bendTail(id,choice) {
  return write(s=>{
    const visit=returnVisit(s);
    if(!visit || visit.id!==id || !['hook','clip'].includes(choice))return false;
    remember(s.neighbors,'keepsake','luoan',{kind:choice,first:id});
  });
}
export function keepsake(s) {
  const k=s.neighbors?.keepsake;
  if(!k || !['hook','clip'].includes(k.kind))return;
  const hook=k.kind==='hook';
  const page=signed(s,'order-route-'+s.road?.repeats);
  if(!page)return;
  const [,title,comment]=customers[page.buyerId];
  const item=s.items[page.itemId];
  const sign=hook?'炉旁的燕尾钩':'柜台的燕尾夹';
  const name=item?.customName||page.itemLabel||title;
  const summary=hook?title+' · '+name+'，'+(page.grip==='two'?'双手':'单手')+(item?.weight?'，重 '+item.weight:'')+'。':
    title+' · '+page.receiptNo+'，实收 '+page.paidGold+' 金。';
  return {hook,sign,summary,comment,item,page,place:hook?'铁砧旁':'七号铺柜台'};
}
