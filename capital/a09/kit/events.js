// 稳定的人物 ID 和事件 ID。接入方只认这里的名字，不要拿台词、显示名去配。
export const PEOPLE = ['smith', 'finn', 'bran', 'lea', 'eileen', 'greven', 'clerk', 'trader', 'carrier', 'nora', 'maeve', 'cat', 'guard', 'baker', 'barkeep', 'fruiter', 'potter', 'shopper', 'patron'];
// 优先级：高的打断低的；同级后来的接上；same key 只算一次
export const PRIO = { idle: 0, notice: 1, watch: 2, own: 3, talk: 4 };
// 每行：[谁, 演哪一段, 晚几秒, 优先级, 条件?]。条件拿到 c = {present, saw, grade, first, buyer, low, walking}
const near = (who) => (c) => c.saw.has(who), told = (who) => (c) => !c.saw.has(who);
export const EVENTS = {
  'forge.miss': [['smith', 'judge-miss', 0, 'own'], ['finn', 'oops', 0.35, 'watch', near('finn')], ['bran', 'look-away', 0.8, 'watch', near('bran')], ['lea', 'wait', 0.9, 'watch', near('lea')]],
  'forge.plain': [['smith', 'judge-plain', 0, 'own'], ['finn', 'peek', 0.5, 'watch', near('finn')], ['bran', 'notice', 0.7, 'notice', near('bran')], ['lea', 'peek', 0.7, 'notice', near('lea')]],
  'forge.fine': [['smith', 'judge-fine', 0, 'own'], ['finn', 'cheer', 1.7, 'watch', near('finn')], ['bran', 'approve', 1.1, 'watch', near('bran')], ['lea', 'lean-in', 0.8, 'watch', near('lea')]],
  'order.first': [['smith', 'first-sale', 0.5, 'own'], ['@buyer', 'receive', 0, 'own'], ['finn', 'cheer', 1.4, 'watch', near('finn')], ['bran', 'approve', 1.6, 'watch', near('bran')]],
  'order.done': [['smith', 'hand-over', 0.3, 'own'], ['@buyer', 'receive', 0, 'own'], ['finn', 'peek', 0.8, 'notice', near('finn')]],
  'order.returned': [['smith', 'take-back', 0, 'own'], ['@buyer', 'awkward', 0.2, 'own'], ['finn', 'quiet', 0.5, 'watch', near('finn')], ['bran', 'look-away', 0.7, 'watch', near('bran')]],
  'bran.mended': [['bran', 'own-sword', 0, 'own'], ['smith', 'watch-bran', 0.9, 'watch'], ['finn', 'peek', 1.2, 'notice', near('finn')]],
  'bran.armed': [['bran', 'try-weight', 0, 'own']],
  'bran.heavy': [['bran', 'too-heavy', 0, 'own']],
  'finn.job': [['finn', 'got-job', 0, 'own'], ['smith', 'nod', 0.2, 'notice']],
  'smith.rest': [['smith', 'wipe', 0, 'idle']],
  'player.near': [['@who', 'notice', 0, 'notice']],
  'player.first': [['@who', 'first-meet', 0, 'notice']], 'player.again': [['@who', 'again', 0, 'notice']],
  'talk.open': [['@who', 'talk', 0, 'talk']], 'talk.close': [['@who', 'after-talk', 0, 'talk']],
  'eileen.sword': [['eileen', 'first-grip', 0, 'own']], 'eileen.mark': [['eileen', 'know-mark', 0, 'own'], ['smith', 'seen', 1.5, 'watch', near('smith')]], 'eileen.hilt': [['eileen', 'touch-hilt', 0, 'idle']]
};
export const forgeEvent = (grade, formed = true) => (!formed ? 'forge.miss' : grade >= 2 ? 'forge.fine' : 'forge.plain');
