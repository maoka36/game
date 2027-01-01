import { getWorldState as world } from '../../../docs/collab/gemini/world/src/state.js';
import { regularOrder, supplyLeader } from '../../../docs/collab/gemini/world/src/forge-data.js';
import { snd } from '../../forge/sound.js';
import { write } from '../road/progress.js';
import { choose } from './card.js';
import { atHome, household, table, shareTable, mealReply } from './home.js';
import { missingForCourt, signCourt, settleCourt, courtProgress, royalTerms, bridgeStory, mineStory, helpTown } from './charter.js';
import { townInsert } from './table-art.js';
import { playScene } from '../road/echo/play.js';
import { hangLamp } from './lamps.js';

const paper = (title,note,seal='七',leave='收好',art) =>
  choose({title,note,seal,leave,illustration:art,rows:[]});
const fail = () => paper('先把东西搁下吧','没有扣料，也没有结款。检查材料和存档空间后，再来一次。','账');
const art=(scene,detail)=>townInsert(scene,detail,world().settings);

// These are walk-in jobs. A player who misses one at the counter may still
// do it at the bakery or at the lamp by the well.
export async function townVisit(scene) {
  const s=world(), bridge=scene==='breadRun';
  const canMake=bridge||s.neighbors?.lit;
  const stock=s.materials[bridge?'iron':'copper']||0;
  const rows=[['share',bridge?'替他把旧钉敲直':'用灯绳打结，标出高度',
    bridge?'车夫自己修。两颗断钉送你回炉，收轻铁 2。':'不用料，收精钢 1。']];
  if(canMake)rows.unshift(['make',bridge?'给粮车打道新箍':'照着井边的灯罩做铜架',
    (bridge?'用轻铁 1，收 22 金。':'用铜 1，收精钢 2。')+'手头 '+stock+' 份。']);
  const choice=await choose({title:bridge?'面包师 · 旧铆钉':'蒂娅 · 蓝灯挂多高',seal:bridge?'麦':'井',
    note:(bridge?bridgeStory(s):mineStory(s))+(canMake?'':'城里的井灯调好后，也能照样打个灯架。'),
    illustration:bridge?art('bread',{}):null,rows,leave:'下次再帮忙'});
  if(!choice)return;
  if(choice==='make'&&!stock)return paper('还差一份'+(bridge?'轻铁':'铜'),'柜台可以进货。也能回来选不用料的做法。');
  if(!bridge && !await hangLamp(choice==='make'))return;
  if(!helpTown(scene,choice).ok)return fail();
  if(choice==='make')snd.rivet();else snd.accept();
  const made=choice==='make';
  if(bridge){
    const fixed=made?'车栏箍牢了。面包师数出 22 金。':'长钉打回车栏。两截断头回炉，得轻铁 2。';
    const watch=await choose({title:'下趟车，给你留个座',seal:'麦',
      note:fixed+'乔里说：“下回坐前头。后头坐不得，都是热面包。”',
      rows:s.settings.skipAnim?[]:[['watch','看看下一趟车']],leave:'收好'});
    if(watch==='watch')await playScene('bread',world());
    return;
  }
  await paper('鞋尖前一小截光',
    (made?'灯架锁好了，蓝光刚好落在绳结上。精钢 2 份入库。':'蒂娅记下绳结的位置。精钢 1 份入库。')+
      '蒂娅提着灯回了矿上。','井','看看当晚的井口');
  await playScene('lantern',world());
}
export function rankLabel(s) {
  const c=courtProgress(s);
  if(!c)return ['rank','年会 · 长期供货榜',supplyLeader(s)?'街灯第一。查看王室的三路委托。':'街灯领供与王室委托，外援也能联署。'];
  return ['rank','王室 · '+c.terms.name,c.paid?'三路收据已归档。':c.count===3?'三处已签收，领取 '+c.terms.fee+' 金。':'已签收 '+c.count+'/3，查看下一站。'];
}
export function receiptLine(s,id){
  const c=courtProgress(s);
  if(!c||!c.route.some(row=>row.order.orderId===id))return '';
  if(c.count===3)return '三路送齐！到柜台「王室」交回签收簿，另收 '+c.terms.fee+' 金。';
  return '王室已收到 '+c.count+'/3 张回单。下一把给'+regularOrder(s).customer+'。';
}
export async function guildBoard(openTicket){
  const s=world(), c=courtProgress(s);
  if(!c){
    const missing=missingForCourt(s), member=s.neighbors?.guild==='lamp';
    const title=supplyLeader(s)?'街灯 · 长期供货第一':'长期供货榜';
    const status=supplyLeader(s)?'梅芙把榜抄了三份，怕后屋返潮。街灯排在金狮前面了，长期单每把加 12 金。':
      '街灯会员请芬恩记熟客、交完金狮试单后，长期单每把加 12 金。';
    if(missing.length)return paper(title,status+'　王室邀两会共同供剑。还要做的事：'+missing.join('，')+'。','榜');
    if(!s.neighbors.courtSeen)write(state=>{state.neighbors.courtSeen=true;});
    const options=member?['lamp','joint']:['joint'];
    const mode=await choose({title,note:status+'　格雷文捎话：“三路换防的剑，七号铺肯接吗？”'+
      (member?'':'外援可以联署。想由街灯领办，可先去后屋入会。'),seal:'冠',
      rows:options.map(k=>[k,royalTerms[k].name,royalTerms[k].desc]),leave:'暂不接单'});
    if(!mode)return;
    const terms=royalTerms[mode];
    const signed=await choose({title:terms.name+' · 三路换防',seal:'契',note:'从下一张长期单起，连交三把剑给巡防、前哨和商驿。旧单不算，工钱照付，不限时。'+terms.desc,
      rows:[['yes','签下约定','签好后不能改署名。']],leave:'再想想'});
    if(!signed)return;
    if(!signCourt(mode).ok)return fail();
    snd.stamp();
    return guildBoard(openTicket);
  }
  const {terms,route,paid,count}=c;
  const pending=route.find(row=>!row.receipt);
  const list=route.map(({order,receipt})=>order.customer+' '+(receipt?.receiptNo||'待交')).join('　');
  const received=terms.steel?'联署备料 2 份精钢已入库。':'';
  if(paid)return paper('王室 · 三路换防',list+'。'+received+'调度费 '+terms.fee+' 金已入账。梅芙把三枚签印挂到七号铺的会牌下。','冠','合上',art('charter',3));
  const what=await choose({title:terms.name+' · '+count+'/3',seal:'冠',note:list+'。'+received+(pending?'下一把给'+pending.order.customer+'。'+pending.order.spec:'三处都收到了。格雷文把椅子往旁边挪了挪，给梅芙留出签字的地方。'),
    illustration:art('charter',count),rows:pending?[['next','看第 '+pending.serial+' 批长期单']]:[['pay','交回签收簿 · 另收 '+terms.fee+' 金']],leave:'下回再来'});
  if(what==='next')return openTicket('regular');
  if(what!=='pay')return;
  if(!settleCourt().ok)return fail();
  snd.stamp();
  return paper('梅芙的袖口','梅芙用袖口蹭掉手上的印泥。“第一张单，我还得去凑一炉料。你看，这回轮到格雷文替我按着纸了。”　王室另付 '+terms.fee+' 金。三枚签印挂上了铺里的会牌。','冠','回铺里看看');
}

