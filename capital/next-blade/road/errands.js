// A round advances on a real change of work, never on a door, tab or reload.
// Side jobs use ordinary bag slots and the same transaction as the shop.
import { addMaterialToBagMut, checkBagSpaceForMaterial, getBagMatCount, consumeMaterialUnifiedMut, MATERIAL_NAMES } from '../../../docs/collab/gemini/world/src/inventory.js';
import { write } from './progress.js';

export const jobs = {
  herb: {
    x:1330,y:2678,title:'药师的红布条',seal:'药',place:'风车溪往西，岔路北侧',
    note:'“找药？”红布背后有一行小字，“先把袋口拴好。上一位用完就走，害我捡了半里地的药棉。”',
    options:[
      ['wrap','包扎伤口','恢复最多 360 点体力，满血时不用药。','你把最后一截布折进结里。绳子下面多了一只结实的提手。',{heal:360}],
      ['mend','缝好药袋','取下袋底压绳的旧铜扣，铜 ×1。','一只铜扣换成两道锁边。下一位单手就能把药袋打开了。',{give:'copper'}],
    ],
  },
  cart: {
    x:940,y:2628,title:'掉轮的面粉车',seal:'轮',place:'北门外往西，去石桥的岔道',
    note:'车夫用背顶住车板。车轮滚到了沟里，车轴上还挂着半截断销。“先别松手！我一松，今晚全村都要吃面糊。”',
    options:[
      ['pin','打根新销','用随身 1 份废铁换车夫备用的精钢 ×1。','轮子又转了。车夫抹了把汗，白胡子一下短了半截。',{cost:'scrap',give:'steel'}],
      ['peg','削一根木楔','帮他挪到村口，收下旧轮箍，轻铁 ×1。','你在楔头划了两道线。“歪过这道就停车。到米拉那儿，记得换铁的。”',{give:'iron'}],
    ],
  },
  spark: {
    x:1570,y:2370,title:'雨前的闪矿',seal:'矿',place:'东木桥南岸，靠西的河滩',
    note:'河水刚退。敲一下，石皮里的亮线就跟着响一下。再往里凿会磨坏刃口。',
    options:[
      ['deep','沿亮线剥开','已佩剑耐久 −3，得银 ×1。至少保留 1 点耐久。','第一片是云母。第二片薄得透光，折弯后却再也没弹回去。银。',{wear:3,give:'silver'}],
      ['loose','只拣松动的矿块','不损耗剑刃，得轻铁 ×2。','鞋尖轻碰，碎矿落了一地。带回去，正好能补一对护手。',{give:'iron',count:2}],
    ],
  },
  feather: {
    x:593,y:2452,title:'倒下的白羽旗',seal:'羽',place:'西石桥南坡，路东边',
    note:'护卫在旗杆下留了张字条。“看见这面旗，就知道往哪条路走。谁有空把它立起来？后队天黑才到。”',
    options:[
      ['stay','弯一个铜环','随身铜 ×1，换下旗杆里的精钢衬管 ×1。','风把旗扯得笔直。远处的马车朝这边闪了两下灯。',{cost:'copper',give:'steel'}],
      ['tie','把断绳接长','取回旧搭扣，废铁 ×2。','你在绳结里夹进一根树枝。要拆旗的时候，抽走它就行。',{give:'scrap',count:2}],
    ],
  },
  thief: {
    x:702,y:2680,title:'只穿一只靴子的贼',seal:'印',place:'西边麦田，旧木箱的西北面',
    note:'两行脚印变成了一行。包里有封信。“鞋钱我会还。能不能先把我那只靴子从泥里拔出来？”',
    options:[
      ['return','把靴子放在包边','收下信上别着的铜片，铜 ×1。','另一只湿靴子从树后露出半截。你没回头。走出十步，身后有人小声道了谢。',{give:'copper'}],
      ['trace','循脚印找藏物','附近的斥候倒下后，可取回精钢 ×1。','树根下的箱子扣着七号铺的旧封蜡。失物名单上这一行，终于可以划掉了。',{requires:'sp_m7',give:'steel'}],
    ],
  },
  lamp: {
    x:1732,y:1794,title:'矿车少了一盏灯',seal:'火',place:'矿洞井口往北，贴着东侧山坡',
    note:'“别点第二根火柴。”矿工指指满地灯油。灯架裂开，玻璃还完好，车上的人正摸黑把矿一块块卸下来。',
    options:[
      ['collar','拿铜箍住裂缝','随身铜 −1，带走矿工分你的银 ×1。','你们把油擦干，推过弯道才点灯。灯一亮，车斗里坐着一只睡熟的猫。',{cost:'copper',give:'silver'}],
      ['wick','分一截旧灯芯','把手灯挪到车头，收下轻铁 ×2。','灯低了半尺，正好照清枕木。矿工用靴尖一根根点过去，数到第八根，车轮上了轨。',{give:'iron',count:2}],
    ],
  },
};
const ids=Object.keys(jobs);
const ready=s=>s.nextBlade==='roam' && s.village.windmillFixed;
const epoch=s=>[s.receipts.length,!!s.westCart.cleared,!!s.road?.waybill,!!s.road?.rubbing,!!s.road?.bell].join('-');
export function needsRound(s) {
  return ready(s) && s.location.area==='overworld' && s.road?.round?.epoch!==epoch(s);
}
export function beginRound(random=Math.random) {
  return write((s,r)=>{
    if (!needsRound(s)) return false;
    const last=r.round, previous=last?.ids || [];
    const available=ids.filter(k=>k!=='lamp'||r.waybill);
    // The first bent branch is always beside the mill. After that favour
    // things missing from the last two rounds. Never hide the main quest.
    const selected=last ? [] : ['herb'];
    const count=last && random()<.28 ? 3 : 2;
    while(selected.length<count) {
      const choices=available.filter(id=>!selected.includes(id));
      const weights=choices.map(id=>previous.includes(id)?1:last?.previous?.includes(id)?3:9);
      let n=random()*weights.reduce((a,b)=>a+b,0);
      selected.push(choices[weights.findIndex(w=>(n-=w)<0)] || choices[0]);
    }
    if(s.map.targetLandmark?.errand) s.map.targetLandmark=last?.back || null;
    r.round={epoch:epoch(s),ids:selected,previous,done:{}};
  });
}
export function visibleJobs(s) {
  const round=s.road?.round;
  if(!ready(s)||!Array.isArray(round?.ids))return [];
  return round.ids.filter(k=>Object.hasOwn(jobs,k)).map(kind=>{
    const {title,x,y}=jobs[kind];
    return {id:'errand-'+kind,kind,x,y,label:title,radius:64,action:'road-errand',done:!!round.done[kind]};
  });
}
export function pinJob(kind) {
  return write((s,r)=>{
    const job=visibleJobs(s).find(j=>j.kind===kind&&!j.done);
    if(!job)return false;
    if(!s.map.targetLandmark?.errand) r.round.back=s.map.targetLandmark;
    s.map.targetLandmark={id:job.id,x:job.x,y:job.y,name:job.label,errand:true};
  });
}
export function resolveJob(kind, choice, maxHp) {
  return write((s,r)=>{
    const job=visibleJobs(s).find(j=>j.kind===kind&&!j.done);
    if(!job || s.location.area!=='overworld' ||
       Math.hypot(s.location.x-job.x,s.location.y-job.y)>job.radius+1)return false;
    const option=jobs[kind].options.find(row=>row[0]===choice);
    if(!option)return false;
    const {heal,wear,cost,requires,give,count=1}=option[4], blade=s.items[s.smith.equippedWeaponId];
    const fail=message=>({ok:false,message});
    if(requires && !(s.worldRuntime.spawns[requires]?.respawnAtMs>Date.now()))return fail('脚印通向西北边的斥候。拔剑靠近他，趁他倒下时回来。');
    if(heal && !(s.smith.hp<maxHp))return fail('没有伤口。留给下一个赶路的人吧。');
    if(wear && !(blade?.currentDurability>wear))return fail('换一把耐久够用的剑，或只拣松动的矿块。');
    if(cost && (!getBagMatCount(s,cost) || !consumeMaterialUnifiedMut(s,cost,1,{prefer:'bag',reason:job.label}).ok))return fail('行囊里还缺一份'+MATERIAL_NAMES[cost]+'。试试另一种办法。');
    if(give && !checkBagSpaceForMaterial(s,give,count).fits)return fail('行囊装不下。先腾出位置，东西留在这里。');
    if(wear)blade.currentDurability-=wear;
    if(heal)s.smith.hp=Math.min(maxHp,s.smith.hp+heal);
    if(give)addMaterialToBagMut(s,give,null,count,{source:'road',detail:job.label,...s.location});
    r.round.done[kind]=choice;
    if(s.map.targetLandmark?.id===job.id)s.map.targetLandmark=r.round.back || null;
    r.traces ||= {};
    r.traces[kind]=choice;
    return {ok:true,story:option[3],heal:!!heal,wear:!!wear};
  });
}
