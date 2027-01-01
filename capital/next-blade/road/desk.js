import { getWorldState as world } from '../../../docs/collab/gemini/world/src/state.js';
import { MATERIALS_TABLE as metals } from '../../../docs/collab/gemini/world/src/forge-data.js';
import { evaluateCraftOrder } from '../../../docs/collab/gemini/world/src/forge-rules.js';
import { applyItemDestination, takeSmallGuildDeposit, refundSmallGuildDeposit } from '../../../docs/collab/gemini/world/src/forge-tx.js';
import { choose } from '../neighbors/card.js';
import { guildBoard, rankLabel, receiptLine, townVisit, supper, supperRow } from '../neighbors/afterwork.js';
import { breadReady } from '../neighbors/charter.js';
import { available, convoyStarted, counters, counterOrders, onBench, slipFor, buy, refillCost, write, nextStop, finish, guardJob } from './progress.js';
import { returnVisit, bendTail, keepsake } from '../neighbors/visitor.js';
import { keepsakeArt } from '../neighbors/swallow.js';
import { snd } from '../../forge/sound.js';

export const notice = (title,note,leave='收好',seal='七') => choose({title,note,rows:[],leave,seal});
export const failed = () => notice('没记进账本','请核对手头的料和工钱，检查浏览器的存储空间，再试一次。','知道了','账');
const labels = {
  whiteFeather: ['白羽 · 护运剑','单手，重不超过 12，至少 2 份精钢，合金可折算。'],
  heavyBreaker: ['驮队 · 破壳重剑','双手，重 14–18，纯精钢至少 4 份。'],
  smallGuildDeposit: ['街灯 · 续单','单手，重 10–15，精钢至少 2 份，合金可折算。'],
  bigGuildCoop: ['金狮 · 护路试单','单手，重 11–15，精钢至少 3 份，合金可折算。'],
  goldCollector: ['神殿 · 纯金仪剑','十格全用黄金，成剑重 24–32，供典礼陈列。'],
};
const issues={tooHeavy:'太重',tooLight:'太轻',needOneHand:'要单手剑',needTwoHand:'要双手剑',needSteel:'精钢不足',needPureGold:'要十格黄金'};
function wording(s,key){
  if(key!=='regular')return labels[key];
  const o=slipFor(s,key);
  return [o.title+' · 第 '+((s.road.repeats||0)+1)+' 批',o.spec+(o.bonus?' 街灯领供，基价已加 12 金。':'')];
}
export async function ticket(key) {
  const s=world(), order=slipFor(s,key);
  if(!available(s,key))return;
  const [title,spec]=wording(s,key), blades=Object.values(s.items).filter(it => it.formed && it.owner==='warehouse' && it.itemId?.startsWith('sw-forged-'));
  const list=blades.map(b=>[b,evaluateCraftOrder(order,b)]).sort((a,b)=>b[1].total-a[1].total);
  const dep=key==='smallGuildDeposit', held=dep&&s.social.smallGuild.depositActive?.status==='held';
  const rows=[['pin','把这张单带到铁砧','可随时回来换单，成品先留在剑架上。']];
  if(dep) rows.push(held?['refund','退回订金 35 金','退清这笔款，委托仍可接。']:['deposit','预收 35 金','交货时从货款里抵扣。']);
  for(const [b,e] of list) rows.push([b.itemId,b.customName || b.label,
    '重 '+b.weight+' · '+(e.eligible?'交付收 '+(e.total-(held?35:0))+' 金':(issues[e.reason]||'不合单')+'，留在架上')]);
  const action=await choose({title,note:spec+' 基价 '+order.baseGold+' 金，皮缠柄多 '+order.tipGold+' 金。'+(held?'已收 35 金。':''),
    rows,leave:'收起单子',seal:'单'});
  if(!action) return;
  if(action==='pin'){
    if(!write((w,r)=>{r.ticket=key;}).ok)return failed();
    snd.accept();return notice('订单压在铁砧旁','进铺向上走到铁砧，照单开炉。已有的成品留在原处。','去看看','单');
  }
  if(dep && ['refund','deposit'].includes(action)){
    if(!(held?refundSmallGuildDeposit():takeSmallGuildDeposit()).ok)return failed();
    snd.accept();return ticket(key);
  }
  const entry=list.find(([b])=>b.itemId===action);
  if(!entry || !entry[1].eligible)return ticket(key);
  const [blade,e]=entry;
  const yes=await choose({title:'交给'+order.customer,note:(blade.customName||blade.label)+'，重 '+blade.weight+'。一旦签收，剑就归客人了。',
    rows:[['sign','交剑 · 实收 '+(e.total-(held?35:0))+' 金']],leave:'留在剑架',seal:'验'});
  if(!yes)return;
  const tx=applyItemDestination(action,'deliver:order',{orderId:order.orderId});
  if(!tx.ok)return failed();
  snd.stamp();
  const after=key==='regular'?(receiptLine(s,order.orderId)||'收货人盖好印。下一批委托已经夹在柜台上。'):
    key==='whiteFeather'&&convoyStarted(s)?'“第一车麦已经出发了。这把剑我留着押下一趟。”莉雅收起缰绳。':
    key==='whiteFeather'?'莉雅把佩带往上收了一孔，左手攥着缰绳，右手一抽，刀尖刚好让过马耳朵。她说，西桥见。':
    key==='heavyBreaker'?'布兰用双手掂了掂。“上回那把留在车边。这把我带到前头，碰上石甲，得我先开路。”':
    key==='smallGuildDeposit'?'哈克把你的名字添进了给金狮的引荐信。柜台上多了一封蓝色火漆的试单。':
    key==='bigGuildCoop'?'上次叫你让开的那位会长，这回托人问你下个月还有没有空。':'货送到了。柜台上又空出了一格。';
  const invite=key==='regular'&&returnVisit(world())?.id===order.orderId?' 门口的新人替他带了回单，去柜台看看。':'';
  // The player may deliver before visiting Mira or after taking the bridge detour.
  // Give the receipt the chapter heading in that case, without a second modal.
  const early=key==='whiteFeather'&&!s.road?.seen?.includes(3);
  await notice(early?'第三章 · 白羽的左手':order.customer+'已签收',(early?'莉雅已签收。':'')+after+invite+'　'+tx.receiptNo+' · 收到 '+tx.paid+' 金。','收好回单','收');
}
export async function supply() {
  for (;;) {
    const s=world();
    const ids=['iron','steel','copper','silver','mithril','gold'];
    const id=await choose({title:'炉边进货　'+s.gold+' 金',note:s.westCart.cleared?'西桥通车，轻铁每份少付 1 金运费。'+(s.road?.rubbing?'矿车来了，精钢每份也少 1 金。':''):'西桥还堵着，轻铁每份含 1 金绕路费。缺钱可以到城外采料。',
      rows:ids.map(id=>[id,metals[id].name+'　'+refillCost(s,id)+' 金','手头 '+(s.materials[id]||0)+' 份']),leave:'合上货单',seal:'料'});
    if(!id)return;
    const cost=refillCost(s,id);
    const qty=await choose({title:metals[id].name,note:metals[id].trait,rows:[1,2,5,10].filter(n=>n*cost<=s.gold).map(n=>[String(n),'进 '+n+' 份 · '+cost*n+' 金']),
      leave:cost>s.gold?'钱不够，看看别的':'返回货单',seal:'料'});
    if(!qty)continue;
    if(!buy(id,Number(qty)).ok)return failed();
    snd.accept();
  }
}
async function thankYou(guest) {
  const kind=await choose({title:'洛安 · 再来七号铺',seal:'燕',note:guest.line,illustration:keepsakeArt(null,world().settings),rows:[
    ['hook','在炉旁钉个燕尾钩','挂最近一把长期单的剑样，记下握法和重量。'],
    ['clip','弯成柜台上的票夹','压住最新的长期回单，记下单号和实收。'],
  ],leave:'先把燕子留直，改天再想'});
  if(!kind)return;
  if(!bendTail(guest.id,kind).ok)return failed();
  snd.ding();
  const k=keepsake(world());
  await choose({title:k.sign,seal:'燕',note:(k.hook?'“以后有人来试刀，就让他挂在这里。第一张剑样我来画。”':'洛安把第一张回单压好。“这回我有东西能拿给人看了。”')+
    '\n'+k.summary+' 手记里能看到最新的交货记录。',illustration:keepsakeArt(kind,world().settings),rows:[],leave:k.hook?'挂上去':'夹好回单'});
}
export async function desk({visit, apprentice, replay, recruit, repair, journal}) {
  const s=world(), n=s.neighbors||{}, pinned=onBench(s), r=s.road||{};
  const rows=[];
  if (r.bell)rows.push(['regular',...wording(s,'regular')]);
  if (r.newcomer)rows.push(rankLabel(s));
  const meal=supperRow(s), guests=[], visitor=returnVisit(s);
  if(visitor)guests.push(['returning','洛安 · 门口的新人回来了',visitor.who+'托他带了回单。']);
  if (r.bell&&!r.newcomer) rows.unshift(['new','门口的新人','他的箱子里只有一把试样。']);
  if (guardJob()) rows.push(['repair','莉雅带回了原剑','护手松了，替她看看。']);
  const slips=counterOrders(s).map(k=>{
    const o=slipFor(s,k), [title,spec]=wording(s,k);
    const pay=o.baseGold-(k==='smallGuildDeposit'&&s.social.smallGuild.depositActive?.status==='held'?o.depositGold:0);
    const guest=k==='whiteFeather';
    const titleLine=guest?'莉雅 · '+(convoyStarted(s)?'下一趟护车':'左手牵马'):
      k==='heavyBreaker'?'布兰 · 破石甲':k==='smallGuildDeposit'?'街灯 · 巡防续单':title;
    return [guest?'lea':k,titleLine+'　'+pay+' 金',spec];
  });
  // Only the first commissions go straight on the counter. Later mail
  // shares a single slot, leaving room for the people who came in person.
  const first=!s.westCart.cleared && !s.lea.deliveredItemId;
  if(first)rows.push(...slips);
  else {
    const guest=slips.findIndex(row=>row[0]==='lea');
    if(guest>=0)rows.push(...slips.splice(guest,1));
    if(slips.length)rows.push(['slips','订单簿 · '+slips.length+' 封',slips.map(row=>row[1].split(' · ')[0]).join('、')+'的来信']);
  }
  if (breadReady(s))guests.push(['breadRun','回访 · 面包师的粮车','西桥来的麦子已经磨成了粉。']);
  if (r.rubbing&&!n.pitLamp)guests.push(['pitLamp','回访 · 蒂娅的蓝灯','井口的人也要换班了。']);
  if(meal)guests.push(meal);
  if(guests.length===1)rows.push(guests[0]);
  if(guests.length>1)rows.push(['guests','铺里的人 · '+guests.length,guests.map(([id])=>id==='returning'?'洛安':id==='breadRun'?'面包师':id==='pitLamp'?'蒂娅':meal[1].split(' · ')[0]).join('、')]);
  const tasks=[['supply','进货 · 看库存'],['journal','翻看手记和收据'],['replay','重温艾琳试剑']];
  if(n.finn)tasks.push(['finn','托芬恩看铺','熟单交给他，出城一趟再来核账。']);
  rows.push(['tasks','铺务 · 进货、手记'+(n.finn?'、看铺':'与回看')]);
  const note=pinned?'砧边是「'+wording(s,pinned.slipKey)[0]+'」。可以换单。':
    first?'下一把剑给谁？点开看要求，也能直接去铁砧试自己的配方。':nextStop(s)[3];
  let what=await choose({title:'七号铺 · 柜台',note,rows,leave:'回到铺里',seal:'七'});
  if(what==='tasks')what=await choose({title:'七号铺 · 铺务',note:'手头 '+s.gold+' 金，交过 '+s.receipts.length+' 把剑。',rows:tasks,leave:'回到铺里',seal:'账'});
  if(what==='guests')what=await choose({title:'铺里的人',seal:'客',note:n.finn?'芬恩挪开手边的工具，给客人腾出地方。':'你把工具往边上挪了挪。',rows:guests,leave:'改天再来'});
  if(what==='returning'&&visitor)return thankYou(visitor);
  if(what==='slips')what=await choose({title:'公会与散客',note:'选单查看验收条件和能交的剑。',rows:slips,leave:'放下订单簿',seal:'单'});
  if(!what)return;
  if(counters.includes(what))return ticket(what);
  if(what==='rank')return guildBoard(ticket);
  if(what==='breadRun'||what==='pitLamp')return townVisit(what);
  if(what==='home')return supper();
  return ({new:recruit,repair,lea:visit,finn:apprentice,supply,journal,replay})[what]();
}
