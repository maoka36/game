import { reinsScript } from './reins-script.js';

// All lines and visual cues refer to the saved trip, including in the notebook.
// "seconds" is reading time. A separate action clock settles in the last pose.
export const fragments = {
  reins: {place:'七号铺',title:'先看左手',seal:'缰'},
  axle: {place:'西桥',title:'粮袋上的蓝线',seal:'桥'},
  bread: {place:'七号铺门口',title:'给你留的座',seal:'座'},
  cage: {place:'青石矿',title:'第三声',seal:'井'},
  contract: {place:'金狮大厅',title:'四十七个名字',seal:'契'},
  pump: {place:'灰烬前哨',title:'回来的吊篮',seal:'信'},
  bell: {place:'王都钟楼',title:'第四格',seal:'印'},
  box: {place:'七号铺',title:'门口的箱子',seal:'七'},
  lantern: {place:'青石矿',title:'鞋尖前的光',seal:'结'},
};
export function evidence(state) {
  const c=state.westCart, r=state.road||{};
  const item=state.items?.[c.escortWeaponId];
  return {
    notebook:!!state.neighbors?.reins?.notebook,
    late:!!state.neighbors?.reins?.late,
    hoop:state.neighbors?.breadRun==='make',
    bracket:state.neighbors?.pitLamp==='make',
    joint:r.bell?.joint,
    // Replay the condition at the bridge even after a repair at the counter.
    blade:item?{...item,damagedGuard:c.escortActual==='lea'}:null,
    hero:state.smith.gender?'ella':'ryan',name:state.smith.name,
    role:c.escortActual==='lea' && c.escortWeaponId && c.escortWeaponId===state.lea?.deliveredItemId?'lea':
      c.escortActual==='bran'?'bran':'smith',
    hand:r.prop==='hand',
  };
}
export function script(key,{role,name,hand,joint,bracket,hoop,late}) {
  const scene=(shot,who,text,seconds,sounds=[])=>({shot,who,text,seconds,sounds});
  const mine=role==='smith', lead=mine?name:role==='lea'?'莉雅':'布兰';
  switch(key) {
    case 'reins': return reinsScript({late});
    case 'bread': return [
      scene('breadCart','乔里',(mine?'你':lead)+'护过桥的那车麦，磨成粉啦。头一炉，闻闻！',3.6,[[.1,'wheel'],[.68,'wheel'],[1.25,'wood']]),
      scene('frontSeat','乔里',(hoop?'新箍':'那几颗旧钉子')+'可牢了。来，往前坐。给你留着呢。',3.5,[[.64,'cloth'],[1.65,'wood'],[1.96,'wood']]),
    ];
    case 'lantern': return [
      scene('tie','蒂娅',bracket?'铜架拧紧了。贝克，你低头看！':'就系在这儿。贝克，你低头看！',2.85,[[.27,'cloth'],[.92,bracket?'clink':'pluck']]),
      scene('stride','贝克','瞧得见绳子了！这下两只手都能腾出来端锅了。',3.55,[[.89,'step'],[1.74,'step']]),
      scene('soup','蒂娅','哎，今天的汤一滴都没洒。来，给你多舀一勺。',3.65,[[1.12,'wood'],[1.92,'bowl']]),
    ];
    case 'axle': return [
      scene('release',lead,role==='lea'?
        '听见没？刃还好，护手倒给磕松了。回铺帮我瞧瞧。':
        mine?(hand?'楔子咬住了。乔里，慢慢松缰！':'后轮稳了。乔里，叫后车跟上！'):'别忙着谢。过了桥，请我喝一杯！',3.1,[[.14,'wood'],[.5,'wheel'],[.9,'wheel'],[1.36,'wheel']]),
      scene('thread','乔里','咦？这袋子回来时就空了。你看，蓝线是从里面挑开的。',3.6,[[.48,'cloth'],[1.35,'pluck']]),
      scene('depart','乔里','过桥去河湾商驿，给罗兰看看。这些袋子都是他缝的。',3.4,[[.64,'cloth'],[1.48,'wood']]),
    ];
    case 'cage': return [
      scene('listen','蒂娅','约好了敲三下。刚才只听见两声。',2.75,[[.34,'pipe'],[.76,'pipe']]),
      scene('answer','车夫','第三下在这儿！扶着伤员呢，借你的碗敲一下。',3.05,[[.49,'stop'],[1.03,'bowl']]),
      scene('litter',name,'车辕当杆，粮袋当布……原来空车是来接伤员的。',3.7,[[.25,'cloth'],[1.03,'wood'],[1.7,'wood']]),
      scene('list','蒂娅','317 是井号。当年救上来的第二十四个人，是米拉她爹。',3.45,[[.25,'page'],[1.38,'clink']]),
    ];
    case 'contract': return [
      scene('clerk','格雷文','七号铺？交货的事去隔壁……等等。这印子，哪儿拓的？',3.6,[[.17,'scratch'],[.55,'page']]),
      scene('proof',name,'三一七号井，绞盘的主轴上。这只燕子和我的炉印一模一样。',3.3,[[.37,'page'],[1.07,'cloth']]),
      scene('match','格雷文','看，两道线合上了。三年前，老掌柜把警钟的钟舌打成了这根轴。',4.05,[[.3,'page'],[1.1,'soft']]),
      scene('count','格雷文','那天我就站在井口。每上来一个，我划一道。',3.25,[[.32,'page'],[1.14,'scratch']]),
      scene('ask','格雷文','四十七道。掌柜的，轴留在井下。你愿意替王都再铸一根钟舌吗？',4.1,[[.45,'pencil']]),
    ];
    case 'pump': return [
      scene('cable','凯恩','索道接上了！慢点收。里面还有个人。',2.9,[[.18,'wheel'],[.87,'wheel'],[1.68,'stop']]),
      scene('return','老掌柜','这枚燕子印……七号铺，还开着？',3.2,[[.18,'wood'],[.93,'step']]),
      scene('sample',name,'开着。您去找的料，怎么裂成这样了？',3.05,[[.36,'cloth'],[1.04,'crack']]),
      scene('joint','老掌柜','我把接缝做得太死了。垫层轻铁，或者分段接。旧轴还得留着救人。',4.65,[[.61,'clink'],[1.43,'soft']]),
    ];
    case 'bell': return [
      scene('stamp',name,(joint||'分段连接')+'。旧印旁边，今天添上我的名字。',3.1,[[.43,'wood'],[1.18,'stop'],[1.24,'clink']]),
      scene('ring','米拉','等等，先别停风车……听见了！磨着麦子也听得见！',3.6,[[.68,'toll'],[2.19,'toll']]),
      scene('reply','贝克','听见了。回三下，叫他们放心。绞盘照转。',3.45,[[.6,'pipe'],[1.07,'pipe'],[1.78,'bowl']]),
      scene('fourth','凯恩','没听见回铃，前三夜我都没敢签。第四夜，凯恩在岗。',3.9,[[.32,'page'],[1.05,'scratch'],[1.46,'scratch'],[1.88,'pencil']]),
    ];
    case 'box': return [
      scene('wait','新人','听说这里收试样。我还没交过货……拿不出收据。',3.3,[[.38,'step'],[.83,'step'],[1.28,'wood']]),
      scene('bench',name,'我来这儿那天，也只带了一个箱子。把你的试样拿来瞧瞧？',3.15,[[.8,'wood'],[1.43,'slide']]),
    ];
    default:return [];
  }
}
