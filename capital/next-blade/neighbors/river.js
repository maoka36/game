import { snd } from '../../forge/sound.js';
import { choose } from './card.js';
import { arrangeHome } from './afterwork.js';
import { atHome } from './home.js';
import { sunset } from './panels.js';
import { arrange, canPledge, finishVisit, part, partners, remember } from './life.js';

// This choice belongs to the two adults, independently of the smith's appearance,
// membership, money and deliveries. No task or item is lost by declining.
export async function visit(ctx, who) {
  const {get,tell,learn,save}=ctx, n=get(), clerk=who==='nora';
  const name=partners[who], pose=clerk?'grin':'calm';
  if (!n[who]) {
    if (!learn(who,who)) return;
    return tell(who,clerk ? [
      '登记处今天收了三张寻物单。丢的都是桶。',
      n.potter?'尤安烧好了灯罩？让灯朝着井绳，别晃着过路人的眼睛。':'井灯只照着路，绳子全在暗处。能请街尾的陶匠尤安烧个灯罩吗？',
      ['hero','你画的这张图……河水往天上流了。'],
      '拿反啦！……等下，还真是我画反了。'
    ] : [
      '这只绿釉的，拣回去吧。你看它底下，缺了一角。',
      ['hero','这条缝倒正好能漏点光。'],
      n.nora?'给井边照明？行，底下这条光，刚好落在绳子上。':'我一直想把它挂到井边。广场的诺拉天天打水，帮我问她挂哪头好？'
    ],pose);
  }
  if (!n.lit) return tell(who,n.nora && n.potter ? '把灯罩挂在酒馆外的水井边，试试光往哪儿照。' :
    clerk?'尤安的摊在酒馆右边，摆满了罐子。':'去金狮广场找诺拉。她袖口沾着墨，一眼就认得。',pose);
  if (n.meet) {
    if (n.meet !== who) return tell(who,'去吧。打水的事，今天轮到我。',pose);
    const cancel = await choose({title:'河街的约定',seal:'约',note:'和'+name+'约好去铜壶酒馆左下方的河街栏杆边看灯。',rows:[['cancel','今天来不了，改天吧']],leave:'一会儿见'});
    if (cancel) save(d=>{ delete d.meet; delete d.askAgain; });
    return;
  }
  if (n.partner === who) return together(ctx,who);
  if (n.partner) return tell(who,'哪天叫上'+partners[n.partner]+'一起来。你们两个都得记着吃早饭。',pose);
  const friend = n.friends?.[who];
  const rows = [['meet',friend?'朋友一起去看灯':'好，在河街碰头','到铜壶酒馆左下方的栏杆边碰头。'+(friend?'':'可以只做朋友。')]];
  if (friend) rows.push(['ask','想认真约你出去一次','到河边听听对方的想法，再决定是否交往。']);
  const choice=await choose({ title:name+' · 收工以后', seal:'灯', hue:'blue',
    note:clerk?'「今天太阳下山以前，登记处就能关门。想去看看河街的灯吗？」':'「我还没见过那只灯罩漏出来的光。陪我去趟河街，成吗？」',
    rows,
    leave:'今天不去了' });
  if (choice && save(d=>arrange(d,who,choice==='ask'))) await tell(who,clerk?'我自己去，没问题。这回我把地图转过来了。':'那我把这炉火看稳，就去。',pose);
}

export async function well({get,learn,tell}) {
  const n=get();
  if (n.lit) return tell('hero','这回连绳结都看得见了。桶绳上还有人打了一对漂亮的结。');
  if (!n.potter || !n.nora) return tell('hero',n.potter ? '灯口该朝哪儿？得问问广场的诺拉。' : '井灯亮着，绳结却藏在阴影里。街尾的陶匠摊上有只绿釉灯罩。');
  const pick=await choose({ title:'井沿的光', seal:'灯', note:'缺了一角的绿釉灯罩，转一转，地上就多出一道光。', rows:[
    ['out','朝着大街','让路过的人看得见井。'],['rope','朝着井绳','打水的人能看清绳结。']
  ]});
  if (!pick) return;
  if (pick==='out') return tell('hero','灯口正对着眼睛，反倒看不清井绳了。再转一转。');
  if (!learn('lit','potter')) return;
  snd.latch();
  await tell('hero','绳结照得清清楚楚。去告诉诺拉和尤安吧。');
}

