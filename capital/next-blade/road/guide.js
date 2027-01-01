import { bearing, streetGuide, atShop } from '../guidance.js';
import { waypoint } from './compass.js';
import { MAP_LANDMARKS } from '../../../docs/collab/gemini/world/src/map-overlay.js';
import { evaluateCraftOrder } from '../../../docs/collab/gemini/world/src/forge-rules.js';
import { ORDER_SLIPS } from '../../../docs/collab/gemini/world/src/forge-data.js';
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
function hasSword(items) {
  if (!racks.has(items)) racks.set(items,Object.values(items).some(b=>
    b.formed && b.owner==='warehouse' && b.itemId?.startsWith('sw-forged-') &&
    evaluateCraftOrder(ORDER_SLIPS.whiteFeather,b).eligible));
  return racks.get(items);
}
function leaStep(s,near){
  const counter=action=>atShop(s.location,near,'shop-counter',action);
  if (!s.neighbors?.lea) return [counter('点按钮找莉雅'),'在柜台听莉雅说完要求，接下白羽单。'];
  if (hasSword(s.items)) return [counter('点按钮给莉雅交剑'),'剑架上有合格的剑。到柜台找莉雅，选一把交付。'];
  if (onBench(s)?.slipKey!=='whiteFeather') return [counter('点按钮换白羽单'),'选莉雅的委托，再选「把这张单带到铁砧」。'];
  return [atShop(s.location,near,'shop-anvil','点按钮打造单手剑'),'试试 8 轻铁、2 精钢。单手剑重不超过 12，打好回柜台交。'];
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
    if (n===3) [step,route]=leaStep(s,near);
    else if (n===10) step=atShop(l,near,'shop-anvil','点按钮试铸钟舌');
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
