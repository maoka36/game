import { getWorldState } from '../../../docs/collab/gemini/world/src/state.js';
import { snd } from '../../forge/sound.js';
import { face } from '../second-scenes/kit.js';
import { choose } from './card.js';
import { convoyStarted } from '../road/progress.js';
import { hasSword } from '../road/guide.js';
import { breadReady } from './charter.js';
import { townVisit } from './afterwork.js';
import { plaque, paintStreet } from './panels.js';
import { SPOT } from '../../pixel/shop-scene.js';
import rooms from '../../halls/rooms.json';
import market from '../../market/market.json';
import { destination, join, notes, recognized, remember, white } from './life.js';
import { visit, date, well } from './river.js';
import { tavern } from './tavern.js';

const names = {
  lea:'莉雅', finn:'芬恩', nora:'诺拉', greven:'格雷文', maeve:'梅芙',
  eileen:'艾琳', potter:'尤安', barkeep:'酒馆掌柜', baker:'面包师傅',
};
// Room interaction points are on the visitor's side of the counter.
// Turn to face the person behind it, without moving either set of feet.
const targets = {lea:SPOT.lea};
for (const r of Object.values({...rooms.rooms,...market.rooms})) {
  for (const person of r.people) {
    if (person.key in names) targets[person.key]=person.at;
  }
}
function turnTo(show,q) {
  const [x,y] = (show.area!=='capital' && targets[q.id]) || [q.x,q.y];
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const dx=x-show.me.x, dy=y-show.me.y;
  if (Math.abs(dx)>Math.abs(dy)*1.1) show.face('side', Math.sign(dx));
  else show.face(dy>0?'down':'up');
}
function speaker(show, id, mood) {
  if (id === 'hero') return { id:show.me.who, name:getWorldState().smith.name, face:mood };
  const person = { id, name:names[id], face:mood };
  if (['maeve','eileen','finn'].includes(id)) person.picture = face(id+'_'+mood);
  if (id === 'nora') person.picture = show.portrait('cast', 'nora_'+mood);
  if (id === 'greven') person.picture = show.portrait('crew', 'greven_look');
  if (['potter','baker','barkeep'].includes(id)) person.picture = show.portrait('town', id);
  return person;
}

