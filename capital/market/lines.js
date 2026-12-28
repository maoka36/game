// Market conversation only reads the same verified display as the rack.
// Never issue an item, record a visit for Eileen, or imply a second sword.
import { queryGuildRoomDisplays } from '../../docs/collab/gemini/world/src/city-life-facts.js';

export function marketLines(area, key, state) {
  if (area !== 'bakery-front' && area !== 'kettle-tavern') return;
  const rack = queryGuildRoomDisplays(state).byKey['lamp-backroom/rack'];
  const done = rack.state === 'delivered';
  const patrol = done && state.cityLife?.eileenSwordSeenItemId === rack.itemId;
  if (area === 'bakery-front') {
    switch (key) {
      case 'counter': return done
        ? ['小麦面包，两个一包。', '有一包写着「铁匠街七号」。']
        : ['圆的是甜的，长的是咸的。', '窗边那盘留给早班。'];
      case 'oven': return ['火从这边添。', '隔壁梅芙的椅背总是热的。'];
      case 'inner': return ['门闩在那一面。', '出门往左，河边绿灯底下还有扇门。'];
      case 'baker': return done
        ? ['七号铺的？梅芙说你会来。', '早班的面包，往后也给你留一个。']
        : ['找梅芙啊？得从河边进去。', '要是闻见烤焦的味儿，替我喊她一声。'];
    }
  } else {
    switch (key) {
      case 'hearth': return ['壶嘴冒着苹果皮的香气。'];
      case 'shelf': return ['最上头空了一格。', '少的那把铜壶，挂在门外。'];
      case 'barkeep': return patrol
        ? ['艾琳说你认得出自己打的剑。', '我也认得。上回她把剑鞘磕在这儿。']
        : done ? ['你找那把巡防剑？', '沿街回广场，看看南边的巡哨。']
          : ['火边那张椅子空着。', '坐一会儿吧，鞋底都湿了。'];
      case 'patron': return patrol
        ? ['她肯让你看腰上的家伙？', '我给她撑了三年船，只摸过剑鞘。']
        : ['喝完这杯我就回船上。', '……这句话我刚才说过了吧？'];
    }
  }
}
