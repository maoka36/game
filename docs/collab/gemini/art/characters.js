// Independent cel-shaded character & weapon joint-rigged renderer (G06 + G13).
// Characters (Lea, Bran, Ryan, Ella, Nora, Greven, Mira) and weapons are rendered independently;
// weapon grip follows animated hand pivot (handX, handY, handAngle), and empty-handed leaves ZERO sword residue.

import { renderFeatherSwordSVG, SWORD_GRADES } from './weapons.js';

/**
 * Draw any of the 5-grade Feather Swords onto a Canvas 2D context anchored at the grip center (0, 0),
 * pointing UP along -Y so it rotates directly with a character's hand angle!
 * Works identically with glow=true or glow=false so silhouettes stay unmistakable.
 */
export function drawFeatherSwordCanvas(ctx, opts = {}) {
  const {
    grade = 0,
    handle = 'wood',
    weight = 12,
    scale = 1,
    glow = true,
    damagedGuard = false,
  } = opts;

  const g = Math.max(0, Math.min(4, Number(grade) || 0));
  const isLeather = handle === 'leather';
  const isHeavy = weight >= 15;
  const ink = '#2b1a13';

  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const bladeW = isHeavy ? 6.4 : (g >= 4 ? 5.6 : g >= 3 ? 5.0 : 4.4);
  const bladeLen = isHeavy ? 52 : 48;
  const guardY = -12;
  const tipY = guardY - bladeLen;
  const pommelY = 14;

  // Optional subtle aura for grade 3-4 when glow enabled
  if (glow && g >= 3) {
    ctx.save();
    ctx.shadowColor = g === 4 ? 'rgba(255,190,65,0.75)' : 'rgba(65,220,200,0.65)';
    ctx.shadowBlur = g === 4 ? 10 : 6;
    ctx.fillStyle = g === 4 ? 'rgba(255,215,110,0.2)' : 'rgba(90,235,215,0.18)';
    ctx.beginPath();
    ctx.moveTo(0, tipY - 3);
    ctx.lineTo(bladeW + 3, guardY);
    ctx.lineTo(-(bladeW + 3), guardY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 1) Blade body
  const bladeColors = [
    ['#8d8a86', '#5e5a56'],
    ['#f3f5f8', '#b8c2ce'],
    ['#ffffff', '#b8c9d8'],
    ['#ffffff', '#9ad4df'],
    ['#fffdf4', '#dfd3bc'],
  ][g];
  const grad = ctx.createLinearGradient(-bladeW, 0, bladeW, 0);
  grad.addColorStop(0, bladeColors[0]);
  grad.addColorStop(1, bladeColors[1]);

  ctx.fillStyle = grad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, tipY);
  ctx.lineTo(bladeW * 0.78, tipY + 9);
  ctx.lineTo(bladeW, guardY);
  ctx.lineTo(-bladeW, guardY);
  ctx.lineTo(-bladeW * 0.78, tipY + 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Blade grade interior markings (clear even without glow)
  if (g === 1) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, tipY + 4);
    ctx.lineTo(0, guardY - 2);
    ctx.stroke();
  } else if (g === 2) {
    ctx.strokeStyle = '#5e7082';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, tipY + 12);
    ctx.lineTo(0, guardY - 5);
    ctx.stroke();
  } else if (g === 3) {
    ctx.strokeStyle = '#18bba8';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(0, tipY + 9);
    ctx.lineTo(0, guardY - 3);
    ctx.stroke();
  } else if (g === 4) {
    // Gilded filigree + orange fire-opal edge segments + broken halo
    ctx.strokeStyle = '#e5a332';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, tipY + 10);
    ctx.lineTo(0, guardY - 3);
    ctx.stroke();
    ctx.strokeStyle = '#f26a1b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-bladeW + 0.8, tipY + 15);
    ctx.lineTo(-bladeW + 0.8, tipY + 28);
    ctx.moveTo(bladeW - 0.8, tipY + 15);
    ctx.lineTo(bladeW - 0.8, tipY + 28);
    ctx.stroke();
    // Broken golden halo
    ctx.strokeStyle = '#f5bf4b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, guardY - 12, 11.5, 3.2, 0, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, guardY - 12, 11.5, 3.2, 0, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // 2) Grip (wood vs teal leather wrap)
  ctx.fillStyle = isLeather ? '#16756e' : '#8b5a34';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-3.2, guardY + 1, 6.4, pommelY - guardY - 2, 2);
  ctx.fill();
  ctx.stroke();

  // Grip wrap detail
  ctx.strokeStyle = isLeather ? '#52dcc6' : '#583318';
  ctx.lineWidth = 1;
  for (let y = guardY + 5; y < pommelY - 2; y += 4.2) {
    ctx.beginPath();
    ctx.moveTo(-2.7, y);
    ctx.lineTo(2.7, y - (isLeather ? 2.2 : 0));
    ctx.stroke();
  }

  // 3) Pommel & Red Tassel
  if (g === 0) {
    ctx.fillStyle = '#6b6661';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, pommelY + 2.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#eab142';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, pommelY - 1);
    ctx.lineTo(4, pommelY + 3);
    ctx.lineTo(0, pommelY + 7);
    ctx.lineTo(-4, pommelY + 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red tassel (longer for grade 2+)
    ctx.fillStyle = '#cc3826';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.1;
    const tLen = g === 1 ? 7 : g === 4 ? 14 : 11;
    ctx.beginPath();
    ctx.moveTo(-1.2, pommelY + 7);
    ctx.lineTo(-3.4, pommelY + 7 + tLen);
    ctx.lineTo(0, pommelY + 5.5 + tLen);
    ctx.lineTo(3.4, pommelY + 7 + tLen);
    ctx.lineTo(1.2, pommelY + 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 4) Crossguard — unmistakable silhouette per grade!
  ctx.save();
  ctx.translate(0, guardY);
  if (damagedGuard) ctx.rotate(0.18);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;

  if (g === 0) {
    ctx.fillStyle = '#5c5853';
    ctx.beginPath();
    ctx.roundRect(-11, -2, 22, 4, 1.5);
    ctx.fill();
    ctx.stroke();
  } else if (g === 1) {
    ctx.fillStyle = '#eab142';
    ctx.beginPath();
    ctx.moveTo(-13, -4);
    ctx.quadraticCurveTo(-8, 3, 0, 3);
    ctx.quadraticCurveTo(8, 3, 13, -4);
    ctx.quadraticCurveTo(8, 0, 0, -2.5);
    ctx.quadraticCurveTo(-8, 0, -13, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (g === 2) {
    ctx.fillStyle = '#eab142';
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.quadraticCurveTo(-11, 2, -18, -10);
    ctx.quadraticCurveTo(-10, -4, -4, -2);
    ctx.lineTo(0, -5);
    ctx.lineTo(4, -2);
    ctx.quadraticCurveTo(10, -4, 18, -10);
    ctx.quadraticCurveTo(11, 2, 0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Teal diamond
    ctx.fillStyle = '#25c2b2';
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(3.6, 0.5);
    ctx.lineTo(0, 5.5);
    ctx.lineTo(-3.6, 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (g === 3) {
    // Double wing sweeping upward
    ctx.fillStyle = '#f0ba49';
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.lineTo(-10, 4);
    ctx.lineTo(-18, -12);
    ctx.lineTo(-9, -4);
    ctx.lineTo(-12, -18);
    ctx.lineTo(-3.5, -4);
    ctx.lineTo(0, -7);
    ctx.lineTo(3.5, -4);
    ctx.lineTo(12, -18);
    ctx.lineTo(9, -4);
    ctx.lineTo(18, -12);
    ctx.lineTo(10, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#33e5d2';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4.2, 0.5);
    ctx.lineTo(0, 6.5);
    ctx.lineTo(-4.2, 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Grade 4: Grand falcon wings + amber sunstone over teal gem
    ctx.fillStyle = '#f5c24f';
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.lineTo(-11, 5);
    ctx.lineTo(-22, -9);
    ctx.lineTo(-12, -4);
    ctx.lineTo(-17, -18);
    ctx.lineTo(-6, -6);
    ctx.lineTo(0, -10);
    ctx.lineTo(6, -6);
    ctx.lineTo(17, -18);
    ctx.lineTo(12, -4);
    ctx.lineTo(22, -9);
    ctx.lineTo(11, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#25c2b2';
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.lineTo(3.5, 5.5);
    ctx.lineTo(0, 9.5);
    ctx.lineTo(-3.5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff9824';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(4.5, -1.5);
    ctx.lineTo(0, 4);
    ctx.lineTo(-4.5, -1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

/**
 * Computes animated hand grip pivot (x, y, angle) for a pose & time t.
 * Used by both Lea and Bran so weapon & hand stay strictly locked together!
 */
export function getPoseRig(pose = 'idle', t = 0, facing = 1) {
  const breathe = Math.sin(t * 3.1) * 1.6;
  if (pose === 'walk') {
    const stride = Math.sin(t * 7.5);
    return {
      bobY: Math.abs(stride) * -2.8,
      legL: stride * 6,
      legR: -stride * 6,
      handX: 16 * facing + stride * 3,
      handY: -22 + Math.abs(stride) * -1.8,
      handAngle: (0.45 + stride * 0.14) * facing,
      sheathed: false,
    };
  }
  if (pose === 'grip') {
    // Presenting / testing balance of the sword out in front
    const sway = Math.sin(t * 3.6) * 0.16;
    return {
      bobY: breathe * 0.7,
      legL: -2,
      legR: 2,
      handX: 21 * facing,
      handY: -28 + breathe,
      handAngle: (0.62 + sway) * facing,
      sheathed: false,
    };
  }
  if (pose === 'draw') {
    // Crisp combat ready draw stance
    return {
      bobY: -1.5 + breathe * 0.5,
      legL: -6,
      legR: 6,
      handX: 24 * facing,
      handY: -31 + breathe * 0.6,
      handAngle: (0.95 + Math.sin(t * 5) * 0.05) * facing,
      sheathed: false,
    };
  }
  if (pose === 'slash') {
    // Wide sweeping forward cut
    return {
      bobY: -3,
      legL: -8,
      legR: 8,
      handX: 28 * facing,
      handY: -25,
      handAngle: 1.65 * facing,
      sheathed: false,
    };
  }
  if (pose === 'sheathe') {
    // Hand moves to waist scabbard; sword tucked at hip (or absent if empty-handed)
    return {
      bobY: breathe * 0.5,
      legL: -1,
      legR: 1,
      handX: -9 * facing,
      handY: -17 + breathe * 0.5,
      handAngle: -2.4 * facing,
      sheathed: true,
    };
  }
  // Default idle
  return {
    bobY: breathe,
    legL: -2,
    legR: 2,
    handX: 16 * facing,
    handY: -21 + breathe,
    handAngle: (0.28 + Math.sin(t * 2.4) * 0.06) * facing,
    sheathed: false,
  };
}

/**
 * Draw cel-shaded Lea (白羽绿帽 + 金辫 + 青绿斗篷) on Canvas 2D at foot position (x, y).
 * When weapon === null, strictly draws EMPTY hands with NO sword residue (G06).
 */
export function drawLeaCanvas(ctx, opts = {}) {
  const {
    x = 0,
    y = 0,
    scale = 1,
    facing = 1,
    pose = 'idle',
    t = 0,
    weapon = null, // null | { grade, handle, weight, glow }
    label = '',
  } = opts;

  const rig = getPoseRig(pose, t, facing);
  const ink = '#2c1c16';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Ground contact shadow
  ctx.fillStyle = 'rgba(26, 16, 12, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, rig.bobY);

  // Quiver on back
  ctx.save();
  ctx.translate(-10 * facing, -35);
  ctx.rotate(-0.32 * facing);
  ctx.fillStyle = '#754626';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-4.5, -14, 9, 22, 2.5);
  ctx.fill();
  ctx.stroke();
  // Arrow fletchings
  ctx.fillStyle = '#fff9ea';
  ctx.fillRect(-3.5, -19, 3, 5);
  ctx.fillRect(0.8, -18, 3, 4.5);
  ctx.restore();

  // Legs & small grey boots
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.fillStyle = '#4c3e3a';
  ctx.beginPath();
  ctx.roundRect(-8 + rig.legL * 0.4, -15, 6.5, 13, 3);
  ctx.roundRect(1.5 + rig.legR * 0.4, -15, 6.5, 13, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#8b8a8f';
  ctx.beginPath();
  ctx.roundRect(-9.5 + rig.legL * 0.5, -6, 8.5, 6, 2.5);
  ctx.roundRect(1 + rig.legR * 0.5, -6, 8.5, 6, 2.5);
  ctx.fill();
  ctx.stroke();

  // Deep teal travelling cloak
  const capeSway = Math.sin(t * 3.8) * 2.5;
  ctx.fillStyle = '#15665e';
  ctx.beginPath();
  ctx.moveTo(-12 * facing, -39);
  ctx.quadraticCurveTo((-21 - capeSway) * facing, -24, (-16 - capeSway) * facing, -11);
  ctx.lineTo(11 * facing, -12);
  ctx.quadraticCurveTo(14 * facing, -26, 10 * facing, -39);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brown leather tunic & gold buckle belt
  ctx.fillStyle = '#7e4a2b';
  ctx.beginPath();
  ctx.roundRect(-9, -37, 18, 22, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#eab142';
  ctx.fillRect(-3, -24, 6, 4.5);

  // Scabbard at waist (empty scabbard when sword is drawn, or holding hilt when sheathed)
  ctx.save();
  ctx.translate(-9 * facing, -19);
  ctx.rotate(-0.6 * facing);
  ctx.fillStyle = '#3b2418';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-2.5, 0, 5, 18, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Head
  ctx.fillStyle = '#ffdbb5';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -52, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Honey-blonde bangs & side braid
  ctx.fillStyle = '#f2be54';
  ctx.beginPath();
  ctx.arc(0, -55, 13.8, Math.PI * 0.95, Math.PI * 2.05);
  ctx.lineTo(11, -50);
  ctx.lineTo(5, -54);
  ctx.lineTo(0, -49);
  ctx.lineTo(-6, -54);
  ctx.lineTo(-12, -50);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Prominent side braid on left/back side
  ctx.beginPath();
  ctx.moveTo(-10 * facing, -47);
  ctx.quadraticCurveTo(-18 * facing, -36, -13 * facing, -23);
  ctx.quadraticCurveTo(-8 * facing, -20, -7 * facing, -26);
  ctx.quadraticCurveTo(-11 * facing, -35, -6 * facing, -45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Braid notches
  ctx.strokeStyle = '#b47720';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-14 * facing, -38); ctx.lineTo(-8 * facing, -36);
  ctx.moveTo(-14 * facing, -31); ctx.lineTo(-8 * facing, -29);
  ctx.stroke();

  // Eyes & smile
  ctx.fillStyle = '#2d2120';
  ctx.beginPath();
  ctx.arc(4 * facing, -51, 2.2, 0, Math.PI * 2);
  ctx.arc(-3.5 * facing, -51, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(3.5 * facing, -51.8, 0.85, 0, Math.PI * 2);
  ctx.arc(-4 * facing, -51.8, 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5c2d1d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0.5 * facing, -46.5, 2.8, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Green felt cap + iconic WHITE FEATHER
  ctx.fillStyle = '#2d7243';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-16, -57);
  ctx.quadraticCurveTo(-4, -76, 16, -63);
  ctx.quadraticCurveTo(18, -56, 15, -55);
  ctx.quadraticCurveTo(0, -61, -16, -57);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Brass hat band
  ctx.strokeStyle = '#eab142';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, -57.5);
  ctx.quadraticCurveTo(0, -61.5, 14.5, -56);
  ctx.stroke();
  // Crisp White Feather plume
  ctx.fillStyle = '#fffdf7';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(6 * facing, -64);
  ctx.quadraticCurveTo(16 * facing, -82, 26 * facing, -77);
  ctx.quadraticCurveTo(20 * facing, -68, 12 * facing, -63);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front arm leading strictly to (rig.handX, rig.handY)
  ctx.strokeStyle = '#1b7a70';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(6 * facing, -33);
  ctx.lineTo(rig.handX, rig.handY);
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(6 * facing, -36);
  ctx.lineTo(rig.handX, rig.handY - 2.5);
  ctx.stroke();

  // Weapon rendered INDEPENDENTLY at exact hand pivot — ONLY when weapon !== null!
  if (weapon) {
    ctx.save();
    ctx.translate(rig.handX, rig.handY);
    ctx.rotate(rig.handAngle);
    drawFeatherSwordCanvas(ctx, {
      grade: weapon.grade ?? 0,
      handle: weapon.handle ?? 'wood',
      weight: weapon.weight ?? 12,
      scale: rig.sheathed ? 0.62 : 0.92,
      glow: weapon.glow !== false,
      damagedGuard: !!weapon.damagedGuard,
    });
    ctx.restore();
  }

  // Gloved hand over grip (or cleanly empty!)
  ctx.fillStyle = '#6c3a23';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(rig.handX, rig.handY, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore(); // end bobY

  if (label) {
    ctx.fillStyle = 'rgba(26, 16, 12, 0.78)';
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

/**
 * Draw cel-shaded Bran (布兰: 宽肩 + 红围巾 + 断剑鞘) on Canvas 2D at foot position (x, y).
 * When weapon === null, strictly empty hands with zero sword residue (G06).
 */
export function drawBranCanvas(ctx, opts = {}) {
  const {
    x = 0,
    y = 0,
    scale = 1,
    facing = 1,
    pose = 'idle',
    t = 0,
    weapon = null, // null | { grade, handle, weight, glow }
    label = '',
  } = opts;

  const rig = getPoseRig(pose, t, facing);
  const ink = '#2b1914';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Shadow
  ctx.fillStyle = 'rgba(26, 16, 12, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, rig.bobY);

  // Sturdy legs & heavy boots
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.3;
  ctx.fillStyle = '#3c3641';
  ctx.beginPath();
  ctx.roundRect(-11 + rig.legL * 0.4, -17, 9, 14, 3);
  ctx.roundRect(2 + rig.legR * 0.4, -17, 9, 14, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5c3622';
  ctx.beginPath();
  ctx.roundRect(-12.5 + rig.legL * 0.5, -7, 10.5, 7, 2.5);
  ctx.roundRect(2 + rig.legR * 0.5, -7, 10.5, 7, 2.5);
  ctx.fill();
  ctx.stroke();

  // Broad-shouldered russet leather guard vest
  ctx.fillStyle = '#8b522f';
  ctx.beginPath();
  ctx.roundRect(-15, -42, 30, 27, 7);
  ctx.fill();
  ctx.stroke();
  // Rolled cream tunic shoulders
  ctx.fillStyle = '#efe0c0';
  ctx.beginPath();
  ctx.arc(-14, -36, 6, 0, Math.PI * 2);
  ctx.arc(14, -36, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Heavy belt & steel buckle
  ctx.fillStyle = '#472719';
  ctx.fillRect(-15, -23, 30, 6);
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(-4, -23, 8, 6);

  // Signature RED SCARF (with fluttering tail)
  const flutter = Math.sin(t * 4.2) * 3;
  ctx.fillStyle = '#c83928';
  ctx.beginPath();
  ctx.moveTo(-12 * facing, -41);
  ctx.quadraticCurveTo((-24 - flutter) * facing, -35, (-22 - flutter) * facing, -23);
  ctx.lineTo(-14 * facing, -27);
  ctx.quadraticCurveTo(-15 * facing, -35, -8 * facing, -39);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-13, -44, 26, 7.5, 4);
  ctx.fill();
  ctx.stroke();

  // Head & short brown hair + friendly beard stubble
  ctx.fillStyle = '#f1bf93';
  ctx.beginPath();
  ctx.arc(0, -56, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Hair
  ctx.fillStyle = '#533223';
  ctx.beginPath();
  ctx.arc(0, -59, 14, Math.PI * 0.92, Math.PI * 2.08);
  ctx.lineTo(12, -55);
  ctx.lineTo(4, -59);
  ctx.lineTo(-5, -55);
  ctx.lineTo(-13, -55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Square jaw beard
  ctx.fillStyle = '#533223';
  ctx.beginPath();
  ctx.arc(0, -52, 11.5, 0.2, Math.PI - 0.2);
  ctx.quadraticCurveTo(0, -45, -10.5, -50);
  ctx.fill();
  // Eyes & eyebrows
  ctx.fillStyle = '#2b1b15';
  ctx.beginPath();
  ctx.arc(4.2 * facing, -56, 2.1, 0, Math.PI * 2);
  ctx.arc(-4.2 * facing, -56, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3b2116';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(1.5 * facing, -60); ctx.lineTo(7 * facing, -59.5);
  ctx.moveTo(-7 * facing, -59.5); ctx.lineTo(-1.5 * facing, -60);
  ctx.stroke();

  // Front arm to hand pivot
  const hx = rig.handX + 3 * facing;
  const hy = rig.handY - 2;
  ctx.strokeStyle = '#d8a67c';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(11 * facing, -35);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  // Weapon rendered ONLY if weapon !== null
  if (weapon) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(rig.handAngle);
    drawFeatherSwordCanvas(ctx, {
      grade: weapon.grade ?? 0,
      handle: weapon.handle ?? 'wood',
      weight: weapon.weight ?? 16,
      scale: rig.sheathed ? 0.65 : 1.0,
      glow: weapon.glow !== false,
    });
    ctx.restore();
  }

  // Hand
  ctx.fillStyle = '#5a3220';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.arc(hx, hy, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  if (label) {
    ctx.fillStyle = 'rgba(26, 16, 12, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-34, 8, 68, 17, 6);
    ctx.fill();
    ctx.fillStyle = '#ffd9ba';
    ctx.font = '700 10.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 16.8);
  }
  ctx.restore();
}

/**
 * Cel-shaded protagonist portrait SVG (Ryan 男主 深蓝短发 / Ella 女主 铜红高马尾 + 额头黄铜护目镜 + 青绿围巾 + 铁砧皮围裙)
 * Used in Batch 4 G13 Guild License & HUD avatar!
 */
export function renderSmithPortraitSVG(gender = 0) {
  const girl = gender === 1;
  const ink = '#2d1e29';
  const hair = girl ? '#c94c2c' : '#2f354c';
  const hairHi = girl ? '#f5843c' : '#586485';
  const eyeCol = girl ? '#d47f20' : '#1b8a82';

  return `<svg viewBox="0 0 120 132" role="img" aria-label="${girl ? '女铁匠主角' : '男铁匠主角'}">
    <!-- Back ponytail for female smith -->
    ${girl ? `
      <path d="M 80 34 C 102 28 112 52 103 78 C 98 88 86 90 83 80 C 88 68 84 52 74 44 Z" fill="${hair}" stroke="${ink}" stroke-width="2.5"/>
      <path d="M 84 42 C 98 44 101 62 93 74" fill="none" stroke="${hairHi}" stroke-width="3" stroke-linecap="round"/>
      <path d="M 76 32 L 89 24 L 91 37 L 79 40 Z" fill="#17857c" stroke="${ink}" stroke-width="2"/>
    ` : ''}
    <!-- Shoulders & ivory work shirt -->
    <path d="M 24 128 L 28 92 Q 60 80 92 92 L 96 128 Z" fill="#f7ead0" stroke="${ink}" stroke-width="2.5"/>
    <!-- Chestnut leather blacksmith apron with anvil crest -->
    <path d="M 35 92 L 85 92 L 88 128 L 32 128 Z" fill="#9a4b2e" stroke="${ink}" stroke-width="2.4"/>
    <path d="M 41 92 L 41 128 M 79 92 L 79 128" stroke="#f5c26b" stroke-width="1.3" stroke-dasharray="3 3"/>
    <path d="M 52 105 H 68 L 66 111 H 55 L 53 115 H 67" fill="none" stroke="#ffd878" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- Flying teal neckerchief -->
    <path d="M 34 86 Q 60 99 86 86 Q 76 102 60 101 Q 44 102 34 86 Z" fill="#148179" stroke="${ink}" stroke-width="2.2"/>
    <path d="M 38 92 L 15 100 L 22 108 L 43 97 Z" fill="#148179" stroke="${ink}" stroke-width="2"/>
    <polygon points="60,92 65,97 60,102 55,97" fill="#f2b949" stroke="${ink}" stroke-width="1.5"/>
    <!-- Face -->
    <ellipse cx="60" cy="60" rx="25" ry="26" fill="${girl ? '#ffdcba' : '#ffd1a6'}" stroke="${ink}" stroke-width="2.5"/>
    <!-- Hair silhouette -->
    ${girl
      ? `<path d="M 33 56 C 32 28 48 20 62 20 C 80 20 88 34 87 56 L 78 44 L 73 53 L 60 41 L 52 52 L 42 44 Z" fill="${hair}" stroke="${ink}" stroke-width="2.4"/>`
      : `<path d="M 31 54 L 26 42 L 36 39 L 33 26 L 48 27 L 57 16 L 68 25 L 82 22 L 80 35 L 91 39 L 86 55 L 77 45 L 67 52 L 58 42 L 47 52 L 39 44 Z" fill="${hair}" stroke="${ink}" stroke-width="2.4"/>`
    }
    <!-- Brass forehead goggles with turquoise glass -->
    <path d="M 33 42 Q 60 32 87 42" fill="none" stroke="#6d3a24" stroke-width="6" stroke-linecap="round"/>
    <circle cx="48" cy="37" r="10.5" fill="#e8ae42" stroke="${ink}" stroke-width="2.2"/>
    <circle cx="48" cy="37" r="6.8" fill="#2199a0" stroke="#5c2d17" stroke-width="1.5"/>
    <path d="M 44 34 L 49 32" stroke="#c4fff8" stroke-width="2" stroke-linecap="round"/>
    <circle cx="72" cy="37" r="10.5" fill="#e8ae42" stroke="${ink}" stroke-width="2.2"/>
    <circle cx="72" cy="37" r="6.8" fill="#2199a0" stroke="#5c2d17" stroke-width="1.5"/>
    <path d="M 68 34 L 73 32" stroke="#c4fff8" stroke-width="2" stroke-linecap="round"/>
    <!-- Eyes & smile -->
    <ellipse cx="48" cy="61" rx="4.2" ry="5.2" fill="${eyeCol}" stroke="${ink}" stroke-width="1.6"/>
    <circle cx="46.8" cy="59" r="1.7" fill="#fff"/>
    <ellipse cx="72" cy="61" rx="4.2" ry="5.2" fill="${eyeCol}" stroke="${ink}" stroke-width="1.6"/>
    <circle cx="70.8" cy="59" r="1.7" fill="#fff"/>
    ${!girl ? `<rect x="38" y="68" width="9" height="4" rx="1.5" fill="#fff5de" stroke="#b98a62" stroke-width="1" transform="rotate(-10 42 70)"/>` : `<ellipse cx="41" cy="68" rx="4" ry="2.2" fill="#f08970" opacity="0.5"/><ellipse cx="79" cy="68" rx="4" ry="2.2" fill="#f08970" opacity="0.5"/>`}
    <path d="M 53 73 Q 60 79 67 73" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`;
}

export { renderFeatherSwordSVG, SWORD_GRADES };
