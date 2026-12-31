// City facts only. The forge owns blades, and a sale is recorded by the counter.
import { ORDER_SLIPS } from '../../../docs/collab/gemini/world/src/forge-data.js';

export const white = ORDER_SLIPS.whiteFeather;
export const partners = { nora: '诺拉', potter: '尤安' };  // 登记员与陶匠，均为成年人。
export const recognized = n => !!(n.delivered && (n.guild === 'lamp' || n.proof || n.white || n.witness));
export const canVisit = n => !!(n.nora && n.potter && n.lit);
export const canPledge = n => !!(canVisit(n) && n.partner && n.shared && !n.engaged);
export const bond = (n, who) => (n.bonds || {})[who] || 0;

// Mark each encounter once. Walking in and out or watching a scene again cannot farm trust.
export function remember(n, flag, who, value = true) {
  if (n[flag]) return false;
  n[flag] = value;
  if (who) {
    n.bonds ||= {};
    n.bonds[who] = bond(n, who) + 1;
  }
  return true;
}
export function join(n, guild) {
  if (!['lamp', 'ally'].includes(guild) || n.guild === 'lamp') return;
  if (guild === 'lamp') remember(n, 'signedLamp', 'maeve');
  remember(n, 'metChair', 'maeve');
  n.guild = guild;
}
export function arrange(n, who, askAgain = false) {
  if (!canVisit(n) || !Object.hasOwn(partners, who) || n.meet || n.partner || n.engaged) return;
  n.meet = who;
  if (askAgain && n.friends?.[who]) n.askAgain = true;
}
export function finishVisit(n, who, date) {
  if (n.meet !== who || !Object.hasOwn(partners, who) || n.partner) return;
  delete n.meet;
  delete n.askAgain;
  remember(n, 'lantern' + who, who);
  if (date) {
    n.partner = who;
    n.shared = false;
  } else {
    (n.friends ||= {})[who] = true;
  }
}
export function part(n) {
  if (!n.partner) return;
  (n.friends ||= {})[n.partner] = true;
  delete n.partner;
  delete n.shared;
  delete n.engaged;
  delete n.home;
}

export const eligible = i => i?.kind === 'sword' && i.formed && i.itemId?.startsWith('sw-forged-')
  && ['warehouse', 'equipped:smith'].includes(i.owner) && [i.weight, i.sharpness, i.toughness].every(Number.isFinite);

// A trial uses the finished weapon. A long handle cannot compete. After that,
// holding a rein, slicing wet hemp and retaining the edge are separate tests.
export function testBlade(i) {
  if (!eligible(i)) return { error:'只试你亲手打的现货。交给客人的剑，得由客人自己拿回来。' };
  if (i.grip !== 'one') return { error:'左手还抓着缰绳。两只手才能握的剑，这一场用不上。' };
  if (i.weight > 12) return { error:'手腕抬不起来。左手牵马，这一场的剑最多重 12。' };
  const cuts = [
    i.sharpness >= 18,
    i.sharpness >= 21 && i.toughness >= 15,
    i.sharpness >= 24 && i.toughness >= 18,
  ];
  const count = cuts.filter(Boolean).length;
  const score = Math.round(i.sharpness + i.toughness + (12 - Math.abs(11 - i.weight) * 2));
  const reason = ['锋利度要到 18，第一绳才断。', '第二绳要锋利度 21、韧性 15。', '第三绳要锋利度 24、韧性 18。'][count];
  const won = count === 3 && score > 55;
  return { count, score, won, reason: reason || (won ? '三刀过绳。榜首是你的。' : '三刀过绳。想超过去，得高于 55 分。') };
}
export function fileResult(n, blade, choice) {
  const r = testBlade(blade);
  if (r.error) return;
  const best = n.contest;
  if (!best || r.count > best.count || (r.count === best.count && r.score > best.score)) {
    n.contest = { itemId:blade.itemId, count:r.count, score:r.score, won:r.won };
  }
  if (r.count === 3 && !n.honor) {
    if (choice === 'show') { n.honor = 'show'; remember(n, 'display', 'barkeep'); }
    if (choice === 'teach') { n.honor = 'teach'; remember(n, 'witness', 'white'); }
  }
}

