import { playScene } from './echo/play.js';
import { getWorldState as world } from '../../../docs/collab/gemini/world/src/state.js';
import { illustrate } from './illustrations.js';
import { choose } from '../neighbors/card.js';
import { openBell } from '../bell/index.js';
import { axleCrew } from './rescue.js';
import { openRepair } from './repair.js';
import { finish, terms, nextStop, write } from './progress.js';
import { notice, failed } from './desk.js';
import { snd } from '../../forge/sound.js';

const labels=['','一','二','三','四','五','六','七','八','九','十','尾声','日常'];
const work = (play, step, calm, sleeve, team) => new Promise(resolve => {
  play({step,calm,sleeve,team,name:world().smith.name,onWin:result=>resolve(result || true),onClose:()=>resolve(false)});
});
export const heading = n => n<11 ? '第'+labels[n]+'章' : labels[n];
export function chapterTitle(n,title,calm) {
  const el=document.createElement('section');
  el.className='rd-chapter';
  const a=document.createElement('span'),b=document.createElement('strong'),skip=document.createElement('button');
  a.textContent=heading(n); b.textContent=title; skip.textContent='继续';
  el.append(a,b);
  const [current,,,direction]=nextStop(world());
  if(current===n) {
    const subtitle=document.createElement('small');
    subtitle.textContent=direction;
    el.append(subtitle);
  }
  el.append(skip);
  if(calm)el.classList.add('still');
  document.getElementById('world-app').append(el);
  snd.page();
  return new Promise(done=>{
    const dismiss=()=>{clearTimeout(timer);el.remove();done();};
    const timer=setTimeout(dismiss,calm?1700:2400);
    el.addEventListener('click',dismiss,{once:true}); skip.focus({preventScroll:true});
  });
}
export function createRoute(show, calm) {
  const watch=key=>playScene(key,world(),quiet());
  const insert=key=>canvas=>illustrate(key,canvas,calm||world().settings.reduceFlash||world().settings.skipAnim);
  const quiet=()=>calm||world().settings.reduceFlash||world().settings.skipAnim;
  async function repair(step, material) {
    if(!await work(openRepair,step,quiet(),material))return false;
    const result=finish(step,material || true);
    if(!result.ok){await failed();return false;}
    snd.stamp();return true;
  }
  const act=async (step,body)=>{
    const response=await work(openBell,step,calm);
    if(!response)return;
    if(!finish(step==='cast'?'bell':step,response).ok)return failed();
    snd.stamp();
    return body(response);
  };
  async function mill() {
    const s=world();
    const choices=[];
    if(s.materials.iron>0)choices.push(['iron','补一根铁芯 · 轻铁 1','用旧套先撑过麦季。']);
    if(s.materials.copper>0)choices.push(['copper','做可换铜套 · 铜 1','下回磨损只换外圈。']);
    choices.push(['loan','借村里一根轴销','从 65 金工钱里扣 17 金。']);
    const method=await choose({title:'米拉 · 最后一袋面粉',seal:'麦',note:'米拉正拿锅盖敲栏杆。“风再大也白搭，轴套磨偏了。你看，这边磨得都照得见人。”',rows:choices,leave:'先去看看附近'});
    if(!method || !await repair('mill',method))return;
    await notice('面粉落了米拉一脸','“你笑什么？你眉毛也是白的。”她把头一张饼掰成两半，递来稍大的一块。“这枚铜扣是爹从井下带回来的。背面这只燕子，跟你炉印上那只真像。”','翻到背面','麦');
    await choose({title:'风车溪 · 米拉签收',seal:'印',rows:[],leave:'收好',illustration:insert('token'),note:'你抄下燕羽底下的号码，24·317。'+(world().village.copperButtonPending?'行囊已满，腾出空位再找米拉取铜扣。':'铜扣已经收好。')+
      '精钢 6 份、铜 4 份入库，实收 '+(method==='loan'?48:65)+' 金。'+(world().westCart.cleared?'粮车已过西桥，带蓝线去河湾商驿找罗兰。':world().lea.deliveredItemId?'莉雅说她会在西桥等你。':'白羽的莉雅在七号铺等一把单手剑。')});
  }
  async function cart() {
    const c=world().westCart;
    if(c.cleared||c.ropeCut||show.engine.cartEvent.active)return;
    if(nextStop(world())[0]===3) {
      if(!write((s,r)=>{r.delay=true;(r.seen||=[]).push(4);}).ok)return failed();
      await chapterTitle(4,'西桥第一车麦',calm);
    }
    const engine=show.engine;
    const ready=world().road?.prop;
    const {leaPresent,branPresent}=engine.getPresentEscorts();
    const escort=leaPresent?'莉雅握着缰绳，腰间挂着你给她打的剑。':branPresent?'布兰已经赶到后车。':'离车近一点，靠近狼会自动出手。';
    const team=axleCrew(world(),{leaPresent,branPresent});
    const choice=await choose({title:'西桥 · 先看后轮',seal:'车',hue:'red',
      note:ready?'轮楔还在原处。乔里举起马灯。“人齐了。割开那段湿绳，咱们就走。”':
        '乔里死死拽着马。“后轮缠住了！再退两尺就下河了。”后车有人敲起铜盆，河滩上，两头狼循着麦袋的气味靠近。'+(!world().lea.deliveredItemId?'\n这趟只发一车。想让莉雅用上你的剑，先回铺交白羽单。':team.role!=='lea'?'\n想请莉雅割绳，等她赶到车轴旁。':''),
      rows:ready?[['resume','回到车轴旁割绳','已经备好，不再收料。']]:[
        ['hand','亲手稳轮、辨绳','精钢 1 份做薄楔。'+(team.role==='smith'?'趁后队敲盆赶狼，稳住车轮。':'替'+team.name+'腾出手来割绳。')],
        ['escort','去后车拦狼，不耗料',escort],
        ['prop','请护卫拦狼，合力垫轮','轻铁 2 份做轮楔，护卫收 18 金。你来割绳。']],
      leave:'先撤到路边'});
    if(choice==='escort')return 'native';
    if(!choice)return;
    const near=()=>Math.hypot(engine.playerPos.x-(c.cartX-24),engine.playerPos.y-(c.cartY+6))<=64;
    if(!near())return notice('离车轴还有几步','靠近粮车左边的后轮再动手。','走近一点','车');
    if(!ready){
      if(choice==='hand'){
        if(world().materials.steel<1)return notice('薄楔得用精钢','还差 1 份。可以改用厚铁楔请人帮忙，也能直接去后车拦狼。');
        if(!await work(openRepair,'axle',quiet(),null,team))return;
        if(!finish('prop','hand').ok)return failed();
      }else{
        if(world().materials.iron<2||world().gold<18)return notice('还缺人手或材料','带上轻铁 2 份和 18 金，或者直接去后车拦狼。');
        if(!finish('prop',true).ok)return failed();
      }
    }
    // A saved receipt can resume without a second charge. Do not give a
    // companion credit unless still beside the axle at the moment of the cut.
    const hand=world().road.prop==='hand';
    const role=hand&&!ready?team.role:'smith';
    if(!engine.cutCartRope(role,{requireProximity:true}))return notice('车轮还没松开','轮楔留在原处。走到左轮旁，回来继续，不会再收费。');
    await watch('axle');
    return choose({title:'乔里 · 粮袋上的蓝线',seal:'车',rows:[],leave:'放行',illustration:insert('axle'),
      note:(role==='lea'?'莉雅的护手磕松了。回铺后记得替她修。\n':'')+
        '蓝线是从里面挑开的。'+(world().village.windmillFixed?'带着线头过西桥，去河湾商驿找给粮袋缝边的罗兰。':'收好线头。麦子运到了也得磨成粉，先去风车溪找米拉。')});
  }
  async function waybill(){
    const how=await choose({title:'罗兰 · 长桌多了一把椅子',seal:'驿',illustration:insert('waybill'),
      note:'你把乔里从空粮袋上解下的蓝线放到长桌上。罗兰凑近看了一眼。“这线是我缝的。你看，这头特意留了活结……等会儿，北边又要空车？”他翻出昨夜的货单。',
      rows:[['stamp','看回程戳','车辙这么浅，装了多少麦？'],['lamp','把单子对着灯','纸背透出几笔铅字。'],['trade','先看看商驿的货物']]});
    if(!how)return;
    if(how==='trade')return 'native';
    if(!finish('waybill',how).ok)return failed();
    await notice('空车回执',(how==='stamp'?'北上时盖的是空载戳。罗兰把纸翻过来。':'透过灯火，罗兰认出井下的字迹。')+'“多带灯油，井里还有人。”他包好两份秘银递过来。“过西桥回南岸，再走东木桥。矿营左巷有盏蓝灯。”','记下井口','驿');
  }
  async function mine(){
    const mode=await choose({title:'贝克 · 井下还亮着一盏灯',seal:'矿',hue:'blue',note:'蒂娅敲了三下栏杆。井下只回了两声。机修长贝克摘下护目镜。“吊车的导轮裂了。别动主轴，下面还有人。”',rows:[
      ['mithril','用一份秘银减轻导轮','自己试制，矿营送 6 份精钢。'],['borrow','借贝克的样件，照着装','分给贝克一半，收 3 份精钢。'],['ore','先采左巷的矿']]});
    if(mode==='ore')return 'native';
    if(mode==='mithril'&&!world().materials.mithril)return notice('秘银不够','可以借样件，主轴不用拆。');
    if(!mode||!await repair('rubbing',mode))return;
    await watch('cage');
    await choose({title:'第三声从井口传来',seal:'印',rows:[],leave:'带拓印回金狮',illustration:insert('cage'),hue:'blue',
      note:'车夫敲了第三声。蓝线还缝在粮袋做的担架上。\n蒂娅指着拓纸。“317 是井号。旧名册第 24 行，正是米拉她爹。格雷文管着钟楼的旧图，带去给他比一比。”\n矿运恢复。精钢 '+(mode==='borrow'?3:6)+' 份入库，往后进货每份少 1 金。'});
  }
  async function contract(){
    const s=world();
    const opts=Object.entries(terms).filter(([k])=>k!=='lamp'||s.neighbors?.guild).map(([key,[name,desc]])=>[key,name,desc]);
    await watch('contract');
    const ask=await choose({title:'四十七个名字',seal:'钟',illustration:insert('contract'),hue:'blue',
      note:'三年前，老掌柜用钟舌做救生轴，救出四十七个人。后来他去北境找新料，再没回来。\n警钟停了，一直靠北境火灯报险。可这三夜一声回铃都没有。轴得留在井里，得另铸钟舌。谁来出料？',
      rows:opts,leave:'先去和街灯谈谈'});
    if(!ask)return;
    if(ask==='lamp'&&s.gold<30)return notice('还差 '+(30-s.gold)+' 金','街灯领单要垫付 30 金。你可以回铺交单，也能改请金狮或商驿帮忙。');
    if(!finish('contract',ask).ok)return failed();
    await notice('三年和三夜','格雷文签下合约。“三年前钟就停了。这三夜，我连北边有没有人值守都不敢肯定。老掌柜捎信回来时，跑腿的是凯恩。走东木桥，沿山脊往北，去前哨找他。”','收好合约','契');
  }
  async function fort(){
    const r=world().road;
    if(!r?.contract||r.pump)return 'native';
    const what=await choose({title:'凯恩 · 灰烬前哨',seal:'灯',note:r.signal?'索道对岸的泵房里传来三声敲击。':'凯恩递来值夜簿。“我每晚都点灯，等了三夜，没一声回铃。”簿上空了三格，往泵房送饭的桶却天天空着回来。',rows:[[r.signal?'pump':'signal',r.signal?'接回索道，给水泵降温':'挑两份补给，接回应答铃'],['rest','先在篝火边休息']]});
    if(what==='rest')return 'native';
    if(!what)return;
    if(what==='signal')return act(what,()=>notice('失踪的那一页','回敲的节奏和旧手记上的锤点一模一样。信筒滚到脚边，里面包着三块试样，陨铁、星银和赤晶。有人还守在泵房里。','再去火灯旁','灯'));
    return act(what,async()=>{
      await watch('pump');
      await notice('索道那头的回信','吊篮里的人右手缠着布，左手还攥着扳手。他认出了你的燕羽印。“七号铺……还开着？”凯恩一把扶住他。“老掌柜，你让我们好找！”\n“索道断了，泵房离不开人。”他摊开手，掌心是裂开的试样。“接缝太硬。试试把便宜料放回去。”','带样件回七号铺','信');
    });
  }
  async function cast(){
    const what=await choose({title:'最后一炉',seal:'炉',hue:'red',note:'井下的绞盘不能停。米拉、贝克和凯恩都到了听声的位置。先试小样，再敲下自己的名字。',rows:[['bell','为王都铸新钟舌','王室供试料，失败可重熔。'],['blade','先打自己的剑']]});
    if(what==='blade')return 'workshop';
    if(!what)return;
    return act('cast',async result=>{
      const s=world();
      await watch('bell');
      await choose({title:'第四格有人签字了',seal:'钟',illustration:insert('bell'),rows:[],leave:'看记名碑',
        note:'钟声越过山口。米拉放下锅盖，西桥的车夫抬了抬帽檐。井下传来三声回敲，绞盘还在转。凯恩在第四格写上了名字。'});
      const escort={lea:'莉雅',smith:s.smith.name,bran:'布兰'}[s.westCart.escortActual] || '护车人';
      await notice('晨曦王都 · 记名碑','护送首车的'+escort+'，守住绞盘的贝克，回铃的凯恩。'+s.road.signature+'和旧掌柜把两枚炉印留在一起。'+result.joint+'，共试样 '+result.attempts+' 次。'+terms[s.road.contract][0]+'，结款 '+terms[s.road.contract][3]+' 金。','开门营业','印');
    });
  }
  async function recruit(){
    const s=world(), n=s.neighbors||{};
    const first = s.westCart.escortActual==='lea'&&s.lea.deliveredItemId===s.westCart.escortWeaponId?'莉雅把西桥用过的那把剑搁到柜台。“老样子，帮我磨一下。”':s.westCart.escortActual==='bran'?'布兰把跑车时用过的重剑放下。“帮我换个柄。这回，皮子我自己带了。”':'米拉拿来一只磨薄的轴套。“照这个，再做两只？”';
    await watch('box');
    const choice=await choose({title:'今天也照常营业',seal:'七',illustration:insert('box'),note:first+'一个新人站在门口。跟你刚来时一样，他只有一把试样，没有交过货。',
      rows:[['teach','拉开凳子，先试一柄','七号铺出两份轻铁，'+(n.finn?'芬恩陪他试刀。':'你亲自带他试刀。')],['introduce','陪他去街灯','带着自己的签名，让他有个说话的机会。']],leave:'改天再谈'});
    if(!choice)return;
    if(choice==='teach'&&s.materials.iron<2)return notice('先给他备好料','炉边进两份轻铁，再让新人试刀。');
    if(!finish('newcomer',choice).ok)return failed();
    const top=n.guild==='lamp'&&n.finn&&s.social.smallGuild.bigGuildCoopDone;
    await notice('七号铺还开着', (choice==='teach'?'“一柄，赔得起。要试吗？”这次，门口的人抬起了头。':'梅芙在那叠试单里抽出一张。“先做一把，料我出。”')+
      (top?'年会的长期供货榜上，街灯第一次排到了金狮前面。':'街灯后屋的长桌又添了一张凳子。')+' 城门和炉火都照常开放。','继续经营','七');
  }
  return { mill,cart,waybill,mine,contract,fort,cast,recruit,repair,insert };
}