export function createNeighborhood(show, { get, commit, onDelivery, introduce }) {
  const save = update => {
    if (commit(update)) return true;
    show.talk('hero','手记没存好。先别走，等能保存了再试一次。');
    return false;
  };
  const learn = (flag,who,value) => !!get()[flag] || save(n => remember(n,flag,who,value));
  const tell = (id, line, mood = 'calm') => show.play(names[id] || '七号铺', async s => {
    for (const step of Array.isArray(line) ? line : [line]) {
      if (typeof step === 'function') {
        s.hush();
        await step(s);
        continue;
      }
      const [person,text,pose=mood] = Array.isArray(step) ? step : [id,step];
      await s.say(text,speaker(show,person,pose),.55);
    }
  });
  const ctx = { show, get, save, tell, learn };
  async function lea(n) {
    turnTo(show,{id:'lea'});
    if (n.delivered) {
      const cart=getWorldState().westCart;
      if(!cart.cleared)return tell('lea','缰绳还在手上，剑就出鞘了。走，去西桥。');
      if(cart.escortActual!=='lea')return tell('lea','头一车麦子过桥那天，我没赶上。下一趟我可要坐头车。');
      return tell('lea',cart.guardRepaired?'上回你铆紧的护手，一路过了两座桥，连响都没响。':'过桥时剑磕了下车辕。柜台上那把，麻烦你看看护手。');
    }
    if(await introduce()===false)return;
    const late=convoyStarted(getWorldState()), ready=hasSword(getWorldState().items,white);
    const take = await choose({
      title:'白羽游侠队 · 莉雅', seal:'羽', hue:'blue',
      note:late?'下一趟还得押车。左手攥缰绳，给我一把右手拔的单手剑。':
        '左手得攥着缰绳。过西桥前交给我，我就能带上这把单手剑护车。',
      rows:[['take',(ready?'接单 · 架上有合适的剑　':'接单带到铁砧　')+white.baseGold+' 金',
        '重不超 '+white.maxWeight+'，至少 '+white.minSteel+' 份精钢，合金折算也算。皮缠柄另加 '+white.tipGold+' 金。自备材料，交到我手里。']],
      leave:'等我想好再说',
    });
    if (!take || !save((people,s)=>{
      if(!remember(people,'lea','lea'))return false;
      s.road.ticket='whiteFeather';
    })) return;
    snd.accept();
    show.talk('hero',ready?'架上有把合适的，去柜台让莉雅试试。':'八份轻铁，两份精钢。先去铁砧边看看。',3.5);
  }

  async function maeve(n) {
    if(n.court && n.guild==='lamp')return tell('maeve',n.court.paid ?
      '三张回单，我只想抄一份。剩下的地方留给下一家铺子。':
      '我把三个收货人的名字写在柜台上了。交一把，就让芬恩画个圈。','soft');
    if (n.guild && n.lion && !n.chair) {
      if (!learn('chair','maeve',n.guild)) return;
      return tell('maeve', n.guild==='lamp'
        ? ['格雷文托人来问，咱们这儿还能不能再收一家铺子。','帮我把凳子搬过来。下一位，就让他坐着说吧。']
        : ['一个铁匠站在门口，问我，没入会能不能接小单。','我给他看了你的名字。你下面那行，留给他。'], 'soft');
    }
    if (n.chair==='ally' && n.guild==='lamp') return tell('maeve','那张外援名单还在。你当初空出来的第二行，现在也填上啦。','soft');
    if (n.guild==='lamp') return tell('maeve', n.chair ? '座位不够啦。你先坐我的，我去给大伙儿切面包。' :
      n.delivered ? '我在巡防单上签好了名字。连白羽的收据一起，给格雷文看。' : '留好白羽的收据。到时我替街灯签字，给金狮看。','soft');
    if (!n.guild) await tell('maeve',['带请柬来了？正好，账本摊着呢。','进了街灯，我就能拿咱们一起交过的货，替你去金狮说句话。']);
    const rows = [['lamp','挂街灯会牌','梅芙为巡防剑作证。白羽交单后能直接去见格雷文。']];
    if (!n.guild) rows.push(['ally','先当外援','自己找人作证。仍能做白羽的生意，以后也能入会。']);
    const pick = await choose({ title:'梅芙的会簿', note:n.guild ? '上回留给你的那一行，还空着。' : '七号铺的名字，写在哪一页？', rows });
    if (!pick || !save(d=>join(d,pick))) return;
    await tell('maeve',[s=>plaque(s,pick),pick==='lamp'
      ? '这里，记下了。有人问起你的剑，就让他来找我。'
      : '名字写在外援这页。那把巡防剑上了街，艾琳能替你作证。'],'soft');
  }

  async function greven(n) {
    if(n.court)return tell('greven',n.court.paid?
      '上回我让你往旁边站。这回……麻烦往我这边坐坐。下一批的工期，我想听你说。':
      n.court.mode==='joint'?'送到你铺里的两份精钢，先留给前哨。凯恩那把要四份纯钢。':'街灯领办，我就不催了。三处收齐，由我送进宫里。');
    if (n.lion) return tell('greven',n.chair ? '掌柜的，街灯那边还缺椅子吗？我这儿倒有几把闲的。' : '下回见到梅芙，替我问一声。她那张桌子还坐得下人吗？');
    if (!n.delivered) return tell('greven',['七号铺，哈克签收的那把剑我听说了。','做成一把，还得再做成一把。等你有第二位客人的收据再来。']);
    if (!recognized(n)) return tell('greven','两张收据，得有人认得这枚炉印。找巡街的艾琳，或去铜壶酒馆取白羽的回信。');
    if (!learn('lion','greven')) return;
    const witness = n.guild === 'lamp' ? '街灯的会印' : n.proof ? '艾琳的签名' : n.white ? '白羽的回信' : '绳匠的证词';
    await tell('greven',[
      '巡防队收了一把，白羽收了一把。两张票，同一个炉印。',
      '还有'+witness+'。……劳驾，后面那位，等一等。',
      s=>plaque(s,'lion'),
      '七号铺的掌柜，坐吧。肯跟我说说，你们怎么排工期吗？',
      ['hero', n.guild==='lamp' ? '行。下回我把梅芙也叫来。' : '可以。我还认识几家愿意一起做小单的铺子。']
    ]);
  }
  async function baker(n) {
    if (breadReady(getWorldState()) && n.bread) return townVisit('breadRun');
    if (n.breadRun && n.bread && n.bread!=='wrapped')return tell('baker', n.breadRun==='make'?'车栏结实得很。今儿我在车上睡了一路，醒来还在车上。':'两颗旧钉子又走了一趟西桥。你说，这车还能跑多少年？');
    if (n.bread) return tell('baker',n.bread==='wrapped' ? '还热着呢。送给广场的诺拉，或留给学徒，都赶得上。' : '有人肯分着吃，这么大个儿的面包就不怕剩了。');
    await tell('baker',['昨早梅芙来买面包，说七号铺有人住了。','这包留给你。你吃一半，还有一半带给谁？']);
    if (await choose({ title:'最后一炉面包',seal:'麦',hue:'red', note:'油纸裹着半块面包，摸起来还烫手。',rows:[['carry','收好半块热面包','带到七号铺，或去广场找诺拉。']] }) && learn('bread','baker','wrapped')) snd.accept();
  }
  async function finn(n) {
    if (n.bread==='wrapped' && await share(ctx,'finn')) return;
    if(n.court?.paid)return tell('finn','格雷文又来问下一批哪天交。我翻开本子，他居然也掏出一本，照我画的样子描。','smile');
    if (n.finn) return tell('finn',n.delivered ? '莉雅那行我画了根缰绳。这样下回就记得，她左手没空。' : '有客人我就问，左手得拿什么？盾、缰绳，还是也握着剑？','smile');
    const answer = await choose({ title:'芬恩的新本子', seal:'记', note:'你出门的时候，我能替你记点什么？',rows:[['trust','记熟客的习惯','我出去跑腿，你先替我看一会儿铺子。']],leave:'这回先歇歇' });
    if (answer && learn('finn','finn')) await tell('finn',[
      n.bread==='finn'?'我刚刚在本子上蹭了一点焦糖……就拿它画面盾吧。':'那我先画面盾。下回艾琳一来，我就知道该给她留多重的剑。',
      '要出门，去柜台给我留句话。我来替你看铺！'
    ],'smile');
  }
  const scenes = {
    lea, maeve, greven, baker, 'shop-apprentice':finn,
    'npc-eileen-patrol': n => {
      if (n.proof) return tell('eileen', n.lion ? '格雷文让你坐了？他连我都没让坐过。' : '拿着我的签名。格雷文认得。','smile');
      if (learn('proof','eileen')) return tell('eileen',['你看，盾还在左手。','我把这句写在巡防簿上。你给格雷文看，就说我签的。']);
    },
    board:n=>tell('hero', n.display ? '七号铺的炉印贴在试刀榜上。有人在旁边画了一枚小小的燕羽。' : '铜壶酒馆试刀会。左手持缰，右手连断三绳。自带单手剑，重不超十二。'),
    clerk:n=>tell('hero', n.lion ? '文书正给合作簿换新纸。我在旧页上看见了七号铺。' : '文书指了指大厅。巡防队和白羽各一张收据，再找个人作证。'),
    nora:async n=> { if (n.bread==='wrapped' && await share(ctx,'nora')) return; await visit(ctx,'nora'); },
    'mk-potter':()=>visit(ctx,'potter'),
    'mk-well':n=>n.lit && !n.pitLamp && getWorldState().road?.rubbing ? townVisit('pitLamp') : well(ctx),
    'mk-view':()=>date(ctx),
    barkeep:()=>tavern(ctx)
  };

  function offer(q) {
    if (!q || !Object.hasOwn(scenes,q.id)) return;
    const n=get();
    const labels = {
      lea:n.delivered?'和莉雅说说西桥':n.lea?'给莉雅看剑':'问莉雅要什么剑',
      maeve:n.guild?'和梅芙商量':'带请柬见梅芙', greven:!n.lion && recognized(n)?'给格雷文看收据':'和格雷文谈谈',
      'shop-apprentice':'问问芬恩', 'npc-eileen-patrol':'问艾琳用得怎样', baker:'问问早班的面包',
      board:'看试刀榜', clerk:'看文书手里的簿子', nora:'和诺拉说话',
      'mk-potter':'问陶匠尤安', 'mk-well':n.lit?'看井灯':'看看井边的灯罩',
      'mk-view':n.meet?'赴约 · 河街看灯':'眺望河街', barkeep:'铜壶酒馆 · 试刀会',
    };
    if(q.id==='baker'&&breadReady(getWorldState())&&n.bread)labels.baker='回访 · 西桥的粮车';
    if(q.id==='mk-well'&&getWorldState().road?.rubbing&&n.lit&&!n.pitLamp)labels['mk-well']='回访 · 蒂娅的蓝灯';
    return {...q, label:labels[q.id],action:'neighbors-talk'};
  }
  function interact(q) {
    if (q?.action!=='neighbors-talk' || !Object.hasOwn(scenes,q.id)) return false;
    if (show.locked || show.held) return true;
    const n=get();
    turnTo(show,q);
    if (q.id==='lea' && n.lea && !n.delivered) { onDelivery(); return true; }
    show.held=true;
    Promise.resolve().then(()=>scenes[q.id](n)).catch(error=>{
      console.error(error);
      show.talk('hero','等一等，让我再理理手记。');
    }).finally(()=>{ show.held=false; });
    return true;
  }
  function streetGoal(){
    const n=get(),s=getWorldState();
    if(!n.meet && n.chair && n.finn && !n.courtSeen && (!n.partner||n.engaged) && s.road?.newcomer && !n.court && s.social.smallGuild.bigGuildCoopDone)
      return ['shop','王室来信了，去柜台看长期供货榜'];
    if(!n.meet && n.court && !n.court.paid){
      const count=(s.road?.repeats||0)-n.court.base;
      return ['shop',count>=3?'王室三路单送齐了，去柜台交回签收簿':'王室换防，去柜台看第 '+(count+1)+' 把剑的要求'];
    }
    return destination(n);
  }
  return {
    offer, interact,
    paint(where,g,t) {
      if (where !== 'shop' && where !== 'capital') return;
      const s = getWorldState();
      if (s.neighbors) paintStreet(where,g,s.settings?.reduceFlash ? 0 : t,s.neighbors);
    },
    // The counter owns its modal lock, and handles existing commissions.
    visitLea: () => { const n = get(); if (!n.lea && !n.delivered) return lea(n); },
    hint:()=>streetGoal()[1],
    notes:()=>notes(get()),
    landmark:()=>streetGoal()[0],
  };
}

async function share({save,tell},who) {
  const nora = who==='nora';
  const pick = await choose({ title:'油纸里的半块面包', seal:'麦', hue:'red', note:nora?'诺拉把最后一页表格压好，悄悄看了一眼纸包。':'芬恩低着头，一直闻自己袖口的麦香。', rows:[['give','分给'+names[who],'只剩这半块了。']],leave:'留给别人' });
  if (!pick || !save(n=>{ n.bread=who; remember(n,'sharedBread',who); })) return false;
  await tell(who,nora?'别碰我袖子，墨没干。你帮我撕小一点……对，就这么大。':'上面那粒焦糖也给我？我本来想留到下班的。',nora?'grin':'smile');
  return true;
}
