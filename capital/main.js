import { installOutdoorSmith } from './field.js';
import { installInterface } from "./interface.js";
import polish from "./interface.css?inline";
import { installForgeBoard } from './pixel/forge-board.js';
import boardCss from './pixel/forge-board.css?inline';
import skinCss from './pixel/forge-skin.css?inline';
import { INTERIORS } from '../docs/collab/gemini/world/src/interiors.js';
import { mutateWorld, getWorldState } from '../docs/collab/gemini/world/src/state.js';
import { ORDER_SLIPS } from '../docs/collab/gemini/world/src/forge-data.js';
import css from './pixel/pixel-ui.css?inline';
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
import f0 from './royal/play/art/front0.png?inline'; import f1 from './royal/play/art/front1.png?inline'; import f2 from './royal/play/art/front2.png?inline'; import f3 from './royal/play/art/front3.png?inline'; import f4 from './royal/play/art/front4.png?inline'; import f5 from './royal/play/art/front5.png?inline';
import back from './royal/play/art/back.png?inline'; import occ from './royal/play/art/occ.png?inline'; import scene from './royal/play/art/scene.json'; import folk from './royal/play/art/folk.png?inline'; import folkMeta from './royal/play/art/folk.json';
import hall from './halls/play/art/royal-hall.png?inline'; import hallOcc from './halls/play/art/royal-hall-occ.png?inline'; import lamp from './halls/play/art/lamp-backroom.png?inline'; import lampOcc from './halls/play/art/lamp-backroom-occ.png?inline'; import cutMeta from './halls/play/art/cut.json';
import crew from './halls/play/art/people.png?inline'; import crewMeta from './halls/play/art/people.json'; import overlays from './halls/play/art/overlays.png?inline'; import over from './halls/play/art/overlays.json';
import data from './halls/rooms.json'; import hallsCss from './halls/play/halls.css?inline'; import fontCss from './halls/play/font.css?inline';
import { installPixelRooms } from './halls/play/pixel-rooms.js'; import { installDoors } from './halls/play/doors.js';
import { inspectPatrolRack } from '../docs/collab/gemini/world/src/chapter1-overlays.js';
import { bootWorld } from '../docs/collab/gemini/world/src/boot.js';
import { configureWorldProfile, subscribeWorld } from '../docs/collab/gemini/world/src/state.js';
import { queryGuildRoomDisplays } from '../docs/collab/gemini/world/src/city-life-facts.js';
import { northGate, restoreScene, streetStops } from './space.js';

const front = [f0, f1, f2, f3, f4, f5];
const streetArt = { front, back, occ, scene, people, meta, folk, folkMeta };
const roomArt = {
  ...streetArt, rooms: data.rooms,
  base: { 'royal-hall': hall, 'lamp-backroom': lamp },
  cut: { 'royal-hall': hallOcc, 'lamp-backroom': lampOcc },
  cutMeta, crew, crewMeta, overlays, overMeta: over.states, cardMeta: over.cards, propMeta: over.props,
};
const splash = document.getElementById('load');
function prepare() {
  configureWorldProfile({ storageKey: 'forge_world_v01', areas: ['capital', ...Object.keys(data.rooms)], shopSpawn: { x: 236, y: 462 } });
}

function install({ WorldEngine, WorldRenderer, showToast }) {
  const core = { WorldEngine, WorldRenderer, INTERIORS, getWorldState, mutateWorld };
  INTERIORS.capital = { id: 'capital', name: '晨曦王都', entrySpawn: { x: 160, y: 356 }, obstacles: [], interactables: [] };
  const s = getWorldState();
  restoreScene(s, data.rooms);
  installPixelShop(core, { shop, people, meta });
  const district = installPixelDistrict(core, streetArt, { onEdge: showToast });
  const doors = installDoors(core, { district, front: f0, origin: scene.origin });
  const rooms = installPixelRooms(core, roomArt, { district, pop: showToast });
  installOutdoorSmith(core, { people, meta });
  rooms.sync(queryGuildRoomDisplays(s));
  subscribeWorld(st => rooms.sync(queryGuildRoomDisplays(st), true));
  WorldEngine.prototype.holdCompanion = area => area === 'capital' || !!data.rooms[area];
  installForgeBoard(document.getElementById('overlay-layer'), getWorldState);
  installPixelIcons(document.getElementById('world-app'));
  registerPixelSwords(window.__CLAUDE_ART_HOOKS__);
  registerPixelCard(window.__CLAUDE_ART_HOOKS__, { bg, fg, order: ORDER_SLIPS.whiteFeather });

  return {
    forgeContext,
    patrolLook: (engine) => engine.area === "capital" ? 1065 + (engine.playerPos.x - 720) / 0.96 : engine.playerPos.x,
    ...installInterface({ people, meta, hooks: window.__CLAUDE_ART_HOOKS__ }),
    tap(engine) {
      if (engine.area === 'capital') return district.tap();
      return data.rooms[engine.area] && rooms.tap();
    },
    interact(q, engine) {
      if (q.action === 'exit-shop') { engine.enterArea('capital', ...streetStops.shop); return true; }
      if (q.action === 'go-north') { engine.enterArea('overworld', ...northGate.outside); showToast('北门外 · 沿路向北，左转去西桥'); return true; }
      if (q.action === 'say') { district.say(q); return true; }
      if (q.action === 'hall-look' && q.key === 'rack' && engine.area === 'lamp-backroom') inspectPatrolRack();
      if (q.action.startsWith('hall-')) { rooms.use(engine, q); return true; }
      if (data.rooms[engine.area]) rooms.greet(q.id);
      return false;
    },
    inspect(st) {
      return {
        streetSide: st.location.streetSide,
        worldAnchor: { ...st.location.overworldPos },
        decor: { ...rooms.look },
        door: rooms.state().cross?.kind || doors.state().trans?.to || null,
        closeup: rooms.state().card,
      };
    },
  };
}

async function start() {
  document.head.append(Object.assign(document.createElement('style'), {
    textContent: [css, boardCss, skinCss, hallsCss, fontCss, polish].join('\n'),
  }));
  const assets = [shop, people, folk, ...front, back, occ, hall, hallOcc, lamp, lampOcc, crew, overlays];
  await Promise.all(assets.map(async url => {
    const image = new Image();
    image.src = url;
    await image.decode();
  }));
  bootWorld({
    prepare, install,
    confirmReset: () => window.confirm('清除本机的「无名铁匠」进度并从头开始？'),
    afterReset: () => location.reload(),
  });
  requestAnimationFrame(() => splash.remove());
}

start().catch(err => {
  console.error(err);
  splash.textContent = '王都加载中断，请重试。';
  const retry = Object.assign(document.createElement('button'), { textContent: '重新进城' });
  retry.addEventListener('click', () => location.reload());
  splash.append(retry);
});