export async function arrangeHome({get,tell,save},who,name){
  const shared=atHome(get());
  if(!shared)await tell(who,who==='nora'?'我想把那卷大地图也带过来。你窗边那张桌子，早上有人用吗？':'要不一起住？我关了窑就来。那只青碗总算不用在路上磕来磕去了。',who==='nora'?'shy':'calm');
  const rows=[['morning','开炉前，留一份早饭'],['evening','收工后，一起吃晚饭']];
  if(shared)rows.push(['apart','恢复各住各的','保留婚约，日后还能再商量。']);
  const shift=await choose({title:shared?'两个人的作息':'和'+name+'一起住',seal:'家',hue:'red',note:'同住七号铺，保留各自的工作。去柜台吃饭，交货或帮完街坊能再聚一回。随时可以分开住。',rows,leave:'维持原样'});
  if(!shift || !save(n=>household(n,who,shift)))return;
  snd.latch();
  await tell(who,shift==='apart'?'好。钥匙我搁窗台上了。得空了来找我，咱们还去河边走走。':
    (shift==='morning'?'那就早上见。':'那就收工见。')+(who==='nora'?'我把钥匙系在笔袋上，绝不会弄丢。':'哪只杯子是你的？我好赶在开窑前，给你添只把手。'),who==='nora'?'grin':'calm');
}
export function supperRow(s){
  const meal=table(s);
  if(meal)return ['home',meal.name+' · '+meal.shift,meal.ready?'窗边摆了两副碗筷。':'吃过了。交货或帮忙后再聚。'];
}
export async function supper(){
  const m=table(world());
  if(!m)return;
  const illustration=art('home',m);
  if(!m.ready)return paper('窗台上的两只碗',m.name+'说，今天'+m.work+'交一把剑，或帮面包师、蒂娅做完活，再回来一起吃饭。','家','合上',illustration);
  const choice=await choose({title:m.name+' · '+m.shift,note:m.line,seal:'家',hue:'red',illustration,rows:[
    ['talk','聊聊今天的事'],['quiet','坐近些，安静吃完']],leave:'等会儿再来'});
  if(!choice)return;
  if(!write(s=>shareTable(s,m.who,m.today,choice)).ok)return fail();
  return paper(choice==='quiet'?'面包还热着':'聊到汤凉了',mealReply(m,world(),choice),
    '家','收拾碗筷',art('home',{...m,choice}));
}
