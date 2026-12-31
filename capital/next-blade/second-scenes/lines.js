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
  f_weight: { shot: 'F09 读订单', who: 'finn', face: 'calm', text: '哈克收九到十五的。回炉会掉分量，留够十一，艾琳用着才顺手。', act: '指着试单，说成剑的分量', stay: 0.65, cut: true, note: '和掌柜商量，别念数字表' },
  f7: { shot: 'F09 去开炉', who: 'finn', face: 'smile', text: '那我去把火捅旺！', act: '换短柄再拔一次，没碰着。芬恩放下桶盖往炉边走', stay: 0.6, cut: true, note: '来劲了' },
  // G · 哈克验剑
  g1: { shot: 'G01 进门', who: 'hark', face: 'calm', text: '巡防队，哈克。来看剑。', act: '哈克进门，先看手里的剑，再看人。艾琳跟在后面', stay: 0.6, cut: true, note: '短，不摆架子' },
  g2: { shot: 'G01 进门', who: 'hero', face: 'calm', text: '刚磨好。您看。', act: '掌柜双手把剑递过去', stay: 0.5, cut: true, note: '' },
  g3: { shot: 'G02 看刃', who: 'hark', face: 'look', text: '窗边亮，借个光。', act: '剑横在眼前，一道光从剑根走到剑尖，手不碰刃', stay: 0.6, cut: true, note: '自言自语' },
  g_two: { shot: 'G05 毛病', who: 'hark', face: 'stern', text: '这一截是给第二只手留的。她那只手举着盾。', act: '一只手握住，剩下半截空柄', stay: 1, cut: true, note: '讲理，不训人' },
  g_heavy: { shot: 'G05 毛病', who: 'hark', face: 'stern', text: '举得起。可巡一夜的街，剑尖会往下掉。', act: '单手平举，剑尖一点点沉下去', stay: 1, cut: true, note: '讲理，不训人' },
  g_light: { shot: 'G05 毛病', who: 'hark', face: 'stern', text: '太轻了。磕上铁甲，先弹开的是剑。', act: '手腕一抖，剑身晃个不停', stay: 1, cut: true, note: '讲理，不训人' },
  g_steel: { shot: 'G05 毛病', who: 'hark', face: 'look', text: '光走到这儿就散了。钢不够，刃口软。', act: '光停在刃中间，他的眼睛也停在那儿', stay: 1, cut: true, note: '讲理，不训人' },
  g_other: { shot: 'G05 毛病', who: 'hark', face: 'stern', text: '这儿还差一点。', act: '看向出问题的地方。具体原因由外面给', stay: 1, cut: true, note: '讲理，不训人' },
  g4: { shot: 'G06 退回', who: 'hark', face: 'soft', text: '剑你留着。改好了叫我，我再跑一趟。', act: '柄朝前递回来，单子原样收起，没盖章', stay: 0.8, cut: true, note: '给人留路' },
  g5: { shot: 'G06 退回', who: 'hero', face: { brow: 'knit', eyes: 'down', mouth: 'calm' }, text: '明白，就改这一处。', act: '掌柜接回剑，低头看那一处', stay: 0.6, cut: true, note: '服气，不丧气' },
  g6: { shot: 'G04 试握', who: 'hark', face: 'calm', text: '不沉手，也不飘。', act: '单手一举，剑尖停得稳稳的', stay: 0.6, cut: true, note: '' },
  g7: { shot: 'G07 验完', who: 'hark', face: 'soft', text: '行。等我落了笔，剑就是她的。', act: '剑还在哈克手里。停在这儿等签收', stay: 0.7, cut: true, note: '认可，压着没多夸' },
  g8: { shot: 'G08 签收', who: 'hark', face: 'look', text: '街灯出的料，七号铺打的剑。哈克，收。', act: '写下名字，红印「收」落在单子上', stay: 0.7, cut: true, note: '边写边念' },
  g9: { shot: 'G09 交剑', who: 'hark', face: 'soft', text: '艾琳，你的剑。', act: '同一把剑，柄朝艾琳递过去', stay: 0.5, cut: true, note: '' },
  g10: { shot: 'G09 交剑', who: 'eileen', face: 'calm', text: '柄上有炉印……是七号铺的。', act: '她先看剑柄，再抬头', stay: 0.9, cut: true, note: '小声，舍不得移开眼' },
  // H · 艾琳试剑、梅芙邀请、收章
  h1: { shot: 'H01 门口', who: 'eileen', face: 'calm', text: '我先试一下。', act: '艾琳左手把盾提到平时的高度，右手摸到柄', stay: 0.4, cut: true, note: '说给自己听' },
  h_low: { shot: 'H03 看向掌柜', who: 'eileen', face: 'smile', text: '轻了点儿。你看，盾不用放下了。', act: '第二次拔完，她才转头。盾还举着', stay: 1, cut: true, note: '重 9–10 用。是实话，不是嫌弃' },
  h_mid: { shot: 'H03 看向掌柜', who: 'eileen', face: 'joy', text: '掌柜的，你看！盾都没动。', act: '第二次拔完，她才转头。盾还举着', stay: 1, cut: true, note: '重 11–15 用。忍不住高兴' },
  h2: { shot: 'H03 看向掌柜', who: 'hero', face: 'smile', text: '那就对了。', act: '掌柜点头', stay: 0.6, cut: true, note: '松一口气' },
  h3: { shot: 'H04 梅芙来了', who: 'maeve', face: 'calm', text: '哈克的字，我看见了。', act: '梅芙从街那头走来，先看艾琳腰上的剑', stay: 0.7, cut: true, note: '平静' },
  h4: { shot: 'H05 请柬', who: 'maeve', face: 'soft', text: '说过的话，我亲自来兑现。这是请你入会的帖子。', act: '绿灯请柬递到掌柜手里', stay: 0.9, cut: true, note: '郑重，声音不高' },
  h5: { shot: 'H05 请柬', who: 'maeve', face: 'talk', text: '进不进，你慢慢想。灯给你留着。', act: '她先松手，这回没压着', stay: 0.9, cut: true, note: '和接票那次相反：痛快松手' },
  h6: { shot: 'H06 回头', who: 'eileen', face: 'calm', text: '掌柜的，明天我能带同伴来吗？', act: '艾琳走出几步，又回头', stay: 0.9, cut: true, note: '有点不好意思' },
  h7: { shot: 'H06 回头', who: 'hero', face: 'smile', text: '来吧，钩子还空着呢。', act: '掌柜往铺里那排空钩看了一眼', stay: 0.9, cut: true, note: '接住开头那只空钩' },
};
export const TICKET = ['巡防剑一把', '街灯出料', '哈克验剑'];
