import { terms } from './progress.js';

// A page exists only after its evidence is in the save. Never use current
// allies or the currently equipped sword as a proxy for the first convoy.
export function pages(s) {
  const r=s.road||{}, c=s.westCart;
  const escort={lea:'莉雅',smith:s.smith.name,bran:'布兰'}[c.escortActual]||'护车人';
  const out=[];
  const add=(seal,title,place,text,art)=>out.push({seal,title,place,text,art});
  add('炉','空着的剑钩','七号铺 · 布兰与艾琳',
    '布兰押车，双手挥剑。艾琳左手举盾，只能用右手拔剑。哈克签过字，梅芙才把街灯的请柬送来。想答复她，就去河边的小侧门。');
  if(s.village.windmillFixed)add('麦','铜扣上的燕羽','风车溪村 · 米拉',
    '风车转了，米拉还留着那只当钟敲的锅盖。她父亲从井下带回来的铜扣上，燕羽底下刻了一串编号。'+
    (r.rubbing?'井里那根轴的末三位和它一样。':'有机会去矿营，问问有没有人认得。'));
  if(s.lea.deliveredItemId)add('羽','握缰绳的那只手','七号铺 · 莉雅',
    '单手护运剑，'+(s.lea.deliveredReceiptNo||'白羽签收')+'。'+
    (!c.cleared?'莉雅说要到西桥押车。':c.escortActual!=='lea'?'头一车麦由'+escort+'护送。她的剑留给下一趟。':
    c.guardRepaired?'西桥用松的护手已经修好，剑还是那把剑。':'去七号铺柜台看看她带回来的护手。'));
  if(c.cleared)add('桥','车辙为什么这么浅','西桥 · 第'+c.tripNo+'车麦',
    escort+'护送粮车过桥。通车之后轻铁每份少一金运费。回程的车辙浅得奇怪，拿粮袋上的蓝线去河湾商驿找罗兰。');
  if(r.waybill)add('驿','纸背的铅字','河湾商驿 · 罗兰',
    (r.waybill==='stamp'?'回程戳上写着空载。':'灯光照透了货单。')+'空车往北，为什么还要多带灯油？纸背有半句“井里还有人”。从西桥回南岸，过东木桥就是矿营。','waybill');
  if(r.rubbing)add('井','不能拆的轴','青石矿洞 · 贝克',
    '担架是车辕和粮袋做的，空车用来运人。轴上有钟楼的旧编号。贝克留着主轴继续救人，拓印可以带回王都给格雷文看。');
  if(r.contract){
    const [title,desc]=terms[r.contract];
    add('契',title,'金狮大厅 · 格雷文',
      '三年前老掌柜把警钟的钟舌改成救生轴，救出四十七个人。钟停了三年，北境的灯却只断了三夜。最后捎信的人是凯恩。\n'+desc,'contract');
  }
  if(r.signal)add('灯','两短一长','灰烬前哨 · 凯恩',
    '值夜簿空了三格。对岸用老手记里的锤点回了信，送回陨铁、星银和赤晶三块试样。得先让索道转起来。');
  if(r.pump)add('信','七号铺还开着吗','前哨泵房 · 老掌柜',
    '索道那头的人回来了。老掌柜带回来的试样裂在接缝上。旧轴还要救人，回七号铺用三种料试铸新钟舌。');
  if(r.bell)add('印','第四格有人签字了','七号铺 · '+r.signature,
    '星鸣钢，陨铁、星银和赤晶各用 '+r.bell.alloy.join('、')+' 份。'+r.bell.joint+'，共试了 '+r.bell.attempts+' 次。'+terms[r.contract][0]+'结清 '+terms[r.contract][3]+' 金。井下回敲三声，绞盘没有停。','bell');
  if(r.newcomer)add('七','门口的箱子','七号铺 · 新人',
    r.newcomer==='teach'?'我拿出两份轻铁，让他先试一把。柜台前的凳子，总算有人坐了。':'我陪他去了街灯。梅芙抽出一张试单，就像当初递给我那样。','box');
  return out.reverse();
}
