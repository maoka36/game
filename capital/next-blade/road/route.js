import { getWorldState as world } from '../../../docs/collab/gemini/world/src/state.js';
import { illustrate } from './illustrations.js';
import { choose } from '../neighbors/card.js';
import { openBell } from '../bell/index.js';
import { openRepair } from './repair.js';
import { finish, terms, nextStop, write } from './progress.js';
import { notice, failed } from './desk.js';
import { snd } from '../../forge/sound.js';

const labels=['','一','二','三','四','五','六','七','八','九','十','尾声','日常'];
const work = (play, step, calm, sleeve) => new Promise(resolve => {
  play({step,calm,sleeve,name:world().smith.name,onWin:result=>resolve(result || true),onClose:()=>resolve(false)});
});
export const heading = n => n<11 ? '第'+labels[n]+'章' : labels[n];
export function chapterTitle(n,title,calm) {
  const el=document.createElement('section');
  el.className='rd-chapter';
  const a=document.createElement('span'),b=document.createElement('strong'),skip=document.createElement('button');
  a.textContent=heading(n); b.textContent=title; skip.textContent='继续';
  el.append(a,b,skip);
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
  const insert=key=>canvas=>illustrate(key,canvas,calm||world().settings.reduceFlash||world().settings.skipAnim);
  async function repair(step, material) {
    if(!await work(openRepair,step,calm,material))return false;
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
    await notice('风车溪 · 米拉签收','燕羽底下有一串号码。'+(world().village.copperButtonPending?'行囊已满，腾出空位再找米拉取铜扣。':'铜扣已经收好。')+
      '精钢 6 份、铜 4 份入库，实收 '+(method==='loan'?48:65)+' 金。'+(world().lea.deliveredItemId?'莉雅说她会在西桥等你。':'白羽的莉雅在七号铺等一把单手剑。'),'收好','印');
  }
  async function cart() {
    const c=world().westCart;
    if(c.cleared||c.ropeCut||show.engine.cartEvent.active)return;
    if(nextStop(world())[0]===3) {
      if(!write((s,r)=>{r.delay=true;(r.seen||=[]).push(4);}).ok)return failed();
      await chapterTitle(4,'西桥第一车麦',calm);
    }
    const choice=await choose({title:'西桥 · 先看后轮',seal:'车',hue:'red',
      note:'“别推！湿绳缠上车轴了。”乔里抱着一根断木，后车已经开始往河边滑。北面几道回程的车辙，浅得像空车。',
      rows:[['escort','去后车拦狼','可与已经赶到的同伴一起护车。'],['prop','让车夫牵马，自己垫住后轮','在轴边用轻铁 2 份做轮楔，交出 18 金雇护卫挡狼。']],leave:'先撤到路边'});
    if(choice==='escort')return 'native';
    if(choice!=='prop')return;
    const engine=show.engine;
    if(Math.hypot(engine.playerPos.x-(c.cartX-24),engine.playerPos.y-(c.cartY+6))>64)return notice('离车轴还有几步','靠近粮车左边的后轮再动手。','走近一点','车');
    if(!world().road?.prop&&!finish('prop',true).ok)return notice('还缺人手或材料','带上轻铁 2 份和 18 金，或者直接和护卫迎战。');
    if(!engine.cutCartRope('smith',{requireProximity:true}))return notice('车轮还没松开','轮楔留在原处。走到左轮旁，回来继续，不会再收费。');
    return notice('车轮动了','护卫替你守住后车，你割开轴上的湿绳。乔里从空粮袋上扯下一截蓝线，让你带去河湾商驿找罗兰。','放行','车');
  }
  async function waybill(){
    const how=await choose({title:'罗兰 · 长桌多了一把椅子',seal:'驿',illustration:insert('waybill'),
      note:'“街灯的长桌添了块板，还是少张椅子。听说格雷文跟布兰分坐一袋面粉。”罗兰挑起空粮袋上的蓝线，翻出一摞货单。“先看哪一面？”',
      rows:[['stamp','看回程戳','车辙这么浅，装了多少麦？'],['lamp','把单子对着灯','纸背透出几笔铅字。'],['trade','先看看商驿的货物']]});
    if(!how)return;
    if(how==='trade')return 'native';
    if(!finish('waybill',how).ok)return failed();
    await notice('空车回执',(how==='stamp'?'北上时盖的是空载戳。罗兰把纸翻过来。':'透过灯火，罗兰认出井下的字迹。')+'“多带灯油，井里还有人。”他包好两份秘银递过来。“过西桥回南岸，再走东木桥。矿营左巷有盏蓝灯。”','记下井口','驿');
  }
  async function mine(){
    const mode=await choose({title:'贝克 · 井下还亮着一盏灯',seal:'矿',hue:'blue',note:'“主轴还吊着人。换它，下面的人就上不来了。”蒂娅点亮蓝灯。矿车的导轮边，露出半截熟悉的粮袋绳结。',rows:[
      ['mithril','用一份秘银减轻导轮','自己试制，矿营送 6 份精钢。'],['borrow','借贝克的样件，照着装','分给贝克一半，收 3 份精钢。'],['ore','先采左巷的矿']]});
    if(mode==='ore')return 'native';
    if(mode==='mithril'&&!world().materials.mithril)return notice('秘银不够','可以借样件，主轴不用拆。');
    if(!mode||!await repair('rubbing',mode))return;
    await notice('第三声从井口传了回来','绞盘动了。工人抬上来一副担架，布面是割开的粮袋，担架杆是车辕。蒂娅擦去纸上的煤灰，钟楼的旧编号露了出来，末三位跟米拉的铜扣一样。“拿给格雷文看。三年前的借据在他那儿。”','带拓印回金狮','印');
  }
  async function contract(){
    const s=world();
    const opts=Object.entries(terms).filter(([k])=>k!=='lamp'||s.neighbors?.guild).map(([key,[name,desc]])=>[key,name,desc]);
    const ask=await choose({title:'四十七个名字',seal:'钟',illustration:insert('contract'),hue:'blue',
      note:'格雷文把拓印叠上钟楼旧图。“三年前矿井塌了。七号铺的老掌柜把警钟的钟舌锻成了这根救生轴。我数着绞盘上来的人，四十七个。他去北境找新料，再没回来。你能让钟再响一次，把这根轴留给他们吗？”',
      rows:opts,leave:'先去和街灯谈谈'});
    if(!ask)return;
    if(ask==='lamp'&&s.gold<30)return notice('还差 '+(30-s.gold)+' 金','街灯领单要垫付 30 金。你可以回铺交单，也能改请金狮或商驿帮忙。');
    if(!finish('contract',ask).ok)return failed();
    await notice('三年和三夜','“钟停了三年，北边的火灯却是三夜前才断的。”格雷文在你选的合约上签了名。“老掌柜最后一封信是凯恩捎来的。走东木桥，沿山脊往北，去前哨找他。”','收好合约','契');
  }
  async function fort(){
    const r=world().road;
    if(!r?.contract||r.pump)return 'native';
    const what=await choose({title:'凯恩 · 灰烬前哨',seal:'灯',note:r.signal?'索道对岸的泵房里传来三声敲击。':'值夜簿空了三格。送饭的桶却天天空着回来。',rows:[[r.signal?'pump':'signal',r.signal?'接回索道，给水泵降温':'挑两份补给，接回应答铃'],['rest','先在篝火边休息']]});
    if(what==='rest')return 'native';
    if(!what)return;
    if(what==='signal')return act(what,()=>notice('失踪的那一页','回敲的节奏和旧手记上的锤点一模一样。信筒滚到脚边，里面包着三块试样，陨铁、星银和赤晶。有人还守在泵房里。','再去火灯旁','灯'));
    return act(what,()=>notice('索道那头的回信','吊篮里的人右手缠着布，左手还攥着扳手。他认出了你的燕羽印。“七号铺……还开着？”凯恩一把扶住他。“老掌柜，你让我们好找！”\n“索道断了，泵房离不开人。”他摊开手，掌心是裂开的试样。“接缝太硬。试试把便宜料放回去。”','带样件回七号铺','信'));
  }
  async function cast(){
    const what=await choose({title:'最后一炉',seal:'炉',hue:'red',note:'井下的绞盘不能停。米拉、贝克和凯恩都到了听声的位置。先试小样，再敲下自己的名字。',rows:[['bell','为王都铸新钟舌','王室供试料，失败可重熔。'],['blade','先打自己的剑']]});
    if(what==='blade')return 'workshop';
    if(!what)return;
    return act('cast',async result=>{
      const s=world();
      await choose({title:'第四格有人签字了',seal:'钟',illustration:insert('bell'),rows:[],leave:'看记名碑',
        note:'钟声越过山口。米拉放下锅盖，西桥的车夫抬了抬帽檐。井下传来三声回敲，绞盘还在转。凯恩在第四格写上了名字。'});
      const escort={lea:'莉雅',smith:s.smith.name,bran:'布兰'}[s.westCart.escortActual] || '护车人';
      await notice('晨曦王都 · 记名碑','护送首车的'+escort+'，守住绞盘的贝克，回铃的凯恩。'+s.road.signature+'和旧掌柜把两枚炉印留在一起。'+result.joint+'，共试样 '+result.attempts+' 次。'+terms[s.road.contract][0]+'，结款 '+terms[s.road.contract][3]+' 金。','开门营业','印');
    });
  }
  async function recruit(){
    const s=world(), n=s.neighbors||{};
    const first = s.westCart.escortActual==='lea'&&s.lea.deliveredItemId===s.westCart.escortWeaponId?'莉雅把西桥用过的那把剑搁到柜台。“老样子，帮我磨一下。”':s.westCart.escortActual==='bran'?'布兰把跑车时用过的重剑放下。“帮我换个柄。这回，皮子我自己带了。”':'米拉拿来一只磨薄的轴套。“照这个，再做两只？”';
    const choice=await choose({title:'今天也照常营业',seal:'七',illustration:insert('box'),note:first+'门外有个新人，箱里只有一把试样。你问谁替他作保，他低下了头。',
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
