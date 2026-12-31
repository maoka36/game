// 台词表。镜头、角色、台词、动作、哪里可以打断，都在这里改。代码只认编号，配音也按编号对。
//   who   nora / maeve / finn / hark / eileen / hero（掌柜，名字用玩家自己的）
//   face  说这句时头像框里的样子
//   stay  字全出来以后再停几秒（另按字数加阅读时间）
//   cut   点一下能不能跳到下一句。false 是动作还没做完，点了也要等动作
//   note  给配音看的语气
export const LINES = {
  // F · 后屋接票
  r1: { shot: 'F01 桌边', who: 'maeve', face: 'talk', text: '哈克队长验过，我就请你入会。', act: '梅芙看着掌柜，单子还在桌上', stay: 0.7, cut: true, note: '平静，说定了的口气' },
  r2: { shot: 'F02 手和单子', who: 'maeve', face: 'calm', text: '先看清楚，再点头。', act: '掌柜捏住单子一角往回带，梅芙的拇指还压着', stay: 0.8, cut: true, note: '不催，慢一点' },
  r3: { shot: 'F02 手和单子', who: 'hero', face: { brow: 'calm', eyes: 'down', mouth: 'open' }, text: '看清了。这一把，我来打。', act: '掌柜握稳，纸边皱了一下。梅芙这才松手', stay: 0.7, cut: true, note: '踏实，不高声' },
  r4: { shot: 'F03 梅芙近脸', who: 'maeve', face: 'soft', text: '料只有这一份。打坏了也拿回来，我得看看坏在哪儿。', act: '她收回手，眼神松下来', stay: 1, cut: true, note: '前半句认真，后半句放软' },
  r5: { shot: 'F04 背料', who: 'nora', face: 'proud', text: '沉吧？回铺子的路你认得，我就不送啦。', act: '掌柜背起料，身子一沉，站稳', stay: 0.7, cut: true, note: '打趣，轻快' },
  // F · 芬恩示范
  f0: { shot: '进铺', who: 'finn', face: 'calm', text: '回来啦！料搁铁砧边上吧。', act: '气泡，不锁操作', stay: 0, cut: true, note: '隔着屋子喊' },
  f1: { shot: 'F05 放料递票', who: 'finn', face: 'oh', text: '这座塔……是巡防队的印！', act: '芬恩接过单子，凑近看印', stay: 0.7, cut: true, note: '先小声念，后面扬起来' },
  f2: { shot: 'F05 放料递票', who: 'hero', face: 'calm', text: '给艾琳打的。她左手得举盾。', act: '掌柜抬左手比了一下', stay: 0.7, cut: true, note: '' },
  f3: { shot: 'F06 举桶盖', who: 'finn', face: 'calm', text: '你看，我这只手举着盾呢。', act: '芬恩左手举起桶盖，右手摸到腰上的长柄', stay: 0.6, cut: true, note: '认真演示，不是逗乐' },
  f4: { shot: 'F07 盾沿', who: 'finn', face: 'oh', text: '布兰那种长柄，一拔就磕上了。', act: '柄尾撞到桶盖边，当的一声，桶盖一晃', stay: 0.8, cut: true, note: '被震了一下，有点窘' },
  f5: { shot: 'F07 盾沿', who: 'finn', face: 'calm', text: '还剩几只手拔剑？', act: '桶盖不动，右手空着张开', stay: 0.7, cut: true, note: '问完停住，等人答' },
  f6: { shot: 'F08 对照', who: 'hero', face: { brow: 'up', eyes: 'calm', mouth: 'corner' }, text: '一只。柄就留一只手的。', act: '两把剑的剪影，长柄两只手，短柄一只手', stay: 0.9, cut: true, note: '想明白了' },
  f7: { shot: 'F09 去开炉', who: 'finn', face: 'smile', text: '那我去把火捅旺！', act: '换短柄再拔一次，没碰着。芬恩放下桶盖往炉边走', stay: 0.6, cut: true, note: '来劲了' },
};
export const TICKET = ['巡防剑一把', '街灯出料', '哈克验剑'];