export async function date({get,tell,show,save}) {
  const n=get(), who=n.meet;
  if (!who) return tell('hero',n.lit?'这里能看见整条河街的灯。':'底下是南边的街区，一层屋顶挨一层。');
  if (!Object.hasOwn(partners,who)) return;
  const clerk=who==='nora', name=partners[who], pose=clerk?'shy':'calm';
  if (n.friends?.[who] && !n.askAgain) {
    await tell(who, [
      clerk?'登记处今天一张寻物单都没收到。你说怪不怪？':'我又烧了一批灯罩。想不到最多人来问的，居然是这只缺角的。',
      s=>sunset(s,show.me.who,who),
      clerk?'你看，井边那只桶。总算有人记得把它挂回去了。':'下回要是再烧坏一只，我先来问问你。'
    ],clerk?'grin':'calm');
    save(d=>finishVisit(d,who,false));
    return;
  }
  await tell(who,[
    clerk?'今天换我带路。你看，我没迟到吧？':'往左再挪两步，就能看见那一点绿。',
    s=>sunset(s,show.me.who,who),
    clerk?'你刚来那天，只拎了一只旧工具箱。现在都有人知道，上哪找你了。':'我卖过那么多罐子。第一回有人叫我出来，看一只缺了口的。',
    clerk?'下次也一起走吧。就我们俩，算约会，可以吗？':'我喜欢跟你待在一起。下回，我想认真约你出来。'
  ],pose);
  const pick=await choose({title:'河街的灯',seal:'约',hue:'red',note:name+'把手搭在栏杆上，等你开口。',rows:[
    ['date','我也喜欢你','和'+name+'交往。'],
    ['friend','下次叫上朋友一起吧','继续做朋友，一样可以看灯。']
  ],leave:'我再想想'});
  if (!pick || !save(d=>finishVisit(d,who,pick==='date'))) return;
  await tell(who,pick==='date'?'那说好了。明天我带早饭，你可别睡过头。':'行。叫上芬恩，一起吃顿热的。',pose);
}

async function together(ctx,who) {
  const {get,tell,save}=ctx;
  const n=get(), name=partners[who], clerk=who==='nora';
  const rows=[['tea','陪'+name+'歇一会儿']];
  if(n.engaged)rows.push(['home',atHome(n)?'商量作息和住处':'想和你一起住在七号铺',atHome(n)?'可以调整饭点，也可以分开住。':'听听对方的想法，双方保留工作。']);
  if (canPledge(n)) rows.push(['ask','问对方愿不愿意订婚','先听听对方怎么想。']);
  rows.push(['back','我们还是做朋友吧','再确认一次才会生效。']);
  const pick=await choose({title:name+(n.engaged?' · 已订婚':' · 交往中'),seal:'约',hue:'red',
    note:n.engaged?'两个名字挨在一起。今天，各人还是照常上工。':n.shared ? '上次的两只杯子，还并排放在窗台。':'桌上有两只冒着热气的杯子。',rows });
  if (!pick) return;
  if(pick==='home')return arrangeHome(ctx,who,name);
  if (pick==='tea') {
    if (!n.shared && !save(d=>{ d.shared=true; remember(d,'tea'+who,who); })) return;
    if (clerk && n.bread==='nora' && !n.shared) {
      return tell(who,['上回那半块面包，我还没谢你呢。','这是我自己烤的。你别笑，这面焦了，翻过来。'],'grin');
    }
    return tell(who,clerk?'你眼皮都要粘上啦。借你靠一下，我把最后两行抄完。':'别急着喝。我试了三回，这杯子才终于不烫手。',clerk?'grin':'calm');
  }
  if (pick==='ask') {
    await tell(who,clerk?['我愿意。可我还想在登记处上班，给新来的人画路。','哪怕我偶尔会把河画反。你还愿意吗？']:
      ['愿意啊。可你有炉子，我有窑。谁也别替谁把火熄了。','要是这样也好，你愿意吗？'],clerk?'shy':'calm');
    const answer=await choose({ title:'两个人的约定',seal:'约',hue:'red',note:'彼此保留工作和住处。婚约会记进手记，今后也可协商解除。',rows:[['confirm','我愿意，和'+name+'订婚']],leave:'先保持现在这样' });
    if (answer && save(d=>{ if (canPledge(d) && d.partner===who) d.engaged=true; })) snd.invite();
  } else {
    const answer=await choose({title:'再想一下',seal:'约',note:'结束与'+name+'的交往'+(n.engaged?'和婚约':'')+'，之前一起做过的事仍会保留。',rows:[['confirm','确认回到朋友关系']],leave:'不改变关系'});
    if (answer && save(part)) await tell(who,'谢谢你肯当面告诉我。以后见面，咱们照常打招呼。');
  }
}
