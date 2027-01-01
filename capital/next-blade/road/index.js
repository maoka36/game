import { townInsert } from '../neighbors/table-art.js';
import { lampRecord } from '../neighbors/lamps.js';
import { keepsakePage } from '../neighbors/swallow.js';
import { playScene } from './echo/play.js';
import { fragments } from './echo/script.js';
import { shelters, smithNotes } from './shelter.js';
import { beside, canSew } from './camps.js';
import { beginRound, needsRound } from './errands.js';
import { meet, consult } from './wayside.js';
import { fieldTarget, roadGuide, restoreTrail } from './guide.js';
import { getWorldState as world } from '../../../docs/collab/gemini/world/src/state.js';
import { mountApprenticeOverlay } from '../../../docs/collab/gemini/world/src/apprentice-overlay.js';
import { mountWestBridgeOverlay } from '../../../docs/collab/gemini/world/src/west-bridge-overlay.js';
import { mountMineNodeOverlay, mountRiverpostOverlay, mountAshFortOverlay } from '../../../docs/collab/gemini/world/src/explore-overlays.js';
import { createNeighborhood } from '../neighbors/index.js';
import { choose } from '../neighbors/card.js';
import { openWorkshop } from '../workshop/index.js';
import { snd } from '../../forge/sound.js';
import { nextStop, write, onBench, guardJob, newGuest, introduceLea, convoyStarted } from './progress.js';
import { desk, ticket, supply, notice } from './desk.js';
import { pages } from './memories.js';
import { createRoute, chapterTitle, heading } from './route.js';
import style from './road.css?inline';

