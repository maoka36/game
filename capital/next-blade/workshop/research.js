// A pattern describes a range, never a fixed roll. All hints and the finished
// item use the same tests. Weight is always the real post-trim weight at commit.
export const patterns = [
  {
    patternId:'red_weir', name:'赤堤', clue:'布兰的车轮箍',
    line:'“切开甲壳，再劈一回才知道刃口撑不撑得住。”',
    hint:'把一炉赤铜钢用完，余下先放四份精钢，再用轻铁填芯。',
    summary:'双手木柄 · 留脊、平直护手 · 轻铁≥2、赤铜钢≥3、精钢≥4 · 重14–18',
    effect:'耐久上限 +12，锋利度 −1.5',
    profileId:'armorPiercer',handle:'wood',ridge:true,guard:'standard',min:14,max:18,
    needs:[['iron',2],['redCopperSteel',3],['steel',4]],durability:12,sharpness:-1.5,
  },
  {
    patternId:'reed_glow', name:'流萤', clue:'巡夜人的银扣',
    line:'“一只手提灯，一只手握剑。走一整夜，越轻越好。”',
    hint:'一炉羽钢加一份银。四份轻铁撑住剑芯，最后试两份秘银。',
    summary:'单手皮缠柄 · 普通脊内折 · 轻铁≥3、羽钢≥3、银≥1 · 重9–12 · 坯锋≥26',
    effect:'锋利度 +2，耐久上限 −9',
    profileId:'light',handle:'leather',ridge:false,guard:'inward',min:9,max:12,edge:26,
    needs:[['iron',3],['featherSteel',3],['silver',1]],durability:-9,sharpness:2,
  },
  {
    patternId:'watch_light', name:'长明', clue:'灯架上的铜套',
    line:'“铜套坏了就换一只，没必要把整盏灯拆了。”',
    hint:'先试三份金辉钢、两份铜，其余填轻铁。多出的金辉钢留给下炉。',
    summary:'单手木柄 · 留脊、平直护手 · 轻铁≥4、金辉钢≥3、铜≥2 · 重12–15',
    effect:'修理少 4 金（至少 3 金），耐久上限 +6',
    profileId:'light',handle:'wood',ridge:true,guard:'standard',min:12,max:15,
    needs:[['iron',4],['goldGleamSteel',3],['copper',2]],durability:6,repair:-4,
  },
];
export function checkPattern(p,mix,m,weight=m.weight) {
  const steel=p.needs.every(([id,n])=>m.counts[id]>=n);
  return [
    [m.slotCount===10 && steel,'炉料',p.needs],
    [mix.profileId===p.profileId && mix.handle===p.handle,'握法',p.profileId==='light'?'单手':'双手',p.handle==='wood'?'木柄':'皮缠柄'],
    [mix.ridge===p.ridge && mix.guard===p.guard,'装法',p.ridge?'留脊':'普通脊',p.guard==='inward'?'护手内折':'平直护手'],
    [weight>=p.min && weight<=p.max,'成剑重',p.min+'–'+p.max,'坯重 '+m.weight],
    ...p.edge ? [[m.sharpness>=p.edge,'坯锋利度','≥'+p.edge,'当前 '+m.sharpness]] : [],
  ];
}
export function matchPattern(mix,metrics,weight) {
  return patterns.find(p=>checkPattern(p,mix,metrics,weight).every(([ok])=>ok));
}
export function finishPattern(mix,metrics,t) {
  const p=t.formed && matchPattern(mix,metrics,t.finalWeight);
  if(!p) return {technique:t};
  const technique={...t, durability:Math.max(12,t.durability+p.durability),
    finalSharpness:Math.max(1,+(t.finalSharpness+(p.sharpness||0)).toFixed(1)),
    repairCost:Math.max(3,t.repairCost+(p.repair||0))};
  return {technique, workshopPattern:{patternId:p.patternId,name:p.name,craftRange:{summary:p.summary}}};
}
