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
  const count=n.suppers?.[who]?.count||0;
  const last=n.suppers?.[who]?.day;
  const text=clerk ? [
    '“你的钥匙在窗台。我的呢？”诺拉一抬胳膊，钥匙从地图筒里滑了出来。',
    '“今天有人拿着我画的地图回来了。”她停了一会儿。“来还地图。他找着路了。”',
    '诺拉在桌边添了个墨水瓶。瓶底压着一张纸条，画的是你回家那条近路。',
  ]:[
    '尤安把两只碗推到灯底下。碗沿缺的那一小口，正好搁筷子。',
    '“窑里又歪了一只杯子。”尤安从袖里摸出一只小陶猫。“我给它捏了两只耳朵。”',
    '尤安把掌心摊开，一半是白泥，一半是炭灰。“你猜猜，门帘上的手印算谁的？”',
  ];
  return {who,name:partners[who],dawn,today,count,ready:last!==today,
    line:text[count%text.length],
    shift:dawn?'开炉早饭':'收工晚饭',
    work:clerk?(dawn?'吃完要去登记处开门。':'登记处落了锁，袖口的墨还没干。'):(dawn?'吃过饭还要赶去开窑。':'窑火封好了，今晚不必守夜。')};
}
export function shareTable(s,who,today,choice){
  const meal=table(s);
  if(!meal?.ready || meal.who!==who || meal.today!==today || !['talk','quiet'].includes(choice))return false;
  const n=s.neighbors;
  (n.suppers||={})[who]={day:today,count:meal.count+1,choice};
  remember(n,'supper'+who,who);
}