export function createRoad(show,{A,calm,summary,setGoal}) {
  document.head.append(Object.assign(document.createElement('style'),{textContent:style}));
  const active=()=>world().nextBlade==='roam';
  const get=()=>({...world().neighbors, delivered: !!world().lea.deliveredItemId});
  async function introduce(){
    if(!newGuest(world()))return;
    if(!introduceLea().ok){
      show.engine.onToast?.('来客没记进手记。看看存储空间，再试一次。',3200);
      return false;
    }
    await playScene('reins',world(),calm);
  }
  const neighbors=createNeighborhood(show,{A,get,introduce,
    commit:fn=>write((s)=>{
      if(fn(s.neighbors,s)===false)return false;
      if(s.neighbors.lea)s.lea.orderAccepted=true;
    }).ok,
    onDelivery:()=>run(()=>ticket('whiteFeather')),
  });
  const route=createRoute(show,calm);
  const fires=shelters(show,calm);
  const visit=()=>get().lea?ticket('whiteFeather'):neighbors.visitLea();
  const workshop=()=>new Promise(resolve=>openWorkshop({
    order:onBench(world()),onClose:()=>{show.engine.syncEquippedStats();resolve();}
  }));
  function native(mount,...params){
    return new Promise(resolve=>{
      const el=document.getElementById('overlay-layer');
      const close=()=>{el.hidden=true;el.replaceChildren();resolve();};
      mount(el,...params,{onToast:text=>show.engine.onToast?.(text),onClose:close});
    });
  }
  const apprentice=()=>native(mountApprenticeOverlay);
  async function journal(){
    const s=world(), stop=nextStop(s), [ch,title,place,info]=stop;
    const line=heading(ch)+' · '+title;
    const main=roadGuide(s,stop,show.engine.nearby);
    const outdoors=['overworld','mine'].includes(s.location.area);
    const pin=s.map.targetLandmark;
    const restore=main && outdoors && (!pin?.road || pin.id!==fieldTarget(place).id);
    const note=main ? [line,main.step,main.reason,main.route].join('\n') : line+'　'+info;
    const answer=await choose({title:'铁匠手记 · '+s.guild.rank+' 级',seal:'记',note,rows:[
      ...(s.road?.flask&&outdoors?[['soup','喝汤 · 体力 +360','现在 '+s.smith.hp+' / '+show.engine.sim.leader.maxHp+'，一壶够喝一次。']]:[]),
      ...(restore&&!s.road?.city ? [['map','重新指向主线','替换地图标记，保留已经接下的委托。']] : []),
      ...(ch===3 ? [['delay','先去西桥','白羽单稍后还能接。想让莉雅用新剑护车，先交剑再过桥。']]:[]),
      [s.road?.city ? 'map' : 'track', s.road?.city ? '改跟主线走' : '改跟街坊走', s.road?.city ? info : neighbors.hint()],
      ...(s.road?.round ? [['wayside','沿路见闻','听听这趟的消息，在野外指路。']] : []),
      ...(s.village.windmillFixed ? [['camp',canSew(s)?'火边的防具图样':'原野上的四堆火','看沿途的歇脚处和当地人的手艺。']] : []),
      ...(s.forge.discoveredPatterns.length || s.workshop?.recipes?.length ? [['blades','我的剑谱','看初铸、用剑人和私方。']] : []),
      ['city', '城里的人', '查公会身份、来往和约定。'],
      ['pay','炉印与收据',s.receipts.length+' 笔交剑，手头 '+s.gold+' 金。'],
      ['past','做过的事',s.westCart.cleared?'重看沿途的故事，查通车和签约记录。':'看留下的痕迹与通车记录。'],
    ],leave:'合上'});
    if(!answer)return;
    if(answer==='soup')return fires.sip();
    if(answer==='camp')return fires.book(false);
    if(answer==='blades')return smithNotes(s);
    if(answer==='wayside')return consult(show.engine);
    if(answer==='pay'){
      const rows=s.receipts.slice().reverse().map((r,i)=>[String(i),r.buyerName+'　'+r.receiptNo,'实收 '+r.paidGold+' 金 · '+r.itemLabel]);
      const picked=await choose({title:'交剑存根',note:'结算只记实际到手的工钱。',rows,seal:'账',leave:'合上'});
      if(picked!==null){
        const receipt=s.receipts[s.receipts.length-1-Number(picked)], blade=s.items[receipt.itemId];
        if(blade)await notice(receipt.itemLabel,receipt.makerMark+' · 重 '+blade.weight+' · 锋利度 '+blade.sharpness+' · 韧性 '+blade.toughness+'。'+
          '货款 '+(receipt.grossTotal??receipt.paidGold)+'，扣客料 '+(receipt.suppliedMaterialCost||0)+'，抵订金 '+(receipt.depositDeducted||0)+'，实收 '+receipt.paidGold+' 金。','合上','账');
      }
    }
    if(answer==='city'){
      const n=get();
      await notice('街灯与街坊', (n.guild==='lamp'?'街灯会员。':n.guild==='ally'?'街灯外援。':'请柬还在，去后屋答复梅芙。')+
        neighbors.notes().join('　')+'　'+neighbors.hint(),'合上','灯');
    }
    if(answer==='past'){
      const memories=pages(s);
      for(;;){
        const pick=await choose({title:'走过的路',note:info,seal:'录',leave:'合上',
          rows:memories.map(({seal,title,place})=>[seal,title,place])});
        if(!pick)break;
        const {seal,title,place,text,art,gift}=memories.find(entry=>entry.seal===pick);
        const action=await choose({title,seal,note:place+'\n'+text,
          rows:fragments[art]?[['watch','重看 · '+fragments[art].title,'只看这一段，不重新交货或结账。']]:[],
          leave:'回到手记',illustration:gift?keepsakePage(gift):
            art==='reins'?null:art==='bread'?townInsert('bread',{choice:s.neighbors.breadRun},s.settings):
            art==='lantern'?lampRecord(s.neighbors.pitLamp==='make'):art?route.insert(art):null});
        if(action==='watch')await playScene(art,s,calm,true);
      }
    }
    if(answer==='track') {
      write((st,r)=>{r.city=true;r.pointed=null;});
      return;
    }
    if(answer==='map' || answer==='delay'){
      const result=write((st,r)=>{
        if(answer==='delay')r.delay=true;
        restoreTrail(st,r,nextStop(st)[2]);
      });
      if(result.ok)show.engine.onToast?.(nextStop(world())[3],3400);
      else await notice('指路没记下来','地图还留着原来的标记。看看存储空间，再试一次。');
    }
  }
  const handlers={
    forge:async()=>{
      if(world().road?.pump&&!world().road?.bell&&await route.cast()!=='workshop')return;
      await workshop();
    },
    counter:()=>desk({visit,apprentice,replay:()=> 'summary',recruit:route.recruit,repair:()=>route.repair('repair'),journal}),
    supply, journal, visit,
    gate:async()=>{
      if(!world().road?.gate&&!world().village.windmillFixed){
        const go=await choose({title:'北门外的麦穗',note:'面包师傅抱着一只空面袋。“风车停了。你要是去溪村，帮米拉瞧一眼轴套。”出门往右上方走。野外可以拔剑，走近敌人自动出招。',
          rows:[['go','推开北门','沿路走，打开地图选地标。随时能原路回城。']],leave:'留在城里',seal:'麦'});
        if(!go||!write((s,r)=>{r.gate=true;}).ok)return;
      }
      show.enter('overworld',1100,2990);
    },
    mill:route.mill,contract:route.contract,
    cart:async()=>{if(await route.cart()==='native')await native(mountWestBridgeOverlay,show.engine);},
    waybill:async()=>{if(await route.waybill()==='native')await native(mountRiverpostOverlay,show.engine);},
    mine:async()=>{if(await route.mine()==='native')await native(mountMineNodeOverlay,show.engine,'left');},
    fort:async()=>{if(await route.fort()==='native')await native(mountAshFortOverlay,show.engine);},
    brace:async()=>{
      const want=await choose({title:'艾琳的袖口',note:'“狼牙穿透这里了。”她屈起手臂。“要是整片加厚，我连盾都举不起来。”',seal:'盾',
        rows:[['yes','留出肘缝 · 轻铁 2','给她补护臂，照样做一副自用，防御提高 4。'],['talk','先聊聊街灯的事']],leave:'下次再补'});
      if(want==='talk')return 'eileen';
      if(want==='yes'&&world().materials.iron<2)return notice('要两份轻铁','回铺进料，或出门采料。不会扣掉你手上这份。');
      if(want==='yes'&&await route.repair('brace'))await notice('护臂做成了','艾琳试着转了转胳膊。“这回能弯到这儿。”行囊里能查看你的护臂。');
    },
  };
  let busy=false;
  async function run(fn){
    if(busy||show.locked||show.held)return;
    show.held=busy=true;
    let result;
    try{result=await fn();}
    catch(error){console.error(error);show.engine.onToast?.('手记留在原处，稍后可以重试。');}
    finally{show.held=busy=false;}
    if(result==='summary')summary();
    if(result==='eileen')neighbors.interact({id:'npc-eileen-patrol',action:'neighbors-talk'});
  }
  function offer(q){
    if(!active())return;
    const s=world(),r=s.road||{},act=(label,key)=>({...q,label,action:'road-'+key});
    if(q.action==='road-errand')return q;
    if(q.id==='shop-anvil')return act(r.pump&&!r.bell?'最后一炉 · 试铸钟舌':'开炉 · 配料与剑架','forge');
    if(q.id==='shop-counter')return act(r.bell&&!r.newcomer?'门口 · 抱箱的新人':guardJob()?'莉雅 · 修护手':!s.lea.deliveredItemId?'柜台 · 看单与交剑':'柜台 · 委托与进货','counter');
    if(q.id==='shop-hearth')return act('炉边进货','supply');
    if(q.action==='go-north')return act(s.village.windmillFixed?'出北门 · 去原野':'出北门 · 往风车溪','gate');
    if(q.id==='windmillMira'&&!s.village.windmillFixed)return act('米拉 · 风车停了','mill');
    if(q.id==='westCart'&&!s.westCart.cleared&&!s.westCart.ropeCut&&!show.engine.cartEvent.active)return act('西桥 · 后轮缠住了','cart');
    if(q.id==='riverpost'&&s.westCart.cleared&&s.village.windmillFixed&&!r.waybill)return act('罗兰 · 空车账','waybill');
    if(q.id==='mine-vein-left'&&r.waybill&&!r.rubbing)return act('沿蓝灯找贝克','mine');
    if(q.id==='greven'&&r.rubbing&&!r.contract)return act('格雷文 · 比对拓印','contract');
    if(q.id==='ashfortSupply'&&r.contract&&!r.pump)return act(r.signal?'修泵 · 接回吊篮':'凯恩 · 回声铃','fort');
    if(q.id==='npc-eileen-patrol'&&s.westCart.cleared&&!s.social.guardBracer.done)return act('艾琳 · 破了的袖口','brace');
    if(q.id==='npc-lea-world'||q.id==='npc-bran-world')return q;
    return neighbors.offer(q);
  }
  function interact(q){
    if(!active())return false;
    if(q.action==='road-soup'){run(fires.sip);return true;}
    if(q.action==='road-camp'){run(()=>fires.settle(q.camp));return true;}
    if(q.action==='road-outfit'){run(()=>fires.book(true));return true;}
    if(q.action==='road-errand'){run(()=>meet(q,show.engine));return true;}
    if(neighbors.interact(q))return true;
    if(!q.action?.startsWith('road-'))return false;
    const fn=handlers[q.action.slice(5)];
    if(!fn)return false;
    run(fn);return true;
  }
  const goal=()=>{
    const s=world(),stop=nextStop(s),[n,title,place]=stop;
    const outdoors=['overworld','mine'].includes(s.location.area);
    if(s.road?.city)return {tag:'街坊 · '+(neighbors.landmark()==='shop'?'七号铺':'王都往来'),hint:outdoors?'往南回王都，再打开城里地图。':neighbors.hint(),landmark:neighbors.landmark()};
    if(!place)return {tag:'七号铺 · 日常',hint:neighbors.hint(),landmark:neighbors.landmark()};
    const main=roadGuide(s,stop,show.engine.nearby);
    if (s.location.area==='overworld' && !s.map.targetLandmark?.road && !main.step.startsWith('点'))
      main.step='点任务签恢复主线指引';
    return {tag:heading(n)+' · '+title,...main};
  };
  // Battle and wedge repair are two ways to free the same cart. The latter
  // owns its own close-up, while combat completes in the live map update.
  let welcomed=false;
  let last=0,retryAfter=0,combatCutShown=false;
  function update(){
    if(!active()||show.locked||show.held)return;
    const s=world(),[n,title,place]=nextStop(s);
    if(s.location.area==='overworld'){
      if(!combatCutShown && !s.road?.combatCutSeen && !s.road?.prop && s.westCart.ropeCut && !s.westCart.cleared) {
        combatCutShown=true;
        return run(async()=>{
          await playScene('axle',s,calm);
          write((_,r)=>{r.combatCutSeen=true;});
        });
      }
      if(needsRound(s) && performance.now()>=retryAfter){
        if(!beginRound().ok)retryAfter=performance.now()+5000;
        else if(!s.road?.round?.previous?.length)show.engine.onToast?.('路上有新消息，翻开手记看「沿路见闻」。',2600);
      }
      const dest=fieldTarget(s.road?.city ? null : place);
      const pin=s.map.targetLandmark;
      if((s.road?.pointed!==dest.id || (pin?.road && pin.id!==dest.id)) && performance.now()>=retryAfter){
        const saved=write((w,r)=>{
          r.pointed=dest.id;
          if(!pin || pin.road)w.map.targetLandmark={...dest,road:true};
        });
        if(!saved.ok)retryAfter=performance.now()+5000;
      }
    }
    setGoal(s.road?.city || !place ? goal().tag : heading(n)+' · '+title);
    const key=n===2?'overworld':n===3||n>=10?'shop':n===6?'mine':n===7?'royal-hall':'overworld';
    if(!s.road?.city && n<12 && s.location.area===key && !s.road?.seen?.includes(n) && n!==last){
      last=n;
      if(write((_,r)=>{r.seen||=[];r.seen.push(n);}).ok)return run(()=>chapterTitle(n,title,calm));
    }
    // Leave late returns (bell, repairs, etc.) alone until the smith asks
    // for Lea at the counter. A failed save shouldn't open a dialog per tick.
    if(!welcomed && !convoyStarted(s) && !s.road?.delay && newGuest(s)){
      welcomed=true;
      return run(introduce);
    }
  }
  return {active,offer,interact,update,goal,secondary:q=>beside(q,world()),paint:neighbors.paint,journal:()=>run(journal)};
}
