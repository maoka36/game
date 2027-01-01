import { bearing, streetGuide, atShop } from '../guidance.js';
import { waypoint } from './compass.js';
import { MAP_LANDMARKS } from '../../../docs/collab/gemini/world/src/map-overlay.js';
import { evaluateCraftOrder } from '../../../docs/collab/gemini/world/src/forge-rules.js';
import { onBench } from './progress.js';

const reasons = {
  2:'风车停了，明早就要断面。找米拉看看磨坏的轴套。',
  3:'莉雅左手要牵马，缺一把右手能拔的轻剑。交剑后她能去护车。',
  4:'麦子还在桥那头。粮车后轮被缠住了，得有人去解围。',
  5:'谁从里头挑开了粮袋？把线头拿给缝袋子的罗兰看。',
  6:'顺着运货的线索下井。左巷亮着蓝灯，去找机修长贝克。',
  7:'拓印上的井号和铜扣对上了。带回金狮，请格雷文翻旧名册。',
  8:'北境三夜没回铃。去前哨找凯恩，挑两份补给，先让对岸听见。',
  9:'泵房还有人。回火灯旁找凯恩修泵，把吊篮拉回来。',
  10:'救生轴得留在井下。回铺试铸一根新钟舌，让城里再听见警钟。',
  11:'门口来了个抱箱子的新人，像极了当初的你。去柜台接待他。',
};
const encounters = {
  2:['windmillMira','米拉','找米拉修轴套'],
  4:['westCart','粮车后轮','查看后轮'],
  5:['riverpost','河湾商驿','给罗兰看蓝线'],
  6:['mineEntrance','矿营井口','下井找蓝灯'],
  8:['ashfortSupply','前哨火灯','找凯恩选补给'],
  9:['ashfortSupply','前哨火灯','找凯恩修泵'],
};
const gate = MAP_LANDMARKS.find(p=>p.id==='northGate');
export const fieldTarget = place => MAP_LANDMARKS.find(p=>p.id===place) || gate;
export function restoreTrail(s, r, place) {
  const dest=fieldTarget(place);
  r.city=false;
  r.pointed=dest.id;
  s.map.targetLandmark={...dest,road:true};
}

function fieldStep(s,n,dest,near) {
  const {x,y}=s.location;
  if (n===4 && s.westCart.ropeCut) return '护住粮车，等它过桥';
  const [id,name,act]=encounters[n] || [null,'王都北门'];
  if (id && near?.id===id) return '点金色按钮'+(n===4 && s.road?.prop ? '接着割绳' : act);
  if (dest===gate && y>=2970 && Math.abs(x-1100)<90) return '↓ 继续往下走进王都';
  const at=waypoint(x,y,dest);
  let label='去'+name;
  if (at!==dest) {
    if (at.y===1210) label='走山口';
    else if ([2080,2100,2330,2350].includes(at.y)) label='走'+(at.x===550?'西石桥':'东木桥');
    else if (at.y===2960) label='对准北门';
    else label='绕到屋前';
  }
  return bearing(at.x-x,at.y-y)+' '+label;
}

function mineStep({x,y},seeking,near) {
  if (seeking) {
    if (near?.id==='mine-vein-left') return '点金色按钮找贝克';
    if (x>334 && y>=108 && y<290) return '↓ 绕到石柱下方';
    if (x>160) return '← 去左边蓝灯巷';
    return bearing(112-x,102-y)+' 沿蓝灯找贝克';
  }
  if (near?.id==='mine-exit') return '点金色按钮回到井口';
  if (y<280) {
    if (x>210 && x<350) return '← 绕开中间石柱';
    return '↓ 沿巷子走到底';
  }
  if (Math.abs(280-x)>36) return (x<280?'→':'←')+' 回中间的梯子';
  return '↓ 走回井口';
}

