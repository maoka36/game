import { weatherAt } from './next-blade/road/climate.js';
import { updateSoundscape } from './forge/valley/score.js';
import { movementAudio } from './forge/movement-audio.js';
import { patrolReady } from './patrol/eileen.js';
import { installOutdoorSmith } from './field.js';
import { installInterface } from "./interface.js";
import polish from "./interface.css?inline";
import { dialoguePortrait } from './faces/dialogue.js';
import { moods, facesReady } from './faces/patches.js';
import { installForgeBoard } from './pixel/forge-board.js';
import boardCss from './pixel/forge-board.css?inline';
import skinCss from './pixel/forge-skin.css?inline';
import { INTERIORS } from '../docs/collab/gemini/world/src/interiors.js';
import { mutateWorld, getWorldState } from '../docs/collab/gemini/world/src/state.js';
import { ORDER_SLIPS } from '../docs/collab/gemini/world/src/forge-data.js';
import css from './pixel/pixel-ui.css?inline';
import { createStory, openBench } from './forge/index.js';
import forgeCss from './forge/forge.css?inline';
import { installPixelShop } from './pixel/pixel-shop.js';
import { forgeContext } from './pixel/pixel-forge.js';
import { installPixelIcons } from './pixel/pixel-icons.js';
import { registerPixelSwords } from './pixel/pixel-sword.js';
import { registerPixelCard } from './pixel/pixel-card.js';
import shop from './pixel/art/shop.png?inline';
import people from './pixel/art/people.png?inline';
import meta from './pixel/art/people.json';
import bg from './pixel/art/card-bg.png?inline';
import fg from './pixel/art/card-lea.png?inline';
import { installPixelDistrict } from './royal/play/pixel-district.js';
import f0 from './royal/play/art/front0.png?inline'; import f1 from './royal/play/art/front1.png?inline'; import f2 from './royal/play/art/front2.png?inline'; import f3 from './royal/play/art/front3.png?inline'; import f4 from './royal/play/art/front4.png?inline';
import back from './royal/play/art/back.png?inline';
import { composeMarket } from './market/play/compose.js';
import market from './market/market.json';
import marketFont from './market/play/font.css?inline';
import bakery from './market/play/art/bakery-front.png?inline';
import bakeryCut from './market/play/art/bakery-front-occ.png?inline';
import tavern from './market/play/art/kettle-tavern.png?inline';
import tavernCut from './market/play/art/kettle-tavern-occ.png?inline';
import cuts from './market/play/art/cut.json';
import { marketLines } from './market/lines.js';
import hall from './halls/play/art/royal-hall.png?inline'; import hallOcc from './halls/play/art/royal-hall-occ.png?inline'; import lamp from './halls/play/art/lamp-backroom.png?inline'; import lampOcc from './halls/play/art/lamp-backroom-occ.png?inline'; import cutMeta from './halls/play/art/cut.json';
import crew from './halls/play/art/people.png?inline'; import crewMeta from './halls/play/art/people.json'; import overlays from './halls/play/art/overlays.png?inline'; import over from './halls/play/art/overlays.json';
import data from './halls/rooms.json'; import hallsCss from './halls/play/halls.css?inline'; import fontCss from './halls/play/font.css?inline';
import { installPixelRooms } from './halls/play/pixel-rooms.js'; import { installDoors } from './halls/play/doors.js';
import { inspectPatrolRack } from '../docs/collab/gemini/world/src/chapter1-overlays.js';
import { bootWorld } from '../docs/collab/gemini/world/src/boot.js';
import { configureWorldProfile, subscribeWorld } from '../docs/collab/gemini/world/src/state.js';
import { queryGuildRoomDisplays } from '../docs/collab/gemini/world/src/city-life-facts.js';
import { northGate, restoreScene, streetStops, patrolLookX } from './space.js';

// An isolated trial page may hand in its own staging. The game itself never sets this.
const sample = globalThis.__CAPITAL_SAMPLE__;
const bakeryRoom = market.rooms['bakery-front'];
// Keep the bread basket reachable beside the baker, independent of the talk target.
const allRooms = {
  ...data.rooms, ...market.rooms,
  'bakery-front': {
    ...bakeryRoom, points: {
      ...bakeryRoom.points, counter: { ...bakeryRoom.points.counter, at: [216, 251] },
    },
  },
};
function createArt({ front5, occ, scene, folk, folkMeta }) {
  const front = [f0, f1, f2, f3, f4, front5];
  const streetArt = { front, back, occ, scene, people, meta, folk, folkMeta };
  const roomArt = {
    ...streetArt, rooms: allRooms, marketLines,
    base: { 'royal-hall': hall, 'lamp-backroom': lamp, 'bakery-front': bakery, 'kettle-tavern': tavern },
    cut: { 'royal-hall': hallOcc, 'lamp-backroom': lampOcc, 'bakery-front': bakeryCut, 'kettle-tavern': tavernCut },
    cutMeta: { ...cutMeta, ...cuts }, crew, crewMeta, overlays, overMeta: over.states, cardMeta: over.cards, propMeta: over.props,
  };
  return { roomArt, streetArt };
}
const splash = document.getElementById('load');
function prepare() {
  configureWorldProfile({ storageKey: sample?.storageKey || 'forge_world_v01', areas: ['capital', ...Object.keys(allRooms)], shopSpawn: { x: 236, y: 462 } });
}

