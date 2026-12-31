// Unified 2.5D Cel-Shaded World & Interior Renderer (W01, W02, W03, W07, W12).
// Directly reuses `getTerrainCanvas`, `WORLD_PROPS`, `drawProp`, `drawOutpostAuras`, `drawWorldEntity`, `drawWorldDrop`
// from `src/ui/anime.ts`, and our unified `drawFeatherSwordCanvas`, `drawLeaCanvas`, `drawBranCanvas` from Round 1!

import {
  WORLD_PROPS,
  drawOutpostAuras,
  drawProp,
  drawWorldDrop,
  drawWorldEntity,
  getTerrainCanvas,
} from '../../../../../src/ui/anime.ts';
import { WORLD } from '../../../../../src/sim/data.ts';
import { drawBranCanvas, drawLeaCanvas, getPoseRig } from '../../art/characters.js';
import { drawWeaponUnifiedCanvas } from './art-theme.js';
import { getWorldState } from './state.js';
import { INTERIORS } from './interiors.js';
import { defaultSceneManager } from './scene-registry.js';
import { queryGuildRoomDisplays, verifyOrderDelivery } from './city-life-facts.js';

/** R15: Draws any character's weapon via `drawWeaponUnifiedCanvas` locked strictly to `getPoseRig` hand pivot! */
function drawUnifiedActorWeaponOverlay(ctx, { x, y, scale, facing, pose, t, weapon, scaleMul = 0.92 }) {
  if (!weapon) return;
  const rig = getPoseRig(pose, t, facing);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(0, rig.bobY);
  ctx.save();
  ctx.translate(rig.handX, rig.handY);
  ctx.rotate(rig.handAngle);
  drawWeaponUnifiedCanvas(ctx, weapon, {
    scale: rig.sheathed ? 0.62 : scaleMul,
    glow: weapon.glow !== false,
  });
  ctx.restore();
  // Redraw gloved hand dot neatly over grip
  ctx.fillStyle = '#6c3a23';
  ctx.strokeStyle = '#2c1c16';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(rig.handX, rig.handY, 4.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the player's chosen cel-shaded blacksmith (Ryan deep-blue spiky hair / Ella copper ponytail,
 * brass turquoise forehead goggles, teal scarf, chestnut leather apron, and currently equipped sword!).
 * Shares the EXACT same `getPoseRig` + `drawFeatherSwordCanvas` grip anchor as Lea & Bran (W02, W12, W41).
 */
export function drawSmithCanvas(ctx, opts = {}) {
  const {
    x = 0,
    y = 0,
    scale = 1,
    facing = 1,
    gender = 0,
    pose = 'idle',
    t = 0,
    weapon = null, // null | { grade, handle, weight, glow }
    label = '',
  } = opts;

  const girl = gender === 1;
  const rig = getPoseRig(pose, t, facing);
  const ink = '#2d1c19';
  const hair = girl ? '#c94c2c' : '#2f354c';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Ground contact shadow
  ctx.fillStyle = 'rgba(26, 16, 12, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, rig.bobY);

  // Female copper high ponytail behind head
  if (girl) {
    const sway = Math.sin(t * 4.5) * 2.5;
    ctx.fillStyle = hair;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6 * facing, -58);
    ctx.quadraticCurveTo((-22 - sway) * facing, -56, (-20 - sway) * facing, -35);
    ctx.quadraticCurveTo((-13 - sway) * facing, -32, (-12 - sway) * facing, -42);
    ctx.quadraticCurveTo(-13 * facing, -50, -5 * facing, -53);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Teal hair ribbon
    ctx.fillStyle = '#158279';
    ctx.beginPath();
    ctx.arc(-8 * facing, -57, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Legs & heavy smith boots
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.1;
  ctx.fillStyle = '#383645';
  ctx.beginPath();
  ctx.roundRect(-8 + rig.legL * 0.45, -15, 6.5, 12, 2.5);
  ctx.roundRect(1.5 + rig.legR * 0.45, -15, 6.5, 12, 2.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6c3c22';
  ctx.beginPath();
  ctx.roundRect(-9.5 + rig.legL * 0.5, -6, 8.5, 6, 2.5);
  ctx.roundRect(1 + rig.legR * 0.5, -6, 8.5, 6, 2.5);
  ctx.fill();
  ctx.stroke();

  // Ivory work shirt + chestnut leather blacksmith apron + golden anvil crest
  ctx.fillStyle = '#f5e7cb';
  ctx.beginPath();
  ctx.roundRect(-11, -38, 22, 23, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#994b2d';
  ctx.beginPath();
  ctx.roundRect(-9, -36, 18, 23, 3.5);
  ctx.fill();
  ctx.stroke();
  // Golden anvil emblem on apron chest
  ctx.fillStyle = '#ffd670';
  ctx.fillRect(-4, -29, 8, 2.5);
  ctx.fillRect(-2.5, -26.5, 5, 3);

  // Flying jewel-teal neckerchief
  const flutter = Math.sin(t * 4.4) * 2.5;
  ctx.fillStyle = '#148179';
  ctx.beginPath();
  ctx.moveTo(-10 * facing, -38);
  ctx.lineTo((-21 - flutter) * facing, -33);
  ctx.lineTo((-17 - flutter) * facing, -27);
  ctx.lineTo(-6 * facing, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-10.5, -40.5, 21, 5.5, 3);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = girl ? '#ffdcba' : '#ffd1a6';
  ctx.beginPath();
  ctx.arc(0, -52, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair crown (male spiky dark blue vs female copper bangs)
  ctx.fillStyle = hair;
  if (girl) {
    ctx.beginPath();
    ctx.arc(0, -55, 14, Math.PI * 0.94, Math.PI * 2.06);
    ctx.lineTo(11, -49);
    ctx.lineTo(4, -54);
    ctx.lineTo(-1, -49);
    ctx.lineTo(-7, -54);
    ctx.lineTo(-12, -49);
    ctx.closePath();
  } else {
    ctx.beginPath();
    ctx.moveTo(-14, -52);
    ctx.lineTo(-16, -61);
    ctx.lineTo(-9, -63);
    ctx.lineTo(-4, -70);
    ctx.lineTo(2, -65);
    ctx.lineTo(10, -68);
    ctx.lineTo(15, -59);
    ctx.lineTo(13, -51);
    ctx.lineTo(6, -55);
    ctx.lineTo(0, -51);
    ctx.lineTo(-7, -55);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Iconic round brass forehead goggles with turquoise lenses!
  ctx.fillStyle = '#e8ae42';
  ctx.beginPath();
  ctx.arc(-4.5, -60, 5.2, 0, Math.PI * 2);
  ctx.arc(4.8, -60, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#25b6ba';
  ctx.beginPath();
  ctx.arc(-4.5, -60, 3.1, 0, Math.PI * 2);
  ctx.arc(4.8, -60, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d4fffb';
  ctx.fillRect(-5.8, -61.8, 1.8, 1.5);
  ctx.fillRect(3.5, -61.8, 1.8, 1.5);

  // Eyes & smile
  ctx.fillStyle = girl ? '#9a4f16' : '#166f69';
  ctx.beginPath();
  ctx.arc(4 * facing, -50.5, 2.2, 0, Math.PI * 2);
  ctx.arc(-3.5 * facing, -50.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4e271a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0.5 * facing, -46, 2.6, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Front arm to hand grip pivot
  ctx.strokeStyle = '#efe0c2';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(7 * facing, -33);
  ctx.lineTo(rig.handX, rig.handY);
  ctx.stroke();

  // Equipped weapon attached STRICTLY at animated hand pivot via unified Canvas renderer (R15, zero residue when empty!)
  if (weapon) {
    ctx.save();
    ctx.translate(rig.handX, rig.handY);
    ctx.rotate(rig.handAngle);
    drawWeaponUnifiedCanvas(ctx, weapon, {
      scale: rig.sheathed ? 0.6 : 0.88,
      glow: weapon.glow !== false,
    });
    ctx.restore();
  }

  // Gloved hand
  ctx.fillStyle = '#6c3a23';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(rig.handX, rig.handY, 4.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  if (label) {
    ctx.fillStyle = 'rgba(24, 14, 10, 0.84)';
    ctx.beginPath();
    ctx.roundRect(-34, 8, 68, 17, 6);
    ctx.fill();
    ctx.fillStyle = '#ffeab4';
    ctx.font = '700 10.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 16.8);
  }
  ctx.restore();
}

export class WorldRenderer {
  constructor(canvas, engine) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.engine = engine;
    this.terrain = null;
    this.camX = 895;
    this.camY = 3430;
    this.dpr = 1;
    this.viewW = 390;
    this.viewH = 680;
    this.lastRenderedWeapons = [];
  }

  resize() {
    const rect = this.cv.parentElement.getBoundingClientRect();
    this.viewW = Math.max(280, Math.round(rect.width));
    this.viewH = Math.max(200, Math.round(rect.height));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cv.width = Math.round(this.viewW * this.dpr);
    this.cv.height = Math.round(this.viewH * this.dpr);
  }

  ensureTerrain() {
    if (!this.terrain) {
      this.terrain = getTerrainCanvas();
    }
    return this.terrain;
  }

  render(joyMoving) {
    const ctx = this.ctx;
    const s = getWorldState();
    this.lastRenderedWeapons = [];
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, this.viewW, this.viewH);

    if (s.location.area === 'overworld') {
      this.renderOverworld(ctx, s, joyMoving);
    } else {
      this.renderInterior(ctx, s, s.location.area, joyMoving);
    }

    ctx.restore();
  }

  renderSmith(ctx, options) {
    if (!this.drawLocalSmith?.(ctx, options)) drawSmithCanvas(ctx, options);
  }

  renderOverworld(ctx, s, joyMoving) {
    const sim = this.engine.sim;
    const L = sim.leader;
    const vw = this.viewW;
    const vh = this.viewH;

    // Smooth camera follow with world edge clamping (W07)
    const targetCamX = Math.max(vw / 2, Math.min(WORLD.width - vw / 2, L.x));
    const targetCamY = Math.max(vh / 2, Math.min(WORLD.height - vh / 2, L.y));
    this.camX += (targetCamX - this.camX) * 0.22;
    this.camY += (targetCamY - this.camY) * 0.22;
    const ox = Math.round(this.camX - vw / 2);
    const oy = Math.round(this.camY - vh / 2);

    if (this.drawValley) this.drawValley(ctx, ox, oy, vw, vh);
    else ctx.drawImage(this.ensureTerrain(), ox, oy, vw, vh, 0, 0, vw, vh);

    ctx.save();
    ctx.translate(-ox, -oy);

    // 1.5) C06/C07/C08 & L03: On-demand visible Dawn Capital scene segments ground pass (custom plugin or built-in placeholder!)
    const roomDisplays = queryGuildRoomDisplays(s);
    const sceneStateSummary = {
      reduceFlash: Boolean(s.settings?.reduceFlash),
      signboardHung: Boolean(s.smith?.signboardHung),
      westCartCleared: Boolean(s.westCart?.cleared),
      smallGuildDone: Boolean(s.social?.smallGuild?.smallOrderDone),
      chapter1: s.chapter1 || {},
      roomDisplays,
    };
    const visibleSceneSegs = defaultSceneManager.renderGroundPass(ctx, {
      camLeft: ox,
      camTop: oy,
      viewW: vw,
      viewH: vh,
      time: this.engine.time,
      dpr: this.dpr,
      reduceFlash: s.settings?.reduceFlash,
      stateSummary: sceneStateSummary,
    });

    // 2) Outpost safe auras & post-bridge wheel ruts (W24, W42)
    if(this.drawValley) {
      ctx.save(); ctx.globalAlpha = 0.36;
      drawOutpostAuras(ctx, s.settings?.reduceFlash ? 0 : this.engine.time);
      ctx.restore();
    } else drawOutpostAuras(ctx, this.engine.time);
    if (s.westCart.cleared) {
      this.drawWheelRuts(ctx);
    }

    // 3) Road signposts, meadow side-discovery cache & doorway indicators (W05, W25)
    this.drawLandmarksAndSignposts(ctx, s);

    // 4) Persistent world ground drops (W33)
    for (const drop of s.bag.groundDrops || []) {
      if (drop.area !== 'overworld') continue;
      if (drop.x < ox - 40 || drop.x > ox + vw + 40 || drop.y < oy - 40 || drop.y > oy + vh + 40) continue;
      this.drawCustomGroundDrop(ctx, drop);
    }
    for (const d of sim.drops) {
      if (d.x < ox - 40 || d.x > ox + vw + 40 || d.y < oy - 40 || d.y > oy + vh + 40) continue;
      drawWorldDrop(ctx, d, this.engine.time);
    }

    // 5) Build Y-sorted draw queue (props + cart + enemies + NPCs + player smith)
    const drawables = [];
    this.queueWayside?.(ctx, drawables, s);

    for (const p of WORLD_PROPS) {
      if (p.x < ox - 160 || p.x > ox + vw + 160 || p.y < oy - 160 || p.y > oy + vh + 184) continue;
      drawables.push({
        y: p.y,
        fn: () => {
          if (this.drawValleyProp?.(ctx, p, s)) return;
          drawProp(ctx, p, this.engine.time);
          // W42: Hang player's carved signboard on Dawn Capital Blacksmith Shop once Bran's repair done!
          if (p.kind === 'forge' && s.smith.signboardHung) {
            ctx.fillStyle = '#e7bf76';
            ctx.strokeStyle = '#381e10';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(p.x - 46, p.y - 84, 92, 20, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#381e10';
            ctx.font = '800 10.5px "Songti SC", serif';
            ctx.textAlign = 'center';
            ctx.fillText(`${s.smith.name}铁匠铺`, p.x, p.y - 70);
          }
          // W26/W42/R16: Distinct Windmill visuals BEFORE vs AFTER repair!
          if (p.kind === 'windmill') {
            ctx.save();
            ctx.translate(p.x, p.y - 68);
            if (s.village.windmillFixed) {
              ctx.rotate(this.engine.time * 2.1);
              ctx.strokeStyle = '#fff5d8';
              ctx.lineWidth = 3.2;
              for (let i = 0; i < 4; i++) {
                ctx.rotate(Math.PI / 2);
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -25); ctx.stroke();
                ctx.fillStyle = 'rgba(248,236,204,0.85)';
                ctx.fillRect(2, -23, 7, 15);
              }
              ctx.restore();
              ctx.fillStyle = 'rgba(20, 74, 54, 0.88)';
              ctx.beginPath(); ctx.roundRect(p.x - 36, p.y - 104, 72, 16, 4); ctx.fill();
              ctx.fillStyle = '#c8ffe0';
              ctx.font = '700 9.5px "PingFang SC", sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('风车运转中', p.x, p.y - 93);
            } else {
              // Stalled cracked sails before repair
              ctx.rotate(0.42);
              ctx.strokeStyle = '#7b614b';
              ctx.lineWidth = 2.6;
              for (let i = 0; i < 4; i++) {
                ctx.rotate(Math.PI / 2);
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, i === 1 ? -14 : -22); ctx.stroke();
              }
              ctx.restore();
              ctx.fillStyle = 'rgba(138, 36, 26, 0.88)';
              ctx.beginPath(); ctx.roundRect(p.x - 44, p.y - 104, 88, 16, 4); ctx.fill();
              ctx.fillStyle = '#ffe5c8';
              ctx.font = '700 9.5px "PingFang SC", sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('⚠ 磨坊停转·待修', p.x, p.y - 93);
            }
          }
        },
      });
    }

    // Live West Bridge Grain Cart + Axle Rope + Encounter Wolves + Post-Clear Caravan (W05, W19, W21, W24)
    drawables.push({
      y: s.westCart.cartY,
      fn: () => this.drawValleyCart?.(ctx, s) || this.drawWestBridgeCartWorld(ctx, s),
    });

    for (const w of this.engine.cartEvent.wolves || []) {
      if (w.hp <= 0) continue;
      drawables.push({
        y: w.y,
        fn: () => this.drawValleyWolf?.(ctx, w, s) || this.drawBridgeWolf(ctx, w),
      });
    }

    if (s.westCart.cleared) {
      const pc = this.engine.passingCaravan;
      drawables.push({
        y: pc.y,
        fn: () => this.drawValleyCart?.(ctx, s, pc) || this.drawPassingCaravan(ctx, pc.x, pc.y, s.caravan.tripCount),
      });
    }

    // WorldSim enemies (when active)
    for (const e of sim.ents) {
      if (e.dead) continue;
      if (e.x < ox - 80 || e.x > ox + vw + 80 || e.y < oy - 80 || e.y > oy + vh + 80) continue;
      drawables.push({
        y: e.y,
        fn: () => this.drawValleyMob?.(ctx, e, s) || drawWorldEntity(ctx, e, L.atk, this.engine.time),
      });
    }

    // Mira standing at Windmill Creek Village (W26)
    drawables.push({
      y: 2660,
      fn: () => this.drawFieldVillager?.(ctx, 'mira', 1520, 2660, '磨坊主·米拉') ||
        this.drawVillagerNpc(ctx, 1520, 2660, '磨坊主·米拉', '#d98f32', '#f1ca5b'),
    });

    // Roland standing at Riverbend Inn (W38)
    drawables.push({
      y: 1960,
      fn: () => this.drawFieldVillager?.(ctx, 'roland', 430, 1960, '驿长·罗兰') ||
        this.drawVillagerNpc(ctx, 430, 1960, '驿长·罗兰', '#396070', '#c9a66b'),
    });

    // C11: Maeve standing by the Bakery Backroom lantern in Dawn Capital Streetlamp Alley (1560, 3466)
    drawables.push({
      y: 3466,
      fn: () => this.drawVillagerNpc(ctx, 1560, 3466, s.social?.smallGuild?.smallOrderDone ? '梅芙(铁徽)' : '梅芙·小灯', '#9e5c34', '#f2cf7e'),
    });

    // C10: Nora briefly visible by the Royal Guild steps gutter ONLY after slip drops and before map drawn/declined
    if (s.chapter1?.grevenAsked && s.chapter1?.slipDropped && !s.chapter1?.noraDrawnMap && !s.chapter1?.noraDeclined) {
      drawables.push({
        y: 3392,
        fn: () => this.drawVillagerNpc(ctx, 1202, 3392, '诺拉(阶旁)', '#21635a', '#e07a3c'),
      });
    }

    // L05/L06/L08: Dawn Capital City Patrol Guard Eileen (Y-sorted, carries REAL delivered patrol sword once verified!)
    const eileenActor = this.engine.cityPatrol?.getActor('eileen');
    if (eileenActor && eileenActor.area === 'overworld') {
      const patrolFact = verifyOrderDelivery(s, 'order-small-guild-01');
      const patrolSword = patrolFact.verified ? s.items[patrolFact.itemId] : null;
      const eileenWeapon = patrolSword ? { ...patrolSword, glow: !s.settings.reduceFlash } : null;
      if (patrolSword) {
        this.lastRenderedWeapons.push({
          actor: 'eileen',
          itemId: patrolSword.itemId,
          patternId: patrolSword.patternId || 'standard',
          customName: patrolSword.customName || null,
        });
      }
      drawables.push({
        y: eileenActor.y,
        fn: () => this.drawEileenPatrolCanvas(ctx, {
          x: eileenActor.x,
          y: eileenActor.y,
          facing: eileenActor.facing,
          pose: eileenActor.moving ? 'walk' : 'idle',
          t: this.engine.time,
          weapon: eileenWeapon,
          hasDeliveredSword: Boolean(patrolSword),
        }),
      });
    }

    // Lea in Overworld when walking to bridge or stationed at bridge (W11, W12, R15 — unified Canvas weapon renderer!)
    if (s.lea.state === 'walkingToBridge' || s.lea.state === 'atBridge') {
      const leaSword = s.lea.deliveredItemId ? s.items[s.lea.deliveredItemId] : null;
      const leaWeapon = leaSword ? { ...leaSword, glow: !s.settings.reduceFlash } : null;
      const leaFacing = s.lea.state === 'atBridge' ? 1 : -1;
      const leaPose = s.lea.state === 'walkingToBridge' ? 'walk' : (s.westCart.ropeCut ? 'grip' : 'draw');
      if (leaSword) this.lastRenderedWeapons.push({ actor: 'lea', itemId: leaSword.itemId, patternId: leaSword.patternId || 'standard', customName: leaSword.customName || null });
      drawables.push({
        y: s.lea.y,
        fn: () => {
          drawLeaCanvas(ctx, {
            x: s.lea.x,
            y: s.lea.y,
            scale: 0.78,
            facing: leaFacing,
            pose: leaPose,
            t: this.engine.time,
            weapon: null,
            label: '莉雅',
          });
          if (leaWeapon) {
            drawUnifiedActorWeaponOverlay(ctx, {
              x: s.lea.x,
              y: s.lea.y,
              scale: 0.78,
              facing: leaFacing,
              pose: leaPose,
              t: this.engine.time,
              weapon: leaWeapon,
              scaleMul: 0.92,
            });
          }
        },
      });
    }

    // Bran in Overworld when at square, bridge, or following player (W10, W12, W18, R15)
    if (s.bran.state === 'atSquare' || s.bran.state === 'atBridge' || s.bran.following) {
      const bx = s.bran.following ? s.bran.x : (s.bran.state === 'atBridge' ? 512 : 968);
      const by = s.bran.following ? s.bran.y : (s.bran.state === 'atBridge' ? 2328 : 3435);
      const branSword = s.bran.assignedWeaponId
        ? s.items[s.bran.assignedWeaponId]
        : (s.bran.repaired ? { itemId: 'bran-default', patternId: 'standard', grade: 0, handle: 'wood', weight: 16, glow: false } : null);
      const branWeapon = branSword ? { ...branSword, glow: !s.settings.reduceFlash && branSword.glow !== false } : null;
      const branPose = s.bran.following && joyMoving ? 'walk' : 'idle';
      if (branSword) this.lastRenderedWeapons.push({ actor: 'bran', itemId: branSword.itemId || 'bran-default', patternId: branSword.patternId || 'standard', customName: branSword.customName || null });
      drawables.push({
        y: by,
        fn: () => {
          drawBranCanvas(ctx, {
            x: bx,
            y: by,
            scale: 0.78,
            facing: 1,
            pose: branPose,
            t: this.engine.time,
            weapon: null,
            label: '布兰',
          });
          if (branWeapon) {
            drawUnifiedActorWeaponOverlay(ctx, {
              x: bx,
              y: by,
              scale: 0.78,
              facing: 1,
              pose: branPose,
              t: this.engine.time,
              weapon: branWeapon,
              scaleMul: 0.96,
            });
          }
        },
      });
    }

    // Player Blacksmith (W02, W12, W41, R15)
    const eqItem = s.items[s.smith.equippedWeaponId];
    const smithWeapon = eqItem && eqItem.owner === 'equipped:smith'
      ? { ...eqItem, glow: !s.settings.reduceFlash }
      : null;
    if (smithWeapon) this.lastRenderedWeapons.push({ actor: 'smith', itemId: eqItem.itemId, patternId: eqItem.patternId || 'standard', customName: eqItem.customName || null });
    const smithPose = L.swingT > 0 ? 'slash' : joyMoving ? 'walk' : (this.engine.smithDrawn ? 'draw' : 'sheathe');
    drawables.push({
      y: L.y,
      fn: () => this.renderSmith(ctx, {
        x: L.x,
        y: L.y,
        scale: 0.82,
        facing: L.facing,
        gender: s.smith.gender,
        pose: smithPose,
        t: this.engine.time,
        weapon: smithWeapon,
        label: s.smith.name,
      }),
    });

    // C07: Push Y-sorted foreground architectural occluders (pillars, walls, arches, lanterns) by exact footY!
    const sceneOccluders = defaultSceneManager.collectVisibleOccluders(visibleSceneSegs, Boolean(s.settings?.reduceFlash), this.engine.time);
    for (const occ of sceneOccluders) {
      drawables.push({ y: occ.y, fn: () => occ.fn(ctx) });
    }

    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();

    // C06: Optional custom overlay pass for registered scene plugins
    defaultSceneManager.renderOverlayPass(ctx, visibleSceneSegs, {
      camLeft: ox,
      camTop: oy,
      viewW: vw,
      viewH: vh,
      time: this.engine.time,
      dpr: this.dpr,
      reduceFlash: s.settings?.reduceFlash,
      stateSummary: sceneStateSummary,
    });

    // 6) Combat/rope slash effects & WorldSim damage floats
    if (!this.drawLocalSmith && this.engine.combatFx.slashT > 0) {
      ctx.strokeStyle = 'rgba(255, 245, 195, 0.92)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.engine.combatFx.slashX, this.engine.combatFx.slashY - 14, 34, -0.9, 0.9);
      ctx.stroke();
    }
    for (const sp of this.engine.combatFx.sparks) {
      ctx.fillStyle = '#ffe173';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const fl of sim.floats) {
      ctx.fillStyle = fl.color || '#ffe9a8';
      ctx.font = fl.big ? '800 13px "PingFang SC", sans-serif' : '700 11px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(fl.text, fl.x, fl.y);
    }

    this.drawCityBoundary?.(ctx, { bottom: oy + vh, time: this.engine.time, calm: s.settings.reduceFlash });

    // Target landmark direction arrow on screen edge if set on parchment map (W30)
    if (s.map.targetLandmark) {
      this.drawDirectionCompass(ctx, L.x, L.y, s.map.targetLandmark);
    }

    ctx.restore();
  }

  renderInterior(ctx, s, areaId, joyMoving) {
    const room = INTERIORS[areaId];
    if (!room) return;
    const vw = this.viewW;
    const vh = this.viewH;
    const scale = Math.min((vw - 16) / room.width, (vh - 80) / room.height, 1.25);
    const ox = (vw - room.width * scale) / 2;
    const oy = (vh - room.height * scale) / 2 + 12;

    // Dark atmospheric surround
    ctx.fillStyle = '#1b120e';
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Room floor & walls
    ctx.fillStyle = room.wallColor;
    ctx.strokeStyle = '#160d09';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(0, 0, room.width, room.height, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = room.floorColor;
    ctx.fillRect(16, 44, room.width - 32, room.height - 58);

    // Floor planks / stone tiles
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 1.4;
    for (let y = 66; y < room.height - 16; y += 26) {
      ctx.beginPath(); ctx.moveTo(16, y); ctx.lineTo(room.width - 16, y); ctx.stroke();
    }

    // Room banner on north wall
    ctx.fillStyle = '#2d1a11';
    ctx.fillRect(room.width / 2 - 112, 8, 224, 28);
    ctx.strokeStyle = '#e2ab48';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(room.width / 2 - 112, 8, 224, 28);
    ctx.fillStyle = '#ffe6a6';
    ctx.font = '800 13px "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(areaId === 'shop' && s.smith.signboardHung ? `${s.smith.name}铁匠铺` : room.name, room.width / 2, 27);

    // Exit door mat at south wall
    const ep = room.exitPoint;
    ctx.fillStyle = '#d9b56f';
    ctx.strokeStyle = '#382012';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(ep.x - 36, room.height - 22, 72, 20, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3a1e10';
    ctx.font = '700 10.5px "PingFang SC", sans-serif';
    ctx.fillText(areaId === 'mine' ? '▲ 井口出口' : '▼ 门口出去', ep.x, room.height - 9);

    // Interior furniture / rocks
    for (const ob of room.obstacles) {
      const col = ob.id === 'hearth' ? '#7a3520'
        : ob.id === 'anvil' ? '#585c66'
        : ob.id === 'counter' || ob.id === 'guildDesk' ? '#8c5a32'
        : ob.id.includes('pillar') || ob.id.includes('rock') ? '#2b333b'
        : '#6e492c';
      ctx.fillStyle = col;
      ctx.strokeStyle = '#22140e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(ob.x, ob.y, ob.w, ob.h, 6);
      ctx.fill();
      ctx.stroke();

      // Flickering forge fire on hearth
      if (ob.id === 'hearth') {
        const fl = Math.sin(this.engine.time * 9) * 3;
        ctx.fillStyle = '#ff8e2b';
        ctx.beginPath();
        ctx.arc(ob.x + ob.w / 2, ob.y + ob.h / 2 + 4, 15 + fl * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe57e';
        ctx.beginPath();
        ctx.arc(ob.x + ob.w / 2, ob.y + ob.h / 2 + 4, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      // Green velvet runner on sales counter
      if (ob.id === 'counter') {
        ctx.fillStyle = '#18544b';
        ctx.fillRect(ob.x + 14, ob.y + 8, ob.w - 28, ob.h - 16);
      }

      ctx.fillStyle = '#fff0cc';
      ctx.font = '700 10.5px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ob.label, ob.x + ob.w / 2, ob.y + ob.h / 2 + 3);
    }

    // Mine cave glowing ore veins (W28)
    if (areaId === 'mine') {
      const drawVein = (vx, vy, col, mined, lbl) => {
        ctx.fillStyle = mined ? '#4a535c' : col;
        ctx.strokeStyle = '#171d24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(vx, vy, 18, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#eef8ff';
        ctx.font = '700 10.5px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(mined ? `${lbl}(已采)` : lbl, vx, vy - 24);
      };
      drawVein(112, 84, '#68b9d8', s.mine.nodesMined.includes('left'), '左巷精钢脉');
      drawVein(448, 84, '#e58e3b', s.mine.nodesMined.includes('right'), '右巷深层富矿(险)');
    }

    // R06: Render persistent ground drops inside interiors (e.g. Mine Cave overflow steel & mithril!)
    for (const drop of s.bag.groundDrops || []) {
      if (drop.area !== areaId) continue;
      this.drawCustomGroundDrop(ctx, drop);
    }

    // NPCs inside Shop or Guild (Y-sorted with Player Smith!)
    const actors = [];

    if (areaId === 'shop') {
      if (s.bran.state === 'inShop' || s.bran.state === 'walking') {
        const bx = s.bran.state === 'walking' ? s.bran.x : 365;
        const by = s.bran.state === 'walking' ? s.bran.y : 196;
        actors.push({
          y: by,
          fn: () => drawBranCanvas(ctx, {
            x: bx, y: by, scale: 0.85, facing: s.bran.state === 'walking' ? -1 : -1,
            pose: s.bran.state === 'walking' ? 'walk' : 'idle', t: this.engine.time,
            weapon: s.bran.repaired ? { grade: 0, handle: 'wood', weight: 16, glow: false } : null,
            label: '布兰',
          }),
        });
      }
      if (s.lea.state === 'atShopCounter' || s.lea.state === 'atShopRepair') {
        const leaSword = s.lea.deliveredItemId ? s.items[s.lea.deliveredItemId] : null;
        const leaWeapon = leaSword ? { ...leaSword, glow: !s.settings.reduceFlash } : null;
        const leaPose = s.lea.state === 'atShopRepair' ? 'grip' : 'idle';
        if (leaSword) this.lastRenderedWeapons.push({ actor: 'lea', itemId: leaSword.itemId, patternId: leaSword.patternId || 'standard', customName: leaSword.customName || null });
        actors.push({
          y: 174,
          fn: () => {
            drawLeaCanvas(ctx, {
              x: 314, y: 174, scale: 0.82, facing: -1,
              pose: leaPose,
              t: this.engine.time,
              weapon: null,
              label: s.lea.state === 'atShopRepair' ? '莉雅(回访)' : '莉雅',
            });
            if (leaWeapon) {
              drawUnifiedActorWeaponOverlay(ctx, {
                x: 314, y: 174, scale: 0.82, facing: -1,
                pose: leaPose, t: this.engine.time, weapon: leaWeapon, scaleMul: 0.92,
              });
            }
          },
        });
      }
      // Apprentice Finn at apprentice bench (W40, W42)
      actors.push({
        y: 236,
        fn: () => this.drawVillagerNpc(ctx, 68, 236, s.apprentice.activeOrder ? '芬恩(代班中)' : '学徒·芬恩', '#7a5233', '#d6a468'),
      });
    } else if (areaId === 'guild') {
      actors.push({
        y: 108,
        fn: () => this.drawVillagerNpc(ctx, 165, 108, '书记·诺拉', '#21635a', '#e07a3c'),
      });
      actors.push({
        y: 108,
        fn: () => this.drawVillagerNpc(ctx, 280, 108, '会长·格雷文', '#4f4a56', '#d8dbe2'),
      });
    }

    const eqItem = s.items[s.smith.equippedWeaponId];
    const smithWeapon = eqItem && eqItem.owner === 'equipped:smith'
      ? { ...eqItem, glow: !s.settings.reduceFlash }
      : null;
    if (smithWeapon) this.lastRenderedWeapons.push({ actor: 'smith', itemId: eqItem.itemId, patternId: eqItem.patternId || 'standard', customName: eqItem.customName || null });

    actors.push({
      y: s.location.y,
      fn: () => this.renderSmith(ctx, {
        x: s.location.x,
        y: s.location.y,
        scale: 0.88,
        facing: s.location.facing,
        gender: s.smith.gender,
        pose: joyMoving ? 'walk' : (this.engine.smithDrawn ? 'draw' : 'sheathe'),
        t: this.engine.time,
        weapon: smithWeapon,
        label: s.smith.name,
      }),
    });

    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) a.fn();

    // Subtle proximity ring around nearest interactable
    if (this.engine.nearby) {
      const nb = this.engine.nearby;
      ctx.strokeStyle = 'rgba(255, 224, 136, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(nb.x, nb.y, 18 + Math.sin(this.engine.time * 6) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawWestBridgeCartWorld(ctx, s) {
    const cx = s.westCart.cartX;
    const cy = s.westCart.cartY;
    const ink = '#2f1d14';

    ctx.save();
    ctx.translate(cx, cy);

    // Shadow
    ctx.fillStyle = 'rgba(20, 12, 8, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 46, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Covered grain wagon
    ctx.fillStyle = '#f0dec0';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-36, -10);
    ctx.quadraticCurveTo(-36, -46, 0, -46);
    ctx.quadraticCurveTo(36, -46, 36, -10);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1b675e';
    ctx.fillRect(-33, -18, 66, 6);

    // Wooden bed
    ctx.fillStyle = '#7c4927';
    ctx.beginPath();
    ctx.roundRect(-40, -10, 80, 13, 3);
    ctx.fill(); ctx.stroke();

    // White feather pennant
    ctx.strokeStyle = '#5a361e';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(22, -40); ctx.lineTo(24, -64); ctx.stroke();
    ctx.fillStyle = '#fff9eb';
    ctx.beginPath();
    ctx.moveTo(24, -63);
    ctx.lineTo(48, -58 + Math.sin(this.engine.time * 5) * 2.5);
    ctx.lineTo(24, -52);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Rotating spoked wheels
    const ang = this.engine.cartEvent.wheelAngle;
    for (const wx of [-24, 24]) {
      ctx.save();
      ctx.translate(wx, 4);
      ctx.rotate(ang);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#a06434';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.stroke();
      }
      ctx.restore();
    }

    // Snagged axle rope (visible until cut!)
    if (!s.westCart.ropeCut) {
      ctx.strokeStyle = '#d4a35d';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-44, 10);
      ctx.quadraticCurveTo(-30, 0, -24, 4);
      ctx.stroke();
      // Pulsing highlight around snagged axle
      ctx.strokeStyle = '#ff6b44';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-28, 5, 11 + Math.sin(this.engine.time * 7) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Status plaque
    ctx.fillStyle = 'rgba(24, 14, 10, 0.84)';
    ctx.beginPath();
    ctx.roundRect(-54, 19, 108, 17, 5);
    ctx.fill();
    ctx.fillStyle = s.westCart.cleared ? '#96f2aa' : '#ffe49c';
    ctx.font = '700 10px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      s.westCart.cleared
        ? `第${s.westCart.tripNo}车麦·已通车`
        : s.westCart.ropeCut
          ? `第${s.westCart.tripNo}车麦·正过桥`
          : `第${s.westCart.tripNo}车麦·车轴卡绳`,
      0,
      30.5
    );
    ctx.restore();
  }

  drawBridgeWolf(ctx, w) {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.fillStyle = 'rgba(20, 12, 8, 0.34)';
    ctx.beginPath(); ctx.ellipse(0, 4, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.scale(w.facing || 1, 1);
    ctx.fillStyle = '#5a636e';
    ctx.strokeStyle = '#21252b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-16, -18, 28, 16, 7);
    ctx.fill(); ctx.stroke();
    // Wolf head & ears
    ctx.beginPath();
    ctx.arc(14, -15, 8.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, -22); ctx.lineTo(13, -30); ctx.lineTo(17, -21); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Glowing amber eye
    ctx.fillStyle = '#ffcf48';
    ctx.beginPath(); ctx.arc(17, -16, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // HP bar
    const pct = Math.max(0, w.hp / Math.max(1, w.maxHp));
    ctx.fillStyle = 'rgba(20, 12, 10, 0.8)';
    ctx.fillRect(w.x - 18, w.y - 35, 36, 5);
    ctx.fillStyle = '#d9483b';
    ctx.fillRect(w.x - 17, w.y - 34, Math.round(34 * pct), 3);
  }

  drawPassingCaravan(ctx, x, y, tripCount) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(20, 12, 8, 0.28)';
    ctx.beginPath(); ctx.ellipse(0, 5, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e5cfa9';
    ctx.strokeStyle = '#382114';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(-24, -26, 48, 22, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1d6960';
    ctx.fillRect(-22, -13, 44, 5);
    ctx.fillStyle = 'rgba(24, 14, 10, 0.8)';
    ctx.beginPath(); ctx.roundRect(-34, 10, 68, 15, 4); ctx.fill();
    ctx.fillStyle = '#a8f2c2';
    ctx.font = '700 9.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`商队·第${tripCount}趟`, 0, 20.5);
    ctx.restore();
  }

  drawWheelRuts(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(104, 62, 28, 0.55)';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 6]);
    for (const off of [-10, 10]) {
      ctx.beginPath();
      ctx.moveTo(1100 + off, 3320);
      ctx.lineTo(1100 + off, 2740);
      ctx.lineTo(720 + off, 2560);
      ctx.lineTo(550 + off, 2220);
      ctx.lineTo(430 + off, 1960);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawLandmarksAndSignposts(ctx, s) {
    const signs = [
      { x: 1037, y: 2646, text: '←西桥 ｜ 风车村→' },
      { x: 895, y: 3448, text: '🚪 铁匠铺门口' },
      { x: 1310, y: 3448, text: '🚪 公会门口' },
      ...this.drawValley ? [] : [{ x: 1690, y: 1945, text: '青石矿洞井口' }],
    ];
    for (const sg of signs) {
      ctx.fillStyle = 'rgba(34, 21, 14, 0.8)';
      ctx.beginPath();
      ctx.roundRect(sg.x - 50, sg.y - 11, 100, 18, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(228, 173, 74, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#ffeec2';
      ctx.font = '700 10px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sg.text, sg.x, sg.y + 1.5);
    }

    // Meadow side-road optional discovery crate (W25)
    ctx.fillStyle = '#8b572b';
    ctx.strokeStyle = '#2c180f';
    ctx.lineWidth = 2;
    ctx.fillRect(838, 2780, 24, 18);
    ctx.strokeRect(838, 2780, 24, 18);
    ctx.fillStyle = '#ffe9aa';
    ctx.font = '700 9.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('侧路旧箱', 850, 2810);

    // R16 / W25: Directional Wolf Warning Banner pointing clearly WEST toward West Bridge (550, 2315) before clear,
    // switching to a calm teal White-Feather open-road banner after bridge clears!
    ctx.strokeStyle = '#472a18';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(670, 2545); ctx.lineTo(670, 2492); ctx.stroke();
    ctx.fillStyle = s.westCart.cleared ? '#186b62' : '#9c251c';
    ctx.strokeStyle = '#24140d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(670, 2494);
    ctx.lineTo(638, 2505); // Clearly points WEST toward West Bridge!
    ctx.lineTo(670, 2517);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(28, 16, 11, 0.84)';
    ctx.beginPath(); ctx.roundRect(622, 2472, 92, 16, 4); ctx.fill();
    ctx.fillStyle = s.westCart.cleared ? '#a8f7d0' : '#ffcf96';
    ctx.font = '700 9.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.westCart.cleared ? '◀ 西桥已通车' : '◀ 西桥狼患', 668, 2483.5);

    // West Bridge south status marker (clearly contrasts pre-clear blocked vs post-clear open road!)
    ctx.fillStyle = s.westCart.cleared ? 'rgba(21, 78, 56, 0.85)' : 'rgba(130, 38, 26, 0.85)';
    ctx.beginPath(); ctx.roundRect(500, 2354, 100, 16, 4); ctx.fill();
    ctx.fillStyle = s.westCart.cleared ? '#c5ffe0' : '#ffe4c4';
    ctx.font = '700 9.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.westCart.cleared ? `西桥通车·第${s.westCart.tripNo}车已过` : '西桥受阻·卡绳待解', 550, 2365);

    // East Mine-Cart Tracks from Windmill -> East Bridge -> Mine Camp (W25 landmark!)
    ctx.save();
    if (!this.drawValley) {
      ctx.strokeStyle = 'rgba(72, 54, 42, 0.62)';
      ctx.lineWidth = 2.2;
      for (const off of [-6, 6]) {
        ctx.beginPath();
        ctx.moveTo(1540 + off, 2610);
        ctx.lineTo(1610 + off, 2440);
        ctx.lineTo(1635 + off, 2220);
        ctx.lineTo(1685 + off, 1985);
        ctx.stroke();
      }
    }
    // Surface steel outcrop at Mine Camp (W27)
    const minedSurf = (s.mine.nodesMined || []).includes('surface');
    if (this.drawValleyOre) { this.drawValleyOre(ctx, minedSurf); ctx.restore(); return; }
    ctx.fillStyle = minedSurf ? '#58616a' : '#5bb6d8';
    ctx.strokeStyle = '#1d242b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1640, 2002); ctx.lineTo(1652, 2012); ctx.lineTo(1648, 2024); ctx.lineTo(1632, 2024); ctx.lineTo(1628, 2012);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#eef8ff';
    ctx.font = '700 9.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(minedSurf ? '露头矿(已采)' : '露头精钢', 1640, 2037);
    ctx.restore();
  }

  drawCustomGroundDrop(ctx, drop) {
    ctx.save();
    ctx.translate(drop.x, drop.y);
    ctx.fillStyle = 'rgba(255, 224, 130, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, 14 + Math.sin(this.engine.time * 5) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#87a8bf';
    ctx.strokeStyle = '#241812';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -9); ctx.lineTo(9, -2); ctx.lineTo(6, 8); ctx.lineTo(-6, 8); ctx.lineTo(-9, -2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff3d4';
    ctx.font = '700 10px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${drop.item.name}×${drop.item.count}`, 0, 20);
    ctx.restore();
  }

  drawVillagerNpc(ctx, x, y, label, bodyCol, hairCol) {
    const ink = '#2d1c15';
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(20,12,8,0.3)';
    ctx.beginPath(); ctx.ellipse(0, 2, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-10, -28, 20, 24, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffdbb5';
    ctx.beginPath(); ctx.arc(0, -37, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = hairCol;
    ctx.beginPath(); ctx.arc(0, -40, 10.5, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(24,14,10,0.82)';
    ctx.beginPath(); ctx.roundRect(-36, 6, 72, 16, 5); ctx.fill();
    ctx.fillStyle = '#ffe9b2';
    ctx.font = '700 9.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 17);
    ctx.restore();
  }

  /**
   * L05/L06/L08: Placeholder cel-shaded Dawn Capital City Guard patrol knight (Eileen).
   * Draws unified player-forged weapon via `drawWeaponUnifiedCanvas` + subtle teal-gold patrol tag ONLY once verified!
   * Keeps map screen clean (no baked player name, orderId, or long dialogue!).
   */
  drawEileenPatrolCanvas(ctx, { x, y, facing = 1, pose = 'idle', t = 0, weapon = null, hasDeliveredSword = false }) {
    const scale = 0.78;
    const rig = getPoseRig(pose, t, facing);
    const ink = '#241712';

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Contact shadow
    ctx.fillStyle = 'rgba(20, 12, 8, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 16, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, rig.bobY);

    // Armored greaves & boots
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.fillStyle = '#485568';
    ctx.beginPath();
    ctx.roundRect(-7.5 + rig.legL * 0.45, -14, 6, 11, 2.5);
    ctx.roundRect(1.5 + rig.legR * 0.45, -14, 6, 11, 2.5);
    ctx.fill(); ctx.stroke();

    // City Guard steel-blue surcoat & brass trim
    ctx.fillStyle = '#2d5370';
    ctx.beginPath();
    ctx.roundRect(-10.5, -37, 21, 24, 5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d9b056';
    ctx.fillRect(-10, -22, 20, 3);

    // Off-hand City Guard kite shield
    const shX = -11 * facing;
    ctx.fillStyle = '#9db1c4';
    ctx.beginPath();
    ctx.moveTo(shX - 5, -34);
    ctx.lineTo(shX + 5, -34);
    ctx.lineTo(shX + 4, -22);
    ctx.lineTo(shX, -15);
    ctx.lineTo(shX - 4, -22);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Patrol sword tag / teal-gold ribbon cue ONLY when carrying verified delivered sword (L06!)
    if (hasDeliveredSword) {
      ctx.fillStyle = '#18756b';
      ctx.strokeStyle = '#f2c864';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(3 * facing - 4, -21, 8, 10, 2);
      ctx.fill(); ctx.stroke();
    }

    // Head & silver-ash hair braid
    ctx.fillStyle = '#ffe0be';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -50, 12.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7e8fa3';
    ctx.beginPath();
    ctx.arc(0, -53, 12.8, Math.PI * 0.92, Math.PI * 2.08);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Eyes
    ctx.fillStyle = '#1f364d';
    ctx.beginPath();
    ctx.arc(3.8 * facing, -49, 1.9, 0, Math.PI * 2);
    ctx.arc(-3.2 * facing, -49, 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Sword hand
    ctx.strokeStyle = '#c5d2de';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(7 * facing, -32);
    ctx.lineTo(rig.handX, rig.handY);
    ctx.stroke();

    if (weapon && hasDeliveredSword) {
      ctx.save();
      ctx.translate(rig.handX, rig.handY);
      ctx.rotate(rig.handAngle);
      drawWeaponUnifiedCanvas(ctx, weapon, {
        scale: 0.78,
        glow: weapon.glow !== false,
      });
      ctx.restore();
    } else {
      // Standard plain guard issue baton/shortblade before delivery
      ctx.save();
      ctx.translate(rig.handX, rig.handY);
      ctx.rotate(rig.handAngle);
      ctx.fillStyle = '#8b95a0';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-1.8, -28, 3.6, 22);
      ctx.strokeRect(-1.8, -28, 3.6, 22);
      ctx.fillStyle = '#5e4430';
      ctx.fillRect(-4.5, -7, 9, 3);
      ctx.restore();
    }

    ctx.fillStyle = '#5c402c';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(rig.handX, rig.handY, 3.6, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    ctx.restore();

    // Compact ground label (no player name or orderId!)
    ctx.fillStyle = hasDeliveredSword ? 'rgba(18, 74, 66, 0.90)' : 'rgba(24, 14, 10, 0.82)';
    ctx.beginPath();
    ctx.roundRect(-38, 7, 76, 16, 5);
    ctx.fill();
    ctx.fillStyle = hasDeliveredSword ? '#ffeaa0' : '#dbe9f5';
    ctx.font = '700 9.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(hasDeliveredSword ? '艾琳·巡防剑' : '艾琳·巡哨', 0, 18);
    ctx.restore();
  }

  drawDirectionCompass(ctx, px, py, target) {
    const dx = target.x - px;
    const dy = target.y - py;
    const dist = Math.hypot(dx, dy);
    if (dist < 70) return;
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(px + Math.cos(ang) * 46, py + Math.sin(ang) * 46);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffe07a';
    ctx.strokeStyle = '#3b1e0c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}
