// Read-only street clearance helpers. Does not change production collision.
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

export const SEED = 20261230;
export const DT = 1 / 60;
export const CIRCUITS = 2;
export const OLD_SHA = '90b05bb3f46b8607a6ca1fd75600937810ff02f9';
export const NEW_SHA = '815ede43137250de25d8a6c21568153b313ec3f4';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function loadRoot(root) {
  const load = (p) => import(pathToFileURL(`${root}/${p}`).href);
  const scene = await load('capital/market/play/scene.js');
  const space = await load('capital/space.js');
  const patrol = await load('docs/collab/gemini/world/src/city-patrol.js');
  const facts = await load('docs/collab/gemini/world/src/city-life-facts.js');
  const art = JSON.parse(readFileSync(`${root}/capital/royal/play/art/scene.json`, 'utf8'));
  const districtSrc = readFileSync(`${root}/capital/royal/play/pixel-district.js`, 'utf8');
  const spaceSrc = readFileSync(`${root}/capital/space.js`, 'utf8');
  const eileenSrc = readFileSync(`${root}/capital/patrol/eileen.js`, 'utf8');
  const bootSrc = readFileSync(`${root}/docs/collab/gemini/world/src/boot.js`, 'utf8');
  const mainSrc = readFileSync(`${root}/capital/main.js`, 'utf8');
  const guideSrc = readFileSync(`${root}/capital/guide.js`, 'utf8');
  return { scene, space, patrol, facts, art, districtSrc, spaceSrc, eileenSrc, bootSrc, mainSrc, guideSrc };
}

export function loopDuration(route) {
  let t = 0;
  const wps = route.waypoints;
  for (let i = 0; i < wps.length; i++) {
    const cur = wps[i];
    const next = wps[(i + 1) % wps.length];
    t += cur.dwellSec;
    t += Math.max(0.05, Math.hypot(next.x - cur.x, next.y - cur.y) / Math.max(10, route.speed));
  }
  return t;
}

export function distPointPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  let best = Infinity, hit = null;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
    let t = ((x - ax) * vx + (y - ay) * vy) / L2;
    t = Math.max(0, Math.min(1, t));
    const px = ax + t * vx, py = ay + t * vy;
    const d = Math.hypot(x - px, y - py);
    if (d < best) { best = d; hit = [round4(px), round4(py)]; }
  }
  return { d: inside ? 0 : best, inside, hit };
}

export function distSeg(x, y, a, b) {
  const vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1;
  let t = ((x - a[0]) * vx + (y - a[1]) * vy) / L2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (a[0] + t * vx), y - (a[1] + t * vy));
}

export function metric(ax, ay, bx, by) {
  return Math.hypot(ax - bx, 2 * (ay - by));
}

export function round4(n) {
  return Math.round(n * 10000) / 10000;
}

export function streetProps(scene, art) {
  const clerk = scene.FOLK.find((q) => q.id === 'clerk');
  const lions = art.occ.filter((o) => o.key === 'lion');
  const lampPoly = scene.STREET_SOLIDS?.front?.squareLamp || scene.BLOCK.front[2];
  const fountainPoly = scene.STREET_SOLIDS?.front?.fountain || scene.BLOCK.front[0];
  const noticePoly = scene.STREET_SOLIDS?.front?.noticeBoard || scene.BLOCK.front[1];
  return {
    clerk: { id: 'clerk', label: '公会文书', at: clerk.at, r: 27 },
    lamp: { id: 'squareLamp', label: '路灯', center: scene.P(-262, -318), poly: lampPoly },
    fountain: { id: 'fountain', label: '喷泉', center: scene.P(112, -470), poly: fountainPoly },
    noticeBoard: { id: 'noticeBoard', label: '告示板', poly: noticePoly },
    lionWest: { id: 'lionWest', label: '西石狮', base: lions[0].base, stair: scene.STREET_SOLIDS?.front?.stairWest || null },
    lionEast: { id: 'lionEast', label: '东石狮', base: lions[1].base, stair: scene.STREET_SOLIDS?.front?.stairEast || null },
  };
}

export function settleDrawOffset(guard, player, frames = 90, dt = DT) {
  let guardOffset = 0;
  for (let i = 0; i < frames; i++) {
    const offset = guard.x - player.x;
    const space = Math.max(0, Math.min(1, (77 - Math.abs(guard.y - player.y)) / 42));
    const near = Math.max(0, 55 - Math.abs(offset)) * space;
    const shift = (offset >= 0 ? 1 : -1) * near;
    guardOffset += (shift - guardOffset) * (1 - Math.exp(-dt * 8));
  }
  return guardOffset;
}

export function lookX(ver, space, streetX) {
  if (ver === 'old') return 1065 + (streetX - 720) / 0.96;
  return space.patrolLookX(streetX);
}

export function guideEileen(x) {
  return x < 690 ? '往右去广场' : x > 915 ? '往左下去广场' : '艾琳在广场南侧巡逻';
}

export function keepMin(slot, cand) {
  if (cand.d < slot.d) Object.assign(slot, cand);
}

export function emptyMin() {
  return { d: Infinity };
}

export function verifiedSwordState() {
  return {
    items: {
      'sw-1': {
        itemId: 'sw-1',
        kind: 'sword',
        formed: true,
        owner: 'sold:hark',
        patternId: 'standard_steel_sword',
        customName: '试剑',
      },
    },
    receipts: [{
      orderId: 'order-small-guild-01',
      itemId: 'sw-1',
      ledgerId: 'led-1',
      receiptNo: 'R1',
      buyerId: 'hark',
      wielderId: 'eileen',
    }],
    ledger: [{ id: 'led-1', refId: 'order-small-guild-01', kind: 'order_delivery' }],
  };
}

export function sourceChecks(bundle) {
  const { districtSrc, eileenSrc, bootSrc, mainSrc, spaceSrc } = bundle;
  return {
    interactUsesSimPoint: districtSrc.includes("test('npc-eileen-patrol', [guard.x, guard.y], 58"),
    drawUsesGuardX: districtSrc.includes('x: guard.x') || districtSrc.includes('x: gx'),
    hasDrawOffset: districtSrc.includes('guardOffset'),
    swordFromVerifiedDelivery: districtSrc.includes("verifyOrderDelivery(s, 'order-small-guild-01')")
      && districtSrc.includes('fact.verified ? s.items[fact.itemId] : null')
      && districtSrc.includes('patrol.draw(g,x,y,t,calm,weapon)'),
    armedFromWeapon: eileenSrc.includes('armed:!!weapon'),
    pausedLooksDown: eileenSrc.includes("if (point.paused || walker.settled) walker.look('down')"),
    talkPausesWithLook: bootSrc.includes("engine.cityPatrol.setPaused('eileen', true, scenery.patrolLook?.(engine) ?? engine.playerPos.x)"),
    patrolLookConvertsStreetX: mainSrc.includes('patrolLook'),
    newCollisionPresent: spaceSrc.includes('canPassOnStreet') && spaceSrc.includes('guardSpace'),
  };
}