function install({ streetArt, roomArt }, { WorldEngine, WorldRenderer, showToast }) {
  const core = { WorldEngine, WorldRenderer, INTERIORS, getWorldState, mutateWorld, stage: sample?.stage };
  INTERIORS.capital = { id: 'capital', name: '晨曦王都', entrySpawn: { x: 160, y: 356 }, obstacles: [], interactables: [] };
  sample?.seed?.();
  const s = getWorldState();
  restoreScene(s, allRooms);
  const smith = installPixelShop(core, { shop, people, meta });
  const district = installPixelDistrict(core, streetArt, { onEdge: showToast, cityOnly: sample?.cityOnly });
  const doors = installDoors(core, { shop:smith, capital:district.hero });
  const rooms = installPixelRooms(core, roomArt, { district, pop: showToast });
  const steps = movementAudio(allRooms);
  let quietSteps = true;
  installOutdoorSmith(core, { people, meta }, (location, dt, pose) => steps(location, quietSteps, dt, pose));
  rooms.sync(queryGuildRoomDisplays(s));
  moods.observe(s);
  subscribeWorld(st => {
    rooms.sync(queryGuildRoomDisplays(st), true);
    moods.observe(st);
  });
  WorldEngine.prototype.holdCompanion = area => area === 'capital' || !!allRooms[area];
  installForgeBoard(document.getElementById('overlay-layer'), getWorldState);
  installPixelIcons(document.getElementById('world-app'));
  registerPixelSwords(window.__CLAUDE_ART_HOOKS__);
  registerPixelCard(window.__CLAUDE_ART_HOOKS__, { bg, fg, order: ORDER_SLIPS.whiteFeather });

  const scenery = {
    forgeContext,
    onUnformed: moods.miss,
    openBench,
    story: createStory({ shop, street: [f0, f1] }, { guildEnding: sample?.guildEnding }),
    beforeRender(st, dt, paused) {
      const area = st.location.area;
      quietSteps = paused || core.stage?.locked;
      // Outside, the renderer advances the gait from the precise world
      // position. The rounded save coordinates can drift on a diagonal.
      if (area !== 'overworld' && area !== 'mine') steps(doors.feet(st.location), quietSteps, dt, core.stage?.heroPose);
      updateSoundscape(st.location, dt, paused || core.stage?.locked, weatherAt(st));
      moods.speaking(area === 'capital' ? district.speaker : allRooms[area] ? rooms.speaker : undefined);
      moods.step(st, dt, paused);
    },
    dialoguePortrait,
    patrolLook: (engine) => engine.area === "capital" ? patrolLookX(engine.playerPos.x) : engine.playerPos.x,
    ...installInterface({ people, meta, hooks: window.__CLAUDE_ART_HOOKS__ }),
    tap(engine) {
      if (engine.area === 'capital') return district.tap();
      return allRooms[engine.area] && rooms.tap();
    },
    interact(q, engine) {
      if (q.action === 'enter-shop') { engine.enterArea('shop'); return true; }
      if (q.action === 'exit-shop') { engine.enterArea('capital', ...streetStops.shop); return true; }
      if (q.action === 'go-north') { engine.enterArea('overworld', ...northGate.outside); showToast('北门外 · 沿路向北，左转去西桥'); return true; }
      if (q.action === 'say') { district.say(q); return true; }
      if (q.action === 'hall-look' && q.key === 'rack' && engine.area === 'lamp-backroom') inspectPatrolRack();
      if (q.action.startsWith('hall-')) { rooms.use(engine, q); return true; }
      if (q.action === 'interact-royal-gutter-nora' || q.action === 'talk-nora') moods.greet('nora');
      if (q.action === 'interact-royal-steps') moods.greet('greven');
      if (q.action === 'interact-maeve-bakery') moods.greet('maeve');
      if (allRooms[engine.area]) rooms.greet(q.id);
      return false;
    },
    inspect(st) {
      return {
        expressions: moods.snapshot(),
        gestures: Object.fromEntries(['smith','eileen','bran','lea','finn'].map(id=>[id,moods.stage.playing(id)?.name])),
        streetSide: st.location.streetSide,
        worldAnchor: { ...st.location.overworldPos },
        decor: { ...rooms.look },
        door: rooms.state().cross?.kind || doors.state().trans?.to || null,
        closeup: rooms.state().card,
        speech: rooms.state().speech,
      };
    },
  };
  return sample?.install?.(core, scenery, { district, rooms, rooms_: allRooms, showToast }) ?? scenery;
}

async function start() {
  document.head.append(Object.assign(document.createElement('style'), {
    textContent: [css, boardCss, skinCss, hallsCss, fontCss, marketFont, polish, forgeCss].join('\n'),
  }));
  const [market] = await Promise.all([composeMarket(), facesReady(), patrolReady()]);
  const art = createArt(market);
  const assets = [shop, people, f0, f1, f2, f3, f4, back, crew, overlays,
    ...Object.values(art.roomArt.base), ...Object.values(art.roomArt.cut)];
  await Promise.all(assets.map(async url => {
    const image = new Image();
    image.src = url;
    await image.decode();
  }));
  bootWorld({
    prepare, install: (core) => install(art, core),
    confirmReset: () => window.confirm('清除本机的「无名铁匠」进度并从头开始？'),
    afterReset: () => location.reload(),
  });
  requestAnimationFrame(() => { splash.remove(); sample?.begin?.(); });
}

start().catch(err => {
  console.error(err);
  splash.textContent = '王都加载中断，请重试。';
  const retry = Object.assign(document.createElement('button'), { textContent: '重新进城' });
  retry.addEventListener('click', () => location.reload());
  splash.append(retry);
});
