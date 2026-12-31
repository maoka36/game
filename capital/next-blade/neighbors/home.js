import { partners,remember } from './life.js';

// No wall clock, forced cohabitation, or lost appointments. Doors and
// changes of schedule never create another shared meal on their own.
const shifts=['morning','evening'];
export const atHome=n=>!!(n?.engaged && Object.hasOwn(partners,n.partner) && n.home?.who===n.partner && shifts.includes(n.home.shift));
export function household(n,who,shift) {
  if(!n.engaged || n.partner!==who || !Object.hasOwn(partners,who))return false;
  if(shift==='apart' && atHome(n)) {delete n.home;return;}
  if(!shifts.includes(shift))return false;
  n.home={who,shift};
  remember(n,'keys'+who,who);
}
function day(s){
  const r=s.road||{};
  return s.receipts.length+[s.village.windmillFixed,s.westCart.cleared,r.waybill,r.rubbing,r.contract,r.signal,r.pump,r.bell,r.newcomer,s.neighbors?.breadRun,s.neighbors?.pitLamp,s.neighbors?.court?.paid].filter(Boolean).length;
}
export function table(s) {
  const n=s.neighbors;
  if(!atHome(n))return;
  const {who,shift}=n.home;
  const dawn=shift==='morning', clerk=who==='nora', today=day(s);
  const previous=n.suppers?.[who];
  const count=previous?.count||0;
  const last=previous?.day;
  const text=clerk ? [
    '“你的钥匙在窗台。我的呢？”诺拉一抬胳膊，钥匙从地图筒里滑了出来。',
    '“今天有人拿着我画的地图回来了。”她停了一会儿。“来还地图。他找着路了。”',
    '诺拉在桌边添了个墨水瓶。瓶底压着一张纸条，画的是你回家那条近路。',
  ]:[
    '尤安把两只碗推到灯底下。碗沿缺的那一小口，正好搁筷子。',
    '“窑里又歪了一只杯子。”尤安从袖里摸出一只小陶猫。“我给它捏了两只耳朵。”',
    '尤安把掌心摊开，一半是白泥，一半是炭灰。“你猜猜，门帘上的手印算谁的？”',
  ];
  return {who,name:partners[who],hero:s.smith?.gender?'ella':'ryan',dawn,today,count,ready:last!==today,
    choice:last===today?previous.choice:null,
    lastOrder:previous?.order,hadLamp:previous?.lamp,hadCart:previous?.cart,
    line:text[count%text.length],
    shift:dawn?'开炉早饭':'收工晚饭',
    work:clerk?(dawn?'吃完要去登记处开门。':'登记处落了锁，袖口的墨还没干。'):(dawn?'吃过饭还要赶去开窑。':'窑火封好了，今晚不必守夜。')};
}
export function shareTable(s,who,today,choice){
  const meal=table(s);
  if(!meal?.ready || meal.who!==who || meal.today!==today || !['talk','quiet'].includes(choice))return false;
  const n=s.neighbors;
  (n.suppers||={})[who]={day:today,count:meal.count+1,choice,
    order:s.receipts.at(-1)?.orderId,cart:!!n.breadRun,lamp:!!n.pitLamp};
  remember(n,'supper'+who,who);
}

// One signed sale can make for a story. Don't read the full item label
// (raw materials and forge grades) aloud every time the player sits down.
const tales={
  lea:'你比画着，莉雅怎么一手握缰，一手把剑抽出来。',
  bran:'你说起布兰来订剑那天，光是他的嗓门就把芬恩吓了一跳。',
  savin:'你比画了一下，那把纯金仪剑托在手里有多沉。',
  hark:'你拿碗当盾，讲起艾琳头一回试剑。',
  aldric:'你讲起金狮来订剑的事。那张盖着火漆的单子，你翻来覆去看了好几遍。',
  kane:'你说凯恩要的开路剑得用两只手，搁在这张桌上，能占去大半。',
  roland:'你讲起罗兰签收的护车剑，指了指窗外那条商路。',
};
export function mealReply(m,s,choice){
  const clerk=m.who==='nora';
  if(choice==='quiet'){
    return (clerk?'诺拉把最脆的半块留给你，伸手接住掉下来的面包屑。':'尤安把面包掰开。你俩都把大的一半往对面推。')+
      (m.dawn?'门外，第一辆送面粉的车轧过石板。':'窗外换班的脚步一串串过去了。');
  }
  const last=s.receipts.at(-1);
  const sale=tales[last?.buyerId];
  let story=typeof sale==='string'?sale:'你说起头一天找到七号铺的事。';
  if(m.count&&m.lastOrder===last?.orderId){
    if(s.neighbors.pitLamp && !m.hadLamp)story='你比画着灯绳上的那个结。井下值夜的人终于看得清脚边了。';
    else if(s.neighbors.breadRun && !m.hadCart)story='你指着桌上的面包，说起车夫答应给你留的那个座位。';
    else if(s.road?.bell&&m.count%2)story='你在桌边敲了三下。那天钟声刚停，井下就是这么回应的。';
    else story='你捏起筷子，学芬恩第一次替你招呼客人时的样子。';
  }
  return story+(clerk?'诺拉掏出本子，又合上了。“嗐，回到家还想着给人登记。”':'尤安拿筷子学你落锤。“第一下轻，第二下重。对不对？”');
}