export function destination(n) {
  if (n.meet) return ['kettle-tavern', '铜壶酒馆左侧的河街栏杆边见'];
  if (!n.lea && !n.delivered) return ['shop', '回七号铺，问莉雅要什么剑'];
  if (!n.delivered) return ['shop', '白羽单手剑 · 重不超 12，精钢至少 2'];
  if (!n.guild) return ['lamp-backroom','带请柬去河边找梅芙'];
  if (!n.lion) return recognized(n) ? ['royal-hall','去金狮大厅，给格雷文看两张收据'] : ['kettle-tavern','去铜壶酒馆取白羽的回信'];
  if (!n.chair) return ['lamp-backroom','去街灯后屋，告诉梅芙金狮的答复'];
  if (!n.bread) return ['bakery-front','面包房还留着一包早饭'];
  if (n.bread === 'wrapped') return ['fountain','分半只面包给诺拉或芬恩'];
  if (!n.finn) return ['shop','回七号铺，问问芬恩能帮上什么忙'];
  if (!n.nora) return ['fountain','去金狮广场找诺拉'];
  if (!n.potter) return ['kettle-tavern','铜壶酒馆右手边有位陶匠'];
  if (!n.lit) return ['kettle-tavern','在酒馆外的水井试挂灯罩'];
  if (n.partner && !n.engaged) return [n.partner === 'nora' ? 'fountain' : 'kettle-tavern', '得空去看看' + partners[n.partner]];
  return n.contest ? [null, '在城里逛逛，回铺接单'] : ['kettle-tavern', '铜壶酒馆办了场试刀会'];
}
export function notes(n) {
  const entries = [];
  if (!n.guild) entries.push('梅芙等我带请柬去河边的后屋，入会和当外援都可以。');
  else entries.push(n.guild === 'lamp' ? '我签了街灯的会簿，梅芙愿意给金狮作证。' : '我替街灯接散活，想入会还能去找梅芙。');
  if (n.delivered) entries.push('白羽的莉雅收了剑。' + (n.lion ? '格雷文认出了同一枚炉印。' : recognized(n) ? '带两张收据去金狮大厅。' : '要拿给格雷文看，还得找艾琳签名，或到铜壶酒馆取白羽回信。'));
  else entries.push(n.lea ? '莉雅要单手剑，重至多 12，精钢至少 2。皮缠柄多付 12 金。到铺里交给她。' : '莉雅要押车过西桥。在铺里听听她的打算。');
  if (n.chair) entries.push(n.chair === 'lamp' ? '街灯多摆了一把椅子。新来的铁匠也有地方坐了。' : '街灯的墙上添了一张外援名册。头一个名字是我的。');
  if (n.bread === 'wrapped') entries.push('还有半块热面包。分给广场的诺拉，或七号铺的芬恩。');
  if (n.bread === 'nora') entries.push('诺拉收下半块面包，袖子上还沾着墨。');
  if (n.bread === 'finn') entries.push('面包上最焦的那一块，芬恩留到了收工。');
  if (n.finn) entries.push('芬恩记下了熟客的习惯。可以从柜台托他看铺。');
  if (n.contest) entries.push('铜壶试刀会　' + n.contest.count + ' 刀过绳 · ' + n.contest.score + ' 分' + (n.contest.won ? ' · 榜首' : '') + (n.honor === 'teach' ? '。结识了白羽的绳匠。' : n.display ? '。七号铺的炉印挂上了榜。' : '。'));
  if ((n.nora || n.potter) && !n.lit) entries.push(!n.nora ? '陶匠想给井灯换个罩子，去金狮广场问诺拉该照哪儿。' : !n.potter ? '去铜壶酒馆右边的陶摊，替诺拉找个能照到井绳的灯罩。' : '去铜壶酒馆外的井边，试挂灯罩。');
  if (n.meet) entries.push('和' + partners[n.meet] + '约在铜壶酒馆左下方的河街栏杆边。');
  else if (n.partner) entries.push((n.engaged ? '与' : '在和') + partners[n.partner] + (n.engaged ? '订下了婚约。' : '交往。'));
  else if (n.lit) entries.push('井边的灯亮了。可以找诺拉或尤安一起去河街看灯。');
  if(n.breadRun)entries.unshift(n.breadRun==='make'?'粮车换了新箍。下次车夫给我留座。':'旧钉敲直了，车夫把两截断头留给我。');
  if(n.pitLamp)entries.unshift(n.pitLamp==='make'?'井边的灯罩有了第二盏，挂在矿井入口。':'蒂娅在蓝灯绳上打了一个结，换班也能挂准。');
  if(n.court)entries.unshift((n.court.mode==='joint'?'金狮和街灯共同署名。':'街灯领办王室换防。')+(n.court.paid?'三路的回单齐了，铺里多了三枚签印。':'去七号铺柜台查三处签收。'));
  if(n.home && n.engaged && n.partner===n.home.who)entries.unshift('和'+partners[n.partner]+'住在七号铺。'+(n.home.shift==='morning'?'开炉前':'收工后')+'去柜台吃饭。');
  return entries;
}