// World transactions replace the item table. Don't grade the whole rack
// on every frame while the player moves around the shop.
const racks=new WeakMap();
export function hasSword(items,order) {
  if(!racks.has(items))racks.set(items,new Map());
  const ready=racks.get(items);
  if(!ready.has(order.orderId))ready.set(order.orderId,Object.values(items).some(b=>
    b.formed && b.owner==='warehouse' && b.itemId?.startsWith('sw-forged-') &&
    evaluateCraftOrder(order,b).eligible));
  return ready.get(order.orderId);
}
export function roadGuide(s,[n,,place,info],near) {
  if (!place) return null;
  const l=s.location, dest=fieldTarget(place);
  const landmark=dest===gate ? place : 'north';
  let route=info, step, point, reason=reasons[n];
  if (n===2 && !s.road?.gate && l.area!=='overworld') {
    reason='面包师提着空面袋在北门找人，去听听他遇到了什么难处。';
    route='出铺右转，走到七号铺和金狮之间的北门，往上走。';
  }
  if(l.area==='shop' && (n===2||n===3)) {
    const o=onBench(s);
    if(o){
      const gold=o.requirePureMaterial==='gold',ready=hasSword(s.items,o),who=o.customer.split('·').at(-1);
      const label=gold?'纯金仪剑':o.grip==='two'?'双手剑':'单手剑';
      const step=ready?atShop(l,near,'shop-counter','点按钮给'+who+'交剑'):
        atShop(l,near,'shop-anvil','点按钮打造'+label);
      const weight=o.minWeight?'重 '+o.minWeight+'–'+o.maxWeight:'重不超 '+o.maxWeight;
      const metal=gold?'十格全用黄金，握法不限':'至少 '+o.minSteel+' 份'+(o.acceptAlloySteelEquiv?'':'纯')+'精钢';
      const tip=ready?'架上有合格的剑。':o.slipKey==='whiteFeather'?'试试 8 轻铁、2 精钢。':'';
      return {landmark:'shop',step,reason:who+'的'+label+'，'+weight+'，'+metal+'。',
        route:tip+'柜台能换单。'+(n===2?info:'出门也可以直接去西桥。'),hint:info};
    }
    if(n===3 || (s.neighbors?.reins && !s.neighbors.lea && !s.lea.deliveredItemId)){
      return {landmark:'shop',step:atShop(l,near,'shop-counter','点按钮看委托'),
        reason:s.neighbors?.reins?'艾琳把莉雅带来了。莉雅左手攥缰，右手才能拔剑。':reasons[3],
        route:n===2?'可以先接单。'+info:'柜台可以选委托。也可以先去西桥。',hint:info};
    }
  }
  if (l.area==='mine') {
    step=mineStep(l,n===6,near);
    route=n===6?'绕开中央石柱，走左巷，到蓝灯下找贝克。':'沿巷子向下，走到中间的梯子回井口。'+info;
  } else if (l.area==='overworld') {
    step=fieldStep(s,n,dest,near);
    if (n===2) route='在风车下找到米拉，靠近后点下方金色按钮。没带料也可以借轴销。';
    if (n===6 && l.x<1100 && l.y<=2180) route='先过西石桥回南岸，向右找到东木桥。过桥进矿营，走左巷。';
    if (dest===gate) route='从王都北门往下进城。'+info;
    if (n===9 && near?.id==='ashfortSupply') route='再点一次下方金色按钮，选「接回索道，给水泵降温」。';
    if (n===4 && s.westCart.ropeCut) {
      reason='后轮松开了。护着车走，等它安全过桥。';
      route='留在粮车附近，别让狼追上来。';
    }
  } else if (l.area==='shop' && place==='shop') {
    if (n===10) step=atShop(l,near,'shop-anvil','点按钮试铸钟舌');
    else step=atShop(l,near,'shop-counter','点按钮迎接新人');
  } else {
    ({step,point}=streetGuide(l,landmark,near));
    if (l.area==='royal-hall' && n===7 && near?.id==='greven') step='点金色按钮比对拓印';
    if (n===7 && l.area==='royal-hall') route='沿地毯走到桌前，选「格雷文 · 比对拓印」。';
    if (landmark==='north' && l.area==='capital' && l.x>540) route='从房子下方绕回铁匠街，在七号铺右边向上走到北门。';
    else if (landmark==='north' && n!==2) route='从七号铺和金狮之间的北门出城。'+info;
  }
  return {landmark,step,point,reason,route,hint:info};
}
