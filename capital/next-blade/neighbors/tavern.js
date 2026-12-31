import { getWorldState } from '../../../docs/collab/gemini/world/src/state.js';
import { snd } from '../../forge/sound.js';
import { choose } from './card.js';
import { cutting } from './panels.js';
import { eligible, fileResult, testBlade } from './life.js';

function stock() {
  return Object.values(getWorldState().items).filter(eligible).sort((a,b)=>b.forgeSeq-a.forgeSeq);
}
function title(item) {
  return (item.customName || item.patternName || '手打剑')+' · '+(item.handle==='leather'?'皮缠柄':'木柄');
}
export async function tavern({get,save,learn,tell}) {
  const state = get();
  const rows = [];
  if (state.delivered && !state.white) rows.push(['letter','取白羽的回信','莉雅给七号铺留的，给金狮看也成。']);
  rows.push(['test','参加试刀会','带自制的剑来。比完仍归你。'],['fire','坐到火边','听老船工说说桥上的事。']);
  const pick = await choose({title:'铜壶酒馆',seal:'壶',hue:'red',note:state.contest ?
    '你的最高成绩，三绳过了 '+state.contest.count+' 刀，'+state.contest.score+' 分。' : '门外有根拴马的桩。今早，他们在桩上吊了三根粗麻绳。', rows });
  if (!pick) return;
  if (pick === 'letter') {
    if (!learn('white','lea')) return;
    snd.invite();
    return tell('barkeep',['她说这张纸别折，得让人看清楚上头的白羽印。',['hero','「左手一直没松缰。七号铺做到了。莉雅。」']]);
  }
  if (pick === 'fire') return tell('barkeep',state.delivered ?
    ['桥上人多，听见车轮打滑，先看哪儿？','后轮。老船工年轻时赶过车，一辈子都忘不了。'] :
    ['你看，炉边晾着两件披风。','艾琳和莉雅一到这儿，头一件事就是比谁淋得湿。']);

  const blades = stock();
  if (!blades.length) return tell('barkeep',['卖出去的剑，得留给人家用。','下次带一把自己的来。留在铺里架上的，我可以替你去取。']);
  const id = await choose({ title:'左手持缰 · 三刀不断刃', seal:'试',hue:'blue',
    note:'限单手，重不超过 12。三绳全断，再比锋利度、韧性和分量。守擂的绳匠，55 分。',
    rows:blades.map(i=>[i.itemId,title(i),'重 '+i.weight+'　锋利度 '+i.sharpness+'　韧性 '+i.toughness]),
    leave:'先看看别人的剑' });
  if (!id) return;
  const item = getWorldState().items[id];
  const report = testBlade(item);
  if (report.error) return tell('barkeep',report.error);
  await tell('barkeep',[s=>cutting(s,item,report),'三绳，过了 '+report.count+' 刀。'+report.reason]);
  const honor = report.count===3 && !get().honor;
  const rows2 = honor ? [
    ['show','请把我的炉印挂上榜','七号铺的名字会出现在金狮广场的告示板。'],
    ['teach','请绳匠教我打结','他愿意在白羽的名下替我作证。']
  ] : [];
  const answer = await choose({ title:'三绳试刀　'+report.score+' 分', seal:'刃', hue:'blue',
    note:report.reason+' 分数取锋利度与韧性之和，另加 12 分，重量离 11 每差一份减 2 分，四舍五入。',
    rows:rows2,
    leave:honor ? '只留成绩' : '收剑' });
  if (!save(n=>fileResult(n,item,answer))) return;
  if (answer==='show') return tell('barkeep','挂在绳匠的旁边。认得这枚炉印的人，明早又多几个。');
  if (answer==='teach') return tell('barkeep','他在白羽赶过六年车。瞧，这种结，一只手就解得开。');
}
