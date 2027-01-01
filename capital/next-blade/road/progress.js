import { testCasting, supplies } from '../bell/rules.js';
// Only durable facts count. A late delivery cannot change who saved a cart.
import { appendCashMut, commitAtomicWorldTx, getWorldState } from '../../../docs/collab/gemini/world/src/state.js';
import { addMaterialToWarehouseMut, consumeMaterialUnifiedMut } from '../../../docs/collab/gemini/world/src/inventory.js';
import { MATERIALS_TABLE as metals, ORDER_SLIPS as orders, regularOrder } from '../../../docs/collab/gemini/world/src/forge-data.js';

export const paid = (s,key) => s.receipts.some(r => r.orderId === orders[key]?.orderId);
export const counters = ['smallGuildDeposit', 'bigGuildCoop', 'heavyBreaker', 'goldCollector', 'regular'];
export const slipFor = (s,key) => key==='regular' ? regularOrder(s) : orders[key];
export function available(s,key) {
  if (key==='regular')return !!regularOrder(s);
  if (!orders[key] || paid(s,key)) return false;
  switch (key) {
    case 'whiteFeather': return !!s.neighbors?.lea;
    case 'smallGuildDeposit': return !!s.neighbors?.guild && s.social.smallGuild.depositUnlocked;
    case 'bigGuildCoop': return s.social.smallGuild.bigGuildInvited;
    case 'goldCollector': return s.westCart.cleared;
    case 'heavyBreaker': return true;
    default: return false;
  }
}
// Remember the meeting independently of taking the job. Later visits, a
// new apprentice and a cleared bridge must not change this first impression.
export const convoyStarted = s => !!(s.westCart.cleared || s.westCart.ropeCut);
export function newGuest(s) {
  return s.nextBlade==='roam' && s.location.area==='shop' && !s.neighbors?.reins &&
    !s.neighbors?.lea && !s.lea.orderAccepted && !s.lea.deliveredItemId && !paid(s,'whiteFeather');
}
export function introduceLea() {
  return write(s=>{
    if(!newGuest(s))return false;
    s.neighbors.reins={notebook:!!s.neighbors.finn,late:convoyStarted(s)};
    s.lea.state='atShopCounter';
  });
}
export function counterOrders(s) {
  const keys=counters.filter(k=>k!=='regular'&&available(s,k));
  if(!s.lea.deliveredItemId && !paid(s,'whiteFeather'))keys.unshift('whiteFeather');
  return keys;
}
export function onBench(s) {
  const pinned = s.road?.ticket;
  if (pinned && available(s,pinned)) return slipFor(s,pinned);
  if (available(s,'whiteFeather')) return orders.whiteFeather;
  const held = s.social.smallGuild.depositActive?.status === 'held';
  return held && available(s,'smallGuildDeposit') ? orders.smallGuildDeposit : null;
}
export function nextStop(s) {
  const r = s.road || {};
  if (!s.village.windmillFixed) return [2,'风车不转的午后','windmill','出北门向右上方走，找风车下的米拉。'];
  if (!s.lea.deliveredItemId && !convoyStarted(s) && !r.delay)
    return [3,'白羽的左手','shop','回七号铺找莉雅，或先去西桥帮忙。'];
  if (!s.westCart.cleared) return [4,'西桥第一车麦','westBridge','西桥南岸有辆粮车。先稳住后轮。'];
  if (!r.waybill) return [5,'长桌多了一把椅子','riverInn','到西桥北面的河湾商驿找罗兰。'];
  if (!r.rubbing) return [6,'井下还亮着一盏灯','mineCamp','从南岸过东木桥，去矿洞左巷。'];
  if (!r.contract) return [7,'旧账上的四十七个名字','royal-hall','把拓印带到金狮大厅，找格雷文。'];
  if (!r.signal) return [8,'北境无钟的三夜','ashFort','过桥后沿山北上，到前哨选补给。'];
  if (!r.pump) return [9,'索道那头的回信','ashFort','回前哨的火灯旁，帮凯恩把吊篮拉过来。'];
  if (!r.bell) return [10,'最后一炉','shop','回七号铺的铁砧，试铸钟舌。救生轴要留在井下。'];
  if (!r.newcomer) return [11,'今天也照常营业','shop','柜台前有个抱着箱子的新人。'];
  return [12,'七号铺的日常',null,'自由经营 · 柜台接活，铁砧试剑，铜壶酒馆赛刀。'];
}
export const RANK = ['D','C','B','A','S'];
const promote = (s, rank) => { if (RANK.indexOf(s.guild.rank)<RANK.indexOf(rank)) s.guild.rank=rank;
  if(rank==='C'||rank==='B')s.guild['promoted'+rank]=true;
};
export function write(fn) {
  return commitAtomicWorldTx(s => {
    if (s.nextBlade !== 'roam') return {ok:false, reason:'locked'};
    s.road ||= {};
    s.neighbors ||= {};
    const result = fn(s,s.road);
    if (result === false) return {ok:false,reason:'unavailable'};
    return result || {ok:true};
  });
}
const cargo = (s,id,n,detail) => addMaterialToWarehouseMut(s,id,n,{source:'reward',detail});
const spend = (s,id,n) => consumeMaterialUnifiedMut(s,id,n,{reason:'七号铺 · 修造'}).ok;
const cash = (s,amount,label,ref) => appendCashMut(s,amount,'road_work',label,ref);
export function refillCost(s,id) {
  const ore=metals[id];
  const wagon=id==='steel' && s.road?.rubbing ? 1 : 0;
  return ore.unitCost + (!s.westCart.cleared && id==='iron' ? 1 : 0) - wagon;
}
export function buy(id,n) {
  return write(s=>{
    if (!['iron','steel','copper','silver','mithril','gold'].includes(id) || ![1,2,5,10].includes(n)) return false;
    const cost=refillCost(s,id)*n, name=metals[id].name;
    if (s.gold<cost || !appendCashMut(s,-cost,'metal_purchase',name+' × '+n)) return false;
    cargo(s,id,n,'七号铺进货');
  });
}
function button(s) {
  const v=s.village;
  if(v.copperButtonFound) return;
  const b=s.bag, item={uid:'relic-copper-button',type:'relic',relicId:'copperButton',name:'旧铜扣',count:1,maxStack:1};
  if (!b.safeSlot) b.safeSlot=item;
  else {
    let i=0; while(i<b.capacity&&b.slots[i]) i++;
    if(i>=b.capacity) { v.copperButtonPending=true; return; }
    b.slots[i]=item;
  }
  Object.assign(v,{copperButtonFound:true,copperButtonPending:false,safeTipShown:true});
}
export const terms = {
  lamp: ['街灯领单', '先垫 30 金买料，交工收 310 金，七号铺独立署名。',-30,310],
  lion: ['金狮联保', '先领 80 金试炉款，交工另收 130 金，双方联署。',80,130],
  trade: ['矿营与商驿联署', '各家出一部分料，七号铺不垫钱，交工收 245 金。',0,245],
};
export function finish(event, value) {
  return write((s,r) => {
    const v=s.village, wc=s.westCart;
    if (r[event] || !value) return false;
    switch(event) {
      case 'mill': {
        if(v.windmillFixed || !['iron','copper','loan'].includes(value)) return false;
        if(value!=='loan' && !spend(s,value,1)) return false;
        const fee=cash(s,value==='loan'?48:65,'米拉签收 · 更换轴套','mira-windmill-01');
        if(!fee)return false;
        Object.assign(v,{visited:true,windmillFixed:true,miraSigned:true,steelClaimed:true,miraLedgerId:fee.id});
        button(s);
        cargo(s,'steel',6,'风车溪的谢礼'); cargo(s,'copper',4,'米拉的铜套试料');
        if(!s.social.retroGrantsClaimed.includes('village_copper'))s.social.retroGrantsClaimed.push('village_copper');
        if(!s.notebook.known.includes('copper_etched_sword'))s.notebook.known.push('copper_etched_sword');
        if(!s.notebook.experimenting.includes('copper_steel_sword'))s.notebook.experimenting.push('copper_steel_sword');
        promote(s,'C'); break;
      }
      case 'prop':
        // Legacy saves have prop:true. Either receipt reserves this axle once.
        if(wc.cleared||wc.ropeCut)return false;
        if(value==='hand'){
          if(!spend(s,'steel',1))return false;
        }else if(value!==true || s.gold<18 || !spend(s,'iron',2) || !cash(s,-18,'西桥 · 临时护卫','prop'))return false;
        break;
      case 'waybill':
        if(!['lamp','stamp'].includes(value)||!wc.cleared||!v.windmillFixed) return false;
        promote(s,'B'); cargo(s,'mithril',2,'罗兰托付的矿样'); break;
      case 'brace':
        if(!wc.cleared || s.social.guardBracer.done || !spend(s,'iron',2))return false;
        s.social.guardBracer.done=true; s.forge.armorUnlocked=true;
        s.social.armorItems.push({name:'活动护臂',def:4,makerMark:s.smith.makerMark});
        break;
      case 'repair': {
        const blade=s.items[wc.escortWeaponId];
        if(!wc.cleared||wc.guardRepaired||wc.escortActual!=='lea'||!blade||s.lea.deliveredItemId!==blade.itemId)return false;
        s.lea.state='atBridge';s.lea.x=570;s.lea.y=2320;wc.guardRepaired=true; wc.guardRepairHits=3; blade.damagedGuard=false;
        s.social.whiteFeatherReferred=true; s.social.sparringTrial.invited=true;
        if(!cash(s,18,'莉雅 · 紧固原剑护手','lea-service'))return false;
        break;
      }
      case 'rubbing':
        if(!r.waybill || !['borrow','mithril'].includes(value))return false;
        if(value==='mithril'&&!spend(s,'mithril',1))return false;
        cargo(s,'steel',value==='borrow'?3:6,'萤火矿营第一车');promote(s,'A');break;
      case 'contract': {
        if(!r.rubbing || !Object.hasOwn(terms,value))return false;
        const [name,,delta]=terms[value];
        if((value==='lamp'&&!s.neighbors.guild)||s.gold+delta<0)return false;
        if(delta && !cash(s,delta,name+' · 开炉','charter'))return false;
        break;
      }
      case 'signal':
        if(!r.contract || value?.step!=='signal'||!Array.isArray(value.supplies)||value.supplies.length!==2 ||
          new Set(value.supplies).size!==2||!value.supplies.every(id=>supplies.some(row=>row[0]===id)))return false;
        promote(s,'S'); break;
      case 'pump':
        if(!r.signal || value?.step!=='pump'||!Number.isInteger(value.strokes)||value.strokes<4)return false;
        break;
      case 'bell':
        if(!r.pump || value?.step!=='cast'||!Object.hasOwn(terms,r.contract)||!Array.isArray(value.alloy)||value.alloy.length!==3 ||
          !testCasting(value.alloy,value.joint).ok||!Number.isInteger(value.attempts)||value.attempts<1)return false;
        if(!cash(s,terms[r.contract][3],terms[r.contract][0]+' · 王室结清','bell'))return false;
        r.signature=s.smith.name; break;
      case 'newcomer':
        if(!r.bell||!['teach','introduce'].includes(value))return false;
        if(value==='teach'&&!spend(s,'iron',2))return false;
        r.firstVisitAt=r.repeats||0;
        break;
      default:return false;
    }
    r[event]=value;
  });
}
export function guardJob() {
  const s=getWorldState();
  return s.westCart.cleared && s.westCart.escortActual==='lea' && !s.westCart.guardRepaired && s.lea.deliveredItemId===s.westCart.escortWeaponId;
}
