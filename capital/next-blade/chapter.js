// Only the persistent campaign owns the order. Scenes never create goods or pay gold.
import {
  acceptTrial, createMaeveTrialGrant, getTrialStatus, previewTrial, submitTrial,
  recordTrialEileenCheck,
} from '../../docs/collab/gemini/world/src/second-commission.js';
import { getWorldState, getWorldPersistenceStatus, commitAtomicWorldTx } from '../../docs/collab/gemini/world/src/state.js';
import { mountSecondForge } from '../second-forge/index.js';
import { createSecondScenes } from './second-scenes/index.js';
import { createRoad } from './road/index.js';
import { lastPage } from './ui.js';

const LAMP = 'lamp-backroom';
const carryGoal = '回七号铺 · 打巡防剑', forgeGoal = '开炉 · 单手巡防剑', streetGoal = '出门 · 看艾琳试剑';
const verified = st => st.settled && st.receiptNo && st.boundItem && st.itemId === st.facts.itemId;

export function createChapter(show, { T, A, calm, setGoal, checkpoint }) {
  A.hark = show.actor('hark', { label: '哈克', r: 19, on: false });
  A.eileen = show.actor('eileen', { label: '艾琳', r: 19, on: false });
  const scenes = createSecondScenes(show, {
    calm, actors: A, light: item => item.weight < order.eileenComfort.min, hero: () => ({ name: getWorldState().smith.name }), onGoal: setGoal,
    goalAt(st) {
      const r = document.getElementById('viewport-wrap').getBoundingClientRect();
      const b = st.el.getBoundingClientRect(), d = (devicePixelRatio || 1) / st.k;
      return [(r.left - b.left + 60) * d, (r.top - b.top + 74) * d];
    },
  });
  const road = createRoad(show, { A, calm, summary, setGoal });
  let order = null, modal = null, replayFrom = null;
  const active = () => !!order;
  const staging = () => ['signed', 'patrol', 'ending'].includes(T.phase);
  function phase(name, goal) {
    T.phase = name;
    if (goal !== undefined) setGoal(goal);
  }
  function save(name, goal) {
    phase(name, goal);
    checkpoint(name);
  }
  function prompt(opts) {
    show.held = true;
    const release = fn => () => { show.held = false; fn?.(); };
    lastPage({ ...opts, onAgain: release(opts.onAgain), onStay: release(opts.onStay) });
  }
  function conflict() {
    if (getWorldPersistenceStatus().reason !== 'external_change') return false;
    prompt({ title: '这份手记在另一页更新了', text: ['重新读档，再接着上次的进度走。'],
      again: '重新读档', onAgain: () => location.reload(), stay: '稍后再读' });
    return true;
  }
  async function accept() {
    if (conflict()) return;
    const result = acceptTrial({ grant: createMaeveTrialGrant(), draftPolicy: 'preserve', allowWithOtherActiveOrder: true });
    order = getTrialStatus();
    if (!order.active || !result.ok) {
      order = null;
      prompt({ title: '还没收下这份料', text: ['委托没能记进手记。检查浏览器能否保存进度，再试一次。'],
        again: '重新接单', onAgain: accept, stay: '重新读档', onStay: () => location.reload() });
      return;
    }
    phase('receive');
    await scenes.receive(order.facts, { said: true });
    save('carry', carryGoal);
  }
  function forgeGoalFor(st) {
    return st.canSubmit ? '请哈克验剑' : st.canResumeForge ? '回铁砧 · 继续锻造' : forgeGoal;
  }
  async function teach() {
    phase('finn');
    await scenes.finn(order.facts);
    save('forge', forgeGoalFor(order));
  }
  function openForge() {
    if (modal || show.locked || T.phase !== 'forge' || conflict()) return;
    show.held = true;
    const host = document.createElement('section');
    host.className = 'nb-workbench';
    document.getElementById('world-app').append(host);
    const refresh = () => { order = getTrialStatus(); setGoal(forgeGoalFor(order)); };
    function close() {
      modal.unmount(); modal = null; host.remove(); show.held = false;
      refresh();
    }
    modal = mountSecondForge(host, {
      benchParent: host, onClose: close, onStateChange: refresh,
      onInspect(itemId) { close(); inspect(itemId); },
    });
  }
  async function inspect(itemId) {
    if (T.phase !== 'forge' || conflict()) return;
    const st = getTrialStatus();
    if (!st.canSubmit || itemId !== st.itemId) return;
    const result = previewTrial({ itemId });
    if (!result.eligible) { show.talk('hero', result.reasonText); return; }
    // The ingots have become this blade. Don't leave a second bundle on the floor.
    for (let i = show.things.length - 1; i >= 0; i--) {
      if (show.things[i].id === 'ss-pack') show.things.splice(i, 1);
    }
    phase('inspect', '');
    const played = await scenes.inspect(st.boundItem, { ok: result.eligible });
    if (!played.ok) { phase('forge', forgeGoalFor(st)); return; }
    sign(itemId);
  }
  async function sign(itemId) {
    phase('forge', '请哈克验剑');
    if (conflict()) return;
    const result = submitTrial({ itemId });
    order = getTrialStatus();
    if (!result.ok || !verified(order) || order.itemId !== itemId) {
      scenes.inspect.leave();
      prompt({ title: '签收还没记下', text: ['先别交剑。腾出存储空间，再请哈克签收。'],
        again: '重试签收', onAgain: () => sign(itemId), stay: '先收好剑' });
      return;
    }
    phase('sign', '');
    await scenes.inspect.sign(order.boundItem, { receiptNo: order.receiptNo, paidGold: order.paidGold });
    scenes.inspect.leave();
    save('signed', streetGoal);
  }
  async function patrol() {
    if (!verified(order) || show.locked) return;
    if (road.active() && show.area === 'shop') replayFrom = {x:show.me.x, y:show.me.y};
    phase('patrol', '');
    await scenes.patrol(order.boundItem);
    finishPatrol();
  }
  async function finishPatrol() {
    if (conflict()) return;
    if (!order.crossCheck.eileenSeen && !recordTrialEileenCheck().ok) {
      prompt({ title: '试剑记录还没写下', text: ['哈克已经签收，工钱在账上。腾出一些存储空间后，再记下艾琳的试剑结果。'],
        again: '重试记录', onAgain: finishPatrol, stay: '稍后再试',
        onStay: () => { phase('signed', streetGoal); show.enter('shop', 214, 449); } });
      return;
    }
    order = getTrialStatus();
    // A reload can go straight from the receipt to the street. The hall
    // sheet only has desk poses. Walking always uses the outdoor sheet.
    A.maeve.pack = 'cast';
    A.maeve.sprite = null;
    phase('ending');
    await scenes.ending(order.boundItem);
    phase('done', '');
    if (replayFrom) {
      show.enter('shop', replayFrom.x, replayFrom.y);
      replayFrom = null;
    }
    if (!road.active()) checkpoint('done');
    summary();
  }
  function summary() {
    const grip = order.handle === 'leather' ? '皮缠柄' : '木柄';
    const light = order.weight < order.eileenComfort.min;
    prompt({ title: '第一章 · 下一把剑', ticket: ['街灯公会　·　哈克签收', order.receiptNo + '　实收 ' + order.paidGold + ' 金'],
      text: ['单手巡防剑　' + grip + '　重 ' + order.weight,
        light ? '艾琳说轻了点。下回留够十一，她举着盾也能使得稳。' : '艾琳连拔两次剑，左手的盾纹丝没动。',
        '梅芙留下一封请柬。入会的事，等你自己决定。'],
      proceed: true, again: '重看试剑', onAgain: patrol, stay: '继续开店',
      onStay: () => {
        if (getWorldState().nextBlade !== 'roam') {
          const tx = commitAtomicWorldTx(st => { st.nextBlade = 'roam'; st.social.smallGuild.name = '街灯公会'; return { ok: true }; });
          if (!tx.ok) { summary(); return; }
        }
        if (show.area !== 'shop' && !getWorldState().lea.deliveredItemId) show.talk('hero', '柜台来了个牵马的姑娘。回去瞧瞧。', 3);
        road.update();
      } });
  }
  function restore() {
    const st = getTrialStatus(), part = getWorldState().nextBlade;
    if (!st.active) return false;
    if (st.stage === 'delivered' && !verified(st)) {
      prompt({ title: '收据和剑对不上', text: ['手记里有交剑记录，但查不到对应的剑或收据。先保留这份进度，暂缓结算。'],
        again: '重新读档', onAgain: () => location.reload(), stay: '先在城里走走' });
      phase('paused', '查看手记 · 待核对');
      return true;
    }
    order = st;
    Object.assign(T, { hooks: true, sign: 0, card: 1, queue: 'done', met: true, table: 'done' });
    show.held = false;
    if (verified(st)) {
      if (part === 'roam' && st.crossCheck.eileenSeen) {
        phase('done', '');
      } else if (part === 'done' && st.crossCheck.eileenSeen) {
        phase('done', ''); show.enter('capital', 186, 402); summary();
      } else {
        phase('signed', streetGoal); show.enter('shop', 214, 462); show.face('down');
      }
    } else if (st.canResumeForge || st.canSubmit || part === 'forge') {
      phase('forge', forgeGoalFor(st)); show.enter('shop', 217, 375); show.face('up');
      scenes.finn.prepare();
    } else {
      phase('carry', carryGoal);
      // Keep the last street position on the walk home. An interrupted handover
      // itself restarts at the table with the one accepted order.
      if (part !== 'carry' || !['capital', 'shop', LAMP].includes(show.area)) {
        show.enter(LAMP, 136, 273);
      }
      if (show.area === 'shop') scenes.finn.prepare();
      show.face(show.area === 'shop' ? 'up' : 'down');
      scenes.state.pack = 'back'; scenes.state.slip = 'apron'; scenes.carry(true);
    }
    return true;
  }
  function entered(area) {
    if (T.phase === 'done' && road.active()) return;
    if (!active() || show.locked) return;
    if (area !== LAMP) A.nora.on = false;
    if (area !== 'shop') A.finn.on = false;
    if (area === 'shop' && ['carry', 'forge', 'done'].includes(T.phase)) scenes.finn.prepare();
    if (area === 'shop' && T.phase === 'carry') show.talk('finn', scenes.lines.f0.text, 3);
    if (area === 'capital' && T.phase === 'signed') scenes.patrol.prepare(order.boundItem);
    if (area !== 'capital' && T.phase === 'signed') A.eileen.on = false;
  }
  function each() {
    if (!active() || show.locked || show.held) return;
    if (T.phase === 'done') road.update();
    if (T.phase === 'carry' && scenes.finn.near()) teach();
    if (T.phase === 'signed' && scenes.patrol.near()) patrol();
  }
  function hint({ location: { area, x, y, streetSide } }) {
    if (T.phase === 'done' && road.active()) return road.goal().hint;
    if (T.phase === 'done') return '第一章完 · 铺里可看请柬';
    if (T.phase === 'signed') return area === 'shop' ? '往下出门，艾琳在等你' : '去七号铺门口找艾琳';
    if (area === LAMP) return '往下出门，回河边';
    if (area === 'capital') {
      if (streetSide === 'back') return x > 1240 ? '沿河往左，找拱门' : '往下穿过拱门';
      if (x > 1150 && y < 410) return '顺着墙往下，到广场';
      return x > 420 ? '沿街往左，回铁匠街' : '走近七号铺的门';
    }
    if (area === 'shop') return T.phase === 'carry' ? '走到铁砧边，找芬恩' : '靠近铁砧，点下方金色按钮';
    return '从正门回铁匠街';
  }
  function offer(q) {
    if (!active()) return;
    if (T.phase === 'done') {
      const action = road.offer(q);
      if (action !== undefined) return action;
    }
    const action = (label, key) => ({ ...q, label, action: 'chapter-' + key });
    if (q.id === 'shop-anvil') return T.phase === 'forge' ? action(forgeGoalFor(order), 'forge') : null;
    if (q.id === 'shop-counter') return T.phase === 'done' ? action('看请柬 · 重温试剑', 'summary') : null;
    if (q.id === 'npc-eileen-patrol' && T.phase === 'done') return action('问艾琳用得怎样', 'eileen');
    if (q.id === 'shop-apprentice') return action('和芬恩说话', 'finn');
    if (q.id === 'maeve') return action('和梅芙说话', 'maeve');
    if (q.id === 'guild-door') return { ...q, label: '进入金狮大厅' };
  }
  function interact(q) {
    if (T.phase === 'done' && road.interact(q)) return true;
    switch (q.action) {
      case 'chapter-forge': openForge(); break;
      case 'chapter-summary': summary(); break;
      case 'chapter-eileen': show.talk('hero', order.weight < order.eileenComfort.min ? '那把轻剑一拔就出来了，艾琳连盾都没放下。' : '是我的炉印。那把剑已经跟着她巡街了。'); break;
      case 'chapter-finn': show.talk('finn', order.settled ? '以后巡街，咱能认出自己的剑了。' : '单手握，另一只手还得举盾呢。'); break;
      case 'chapter-maeve': show.talk('maeve', order.settled ? '艾琳出门时还摸了两次剑柄呢。' : '一把就够了。让艾琳试试你的手艺。'); break;
      default: return false;
    }
    return true;
  }
  const notes = () => !order ? [] : [
    ...(order.settled ? [] : ['巡防剑只留一手的柄。成剑重 9 到 15，至少用一份精钢。']),
    ...(verified(order) ? ['哈克已签收，工钱 ' + order.paidGold + ' 金。收据 ' + order.receiptNo + '。'] : []),
  ];
  return { road, accept, active, staging, each, entered, hint, interact, notes, offer, ready: scenes.ready, restore };
}
