// Reusable vector weapon renderer (Feather Sword 5 grades + Helmet + Maker Mark).
// Cleanly architected so Batch 1 shelf/close-up and Batch 2 G05 3-scale comparison share ONE source of truth.

export const SWORD_GRADES = [
  { grade: 0, tier: '凡品', name: '旧炉', silhouetteHint: '直铁横档 · 素麻柄 · 圆铁首' },
  { grade: 1, tier: '良品', name: '初羽', silhouetteHint: '银脊直刃 · 短金弧护手 · 红结' },
  { grade: 2, tier: '精品', name: '归燕', silhouetteHint: '血槽银刃 · 双羽展开护手 · 青菱石红穗' },
  { grade: 3, tier: '神品', name: '长风', silhouetteHint: '双层上扬翼护手 · 贯穿青纹 · 编织柄' },
  { grade: 4, tier: '传说', name: '朝钟', silhouetteHint: '鹰翼日耀琥珀主石 · 断金环 · 鎏金铭文' },
];

let uidSeq = 0;

/**
 * Renders the Feather Sword family at grade 0..4 as an inline SVG string.
 * Supports:
 * - grade: 0..4 (旧炉 / 初羽 / 归燕 / 长风 / 朝钟)
 * - handle: 'wood' | 'leather'
 * - weight: number (16+ draws wider heavy blade)
 * - orientation: 'vertical' | 'horizontal'
 * - glow: boolean (when false, still clearly distinguishable by guard & blade geometry!)
 * - scaleMode: 'icon' | 'hand' | 'closeup'
 * - makerMark: boolean (shows small swallow-feather forge stamp near ricasso)
 */
export function renderFeatherSwordSVG(opts = {}) {
  const {
    grade = 0,
    handle = 'wood',
    weight = 12,
    orientation = 'vertical',
    glow = true,
    scaleMode = 'closeup',
    makerMark = true,
    damagedGuard = false,
  } = opts;

  const g = Math.max(0, Math.min(4, Number(grade) || 0));
  const id = `sw${++uidSeq}`;
  const isHeavy = weight >= 15;
  const isLeather = handle === 'leather';
  const strokeW = scaleMode === 'icon' ? 2.6 : scaleMode === 'hand' ? 2.1 : 1.75;
  const ink = '#2d1c15';

  const bladeW = isHeavy ? 15.5 : (g >= 4 ? 13 : g >= 3 ? 12 : 10.5);
  const tipY = isHeavy ? 14 : 10;
  const guardY = 148;
  const hiltBot = 204;

  // Blade palette by grade
  const bladePalettes = [
    ['#8d8a86', '#676460', '#4c4844'], // 0 旧炉 dark matte iron
    ['#f2f4f7', '#cfd6df', '#8f9aa8'], // 1 初羽 silver ridge
    ['#fbfdff', '#d6e1eb', '#8c9eb0'], // 2 归燕 polished silver
    ['#ffffff', '#d8ebf2', '#7a9eb2'], // 3 长风 cyan-tinted silver
    ['#fffdf5', '#ece7da', '#a59a87'], // 4 朝钟 warm celestial silver
  ][g];

  // Grip palette by wood vs leather
  const gripFill = isLeather
    ? (g >= 2 ? '#157770' : '#1b6d66')
    : '#8d5d38';
  const gripShade = isLeather ? '#0d4745' : '#5c381f';
  const gripHi = isLeather ? '#4ad0bc' : '#be8a58';

  const glowFilter = glow && g >= 3
    ? `filter="url(#${id}glow)"`
    : '';

  const defs = `
    <defs>
      <linearGradient id="${id}blL" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="${bladePalettes[0]}"/>
        <stop offset="50%" stop-color="${bladePalettes[1]}"/>
        <stop offset="100%" stop-color="${bladePalettes[2]}"/>
      </linearGradient>
      <linearGradient id="${id}gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fff0a6"/>
        <stop offset="45%" stop-color="#eab041"/>
        <stop offset="100%" stop-color="#96561b"/>
      </linearGradient>
      <linearGradient id="${id}gem" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#96fff0"/>
        <stop offset="55%" stop-color="#19a598"/>
        <stop offset="100%" stop-color="#0b4b4c"/>
      </linearGradient>
      <linearGradient id="${id}sun" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff4b8"/>
        <stop offset="45%" stop-color="#ff9922"/>
        <stop offset="100%" stop-color="#b83712"/>
      </linearGradient>
      ${glow && g >= 3 ? `
        <filter id="${id}glow" x="-30%" y="-20%" width="160%" height="140%">
          <feGaussianBlur stdDeviation="${g === 4 ? 3.5 : 2.2}" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>` : ''}
    </defs>
  `;

  // 1) Blade geometry
  const bwTop = bladeW * 0.72;
  const bladeOutline = `M 60 ${tipY} L ${60 + bwTop} ${tipY + 18} L ${60 + bladeW} ${guardY} L ${60 - bladeW} ${guardY} L ${60 - bwTop} ${tipY + 18} Z`;
  const bladeRightShade = `M 60 ${tipY} L ${60 + bwTop} ${tipY + 18} L ${60 + bladeW} ${guardY} L 60 ${guardY} Z`;

  let bladeDetails = '';
  if (g === 0) {
    // Matte dark iron with subtle forge dimples
    bladeDetails = `
      <line x1="60" y1="${tipY + 14}" x2="60" y2="${guardY - 2}" stroke="#3e3935" stroke-width="1.3"/>
      <path d="M 55 58 L 58 62 M 63 88 L 66 91 M 54 114 L 57 117" stroke="#b9b1a5" stroke-width="1" opacity="0.5"/>
    `;
  } else if (g === 1) {
    // Central ridge + bevel shine
    bladeDetails = `
      <line x1="60" y1="${tipY + 6}" x2="60" y2="${guardY - 2}" stroke="#ffffff" stroke-width="1.6"/>
      <path d="M ${60 - bwTop * 0.45} ${tipY + 26} L ${60 - bladeW * 0.45} ${guardY - 12}" stroke="#ffffff" stroke-width="1.4" opacity="0.65"/>
    `;
  } else if (g === 2) {
    // Distinct fuller groove
    bladeDetails = `
      <rect x="57.4" y="${tipY + 28}" width="5.2" height="${guardY - tipY - 40}" rx="2.5" fill="#77899b" stroke="#4d5d6d" stroke-width="1"/>
      <line x1="58.7" y1="${tipY + 30}" x2="58.7" y2="${guardY - 16}" stroke="#eef8ff" stroke-width="1"/>
    `;
  } else if (g === 3) {
    // Cyan inlaid center vein + subtle etched feather veins
    bladeDetails = `
      <rect x="57.8" y="${tipY + 20}" width="4.4" height="${guardY - tipY - 26}" rx="2" fill="#20c7b4" stroke="#0d5b57" stroke-width="1"/>
      <line x1="60" y1="${tipY + 23}" x2="60" y2="${guardY - 10}" stroke="#c6fff8" stroke-width="1.2"/>
      <path d="M 53 60 Q 50 86 54 112 M 67 60 Q 70 86 66 112" fill="none" stroke="#668899" stroke-width="1.1"/>
    `;
  } else {
    // Grade 4 Legendary: gilded filigree down fuller + warm fire-opal edge inlays + floating broken halo
    bladeDetails = `
      <path d="M ${60 - bwTop - 1} ${tipY + 22} L ${60 - bwTop * 0.65} ${tipY + 30} L ${60 - bladeW * 0.72} ${tipY + 58} L ${60 - bladeW + 1} ${tipY + 46} Z" fill="url(#${id}sun)" stroke="${ink}" stroke-width="0.9"/>
      <path d="M ${60 + bwTop + 1} ${tipY + 22} L ${60 + bwTop * 0.65} ${tipY + 30} L ${60 + bladeW * 0.72} ${tipY + 58} L ${60 + bladeW - 1} ${tipY + 46} Z" fill="url(#${id}sun)" stroke="${ink}" stroke-width="0.9"/>
      <path d="M ${60 - bladeW + 1} 82 L ${60 - bladeW * 0.62} 92 L ${60 - bladeW * 0.62} 118 L ${60 - bladeW + 1} 110 Z" fill="url(#${id}sun)" stroke="${ink}" stroke-width="0.9"/>
      <path d="M ${60 + bladeW - 1} 82 L ${60 + bladeW * 0.62} 92 L ${60 + bladeW * 0.62} 118 L ${60 + bladeW - 1} 110 Z" fill="url(#${id}sun)" stroke="${ink}" stroke-width="0.9"/>
      <path d="M 60 ${tipY + 22} C 64 46 65 80 62 138 L 58 138 C 55 80 56 46 60 ${tipY + 22} Z" fill="url(#${id}gold)" stroke="#6c3a11" stroke-width="1"/>
      <path d="M 33 119 A 29 7.5 0 0 1 87 119" fill="none" stroke="url(#${id}gold)" stroke-width="2.6" stroke-dasharray="14 6 20 6" stroke-linecap="round"/>
      <path d="M 38 123 A 24 6 0 0 0 82 123" fill="none" stroke="#ffdf84" stroke-width="1.5" stroke-dasharray="10 7" stroke-linecap="round"/>
    `;
  }

  // Maker's mark near ricasso
  const stampEl = makerMark
    ? `<g transform="translate(60 ${guardY - 12})" opacity="0.88">
         <path d="M -3.5 2 Q 0 -4 3.5 2 Q 0 0 -3.5 2 Z" fill="${g >= 2 ? '#e6a836' : '#3a2a20'}" stroke="${ink}" stroke-width="0.6"/>
       </g>`
    : '';

  // 2) Crossguard geometry — strictly distinct silhouette per grade even with glow=false!
  let guardEl = '';
  const tilt = damagedGuard ? 'transform="rotate(9 60 150)"' : '';
  if (g === 0) {
    // Narrow straight dark iron bar
    guardEl = `
      <g ${tilt}>
        <rect x="33" y="${guardY - 3}" width="54" height="7.5" rx="2.5" fill="#5b5753" stroke="${ink}" stroke-width="${strokeW}"/>
        <line x1="36" y1="${guardY - 1}" x2="84" y2="${guardY - 1}" stroke="#9b958d" stroke-width="1"/>
      </g>
    `;
  } else if (g === 1) {
    // Subtly curved short brass arc guard
    guardEl = `
      <g ${tilt}>
        <path d="M 28 ${guardY - 8} Q 34 ${guardY + 5} 60 ${guardY + 6} Q 86 ${guardY + 5} 92 ${guardY - 8} Q 87 ${guardY - 1} 68 ${guardY - 1} L 60 ${guardY - 6} L 52 ${guardY - 1} Q 33 ${guardY - 1} 28 ${guardY - 8} Z"
              fill="url(#${id}gold)" stroke="${ink}" stroke-width="${strokeW}" stroke-linejoin="round"/>
      </g>
    `;
  } else if (g === 2) {
    // Memorable forked gold feather crossguard swept upward + teal diamond gem
    guardEl = `
      <g ${tilt}>
        <path d="M 60 ${guardY + 10} L 45 ${guardY + 4} Q 25 ${guardY - 2} 17 ${guardY - 22} Q 29 ${guardY - 10} 44 ${guardY - 6} L 26 ${guardY - 12} Q 36 ${guardY - 1} 52 ${guardY - 3} L 60 ${guardY - 11} L 68 ${guardY - 3} Q 84 ${guardY - 1} 94 ${guardY - 12} L 76 ${guardY - 6} Q 91 ${guardY - 10} 103 ${guardY - 22} Q 95 ${guardY - 2} 75 ${guardY + 4} Z"
              fill="url(#${id}gold)" stroke="${ink}" stroke-width="${strokeW}" stroke-linejoin="round"/>
        <path d="M 24 ${guardY - 13} Q 36 ${guardY - 3} 50 ${guardY - 1} L 46 ${guardY + 3} Q 30 ${guardY - 1} 24 ${guardY - 13} Z" fill="#fff3dd" opacity="0.82"/>
        <path d="M 96 ${guardY - 13} Q 84 ${guardY - 3} 70 ${guardY - 1} L 74 ${guardY + 3} Q 90 ${guardY - 1} 96 ${guardY - 13} Z" fill="#fff3dd" opacity="0.82"/>
        <polygon points="60,${guardY - 9} 67,${guardY + 1} 60,${guardY + 11} 53,${guardY + 1}" fill="url(#${id}gem)" stroke="${ink}" stroke-width="1.5"/>
        <polygon points="60,${guardY - 5} 63,${guardY} 60,${guardY + 4} 57,${guardY}" fill="#c8fff8" opacity="0.75"/>
      </g>
    `;
  } else if (g === 3) {
    // Ornate split double-wing golden guard rising high along blade + glowing teal central rhombus
    guardEl = `
      <g ${tilt}>
        <path d="M 60 ${guardY + 12} L 45 ${guardY + 6} Q 31 ${guardY + 14} 28 ${guardY + 4} Q 18 ${guardY - 10} 23 ${guardY - 28} Q 29 ${guardY - 12} 39 ${guardY - 6} L 34 ${guardY - 36} Q 42 ${guardY - 18} 51 ${guardY - 6} L 60 ${guardY - 15} L 69 ${guardY - 6} Q 78 ${guardY - 18} 86 ${guardY - 36} L 81 ${guardY - 6} Q 91 ${guardY - 12} 97 ${guardY - 28} Q 102 ${guardY - 10} 92 ${guardY + 4} Q 89 ${guardY + 14} 75 ${guardY + 6} Z"
              fill="url(#${id}gold)" stroke="${ink}" stroke-width="${strokeW}" stroke-linejoin="round"/>
        <path d="M 27 ${guardY - 19} Q 34 ${guardY - 3} 49 ${guardY + 1} L 43 ${guardY + 5} Q 27 ${guardY - 1} 27 ${guardY - 19} Z" fill="#fff4e0" opacity="0.85"/>
        <path d="M 93 ${guardY - 19} Q 86 ${guardY - 3} 71 ${guardY + 1} L 77 ${guardY + 5} Q 93 ${guardY - 1} 93 ${guardY - 19} Z" fill="#fff4e0" opacity="0.85"/>
        <polygon points="60,${guardY - 11} 69,${guardY + 1} 60,${guardY + 13} 51,${guardY + 1}" fill="url(#${id}gem)" stroke="${ink}" stroke-width="1.6"/>
        <polygon points="60,${guardY - 6} 64,${guardY} 60,${guardY + 5} 56,${guardY}" fill="#d8fffb" opacity="0.85"/>
      </g>
    `;
  } else {
    // Grade 4 Legendary: Sculpted layered golden falcon wings + sunstone over teal lozenge
    guardEl = `
      <g ${tilt}>
        <path d="M 60 ${guardY + 15} L 44 ${guardY + 8} Q 32 ${guardY + 18} 27 ${guardY + 6} Q 11 ${guardY - 4} 10 ${guardY - 22} Q 22 ${guardY - 12} 31 ${guardY - 9} L 20 ${guardY - 34} Q 33 ${guardY - 20} 44 ${guardY - 10} L 49 ${guardY - 26} Q 54 ${guardY - 16} 60 ${guardY - 22} Q 66 ${guardY - 16} 71 ${guardY - 26} L 76 ${guardY - 10} Q 87 ${guardY - 20} 100 ${guardY - 34} L 89 ${guardY - 9} Q 98 ${guardY - 12} 110 ${guardY - 22} Q 109 ${guardY - 4} 93 ${guardY + 6} Q 88 ${guardY + 18} 76 ${guardY + 8} Z"
              fill="url(#${id}gold)" stroke="${ink}" stroke-width="${strokeW}" stroke-linejoin="round"/>
        <path d="M 16 ${guardY - 16} Q 32 ${guardY - 3} 48 ${guardY + 1} L 41 ${guardY + 5} Q 22 ${guardY - 1} 16 ${guardY - 16} Z" fill="#fff6e2" opacity="0.9"/>
        <path d="M 104 ${guardY - 16} Q 88 ${guardY - 3} 72 ${guardY + 1} L 79 ${guardY + 5} Q 98 ${guardY - 1} 104 ${guardY - 16} Z" fill="#fff6e2" opacity="0.9"/>
        <polygon points="60,${guardY + 2} 67,${guardY + 11} 60,${guardY + 19} 53,${guardY + 11}" fill="url(#${id}gem)" stroke="${ink}" stroke-width="1.3"/>
        <polygon points="60,${guardY - 14} 69,${guardY - 3} 60,${guardY + 7} 51,${guardY - 3}" fill="url(#${id}sun)" stroke="${ink}" stroke-width="1.5"/>
        <polygon points="60,${guardY - 9} 64,${guardY - 4} 60,${guardY + 1} 56,${guardY - 4}" fill="#fff7c4" opacity="0.85"/>
      </g>
    `;
  }

  // 3) Grip (clearly distinguishes wood vs leather wrap + braided for grade 3+)
  const gripX = 53.5;
  const gripW = 13;
  const gripTop = guardY + (g >= 4 ? 14 : g >= 2 ? 10 : 5);
  const gripH = hiltBot - gripTop;
  let wrapLines = '';
  if (isLeather) {
    // Diagonal leather wrapping or braided chevrons
    for (let y = gripTop + 6; y < hiltBot - 4; y += 7) {
      wrapLines += g >= 3
        ? `<path d="M ${gripX} ${y} L 60 ${y + 4} L ${gripX + gripW} ${y}" fill="none" stroke="${gripShade}" stroke-width="1.6"/><path d="M ${gripX + 2} ${y - 2} L 60 ${y + 1.5}" fill="none" stroke="${gripHi}" stroke-width="1" opacity="0.75"/>`
        : `<line x1="${gripX}" y1="${y + 2}" x2="${gripX + gripW}" y2="${y - 3}" stroke="${gripShade}" stroke-width="1.8"/><line x1="${gripX + 1}" y1="${y}" x2="${gripX + gripW - 2}" y2="${y - 4}" stroke="${gripHi}" stroke-width="0.9" opacity="0.65"/>`;
    }
  } else {
    // Wood grain / simple linen bands
    for (let y = gripTop + 8; y < hiltBot - 4; y += 10) {
      wrapLines += `<line x1="${gripX}" y1="${y}" x2="${gripX + gripW}" y2="${y}" stroke="${gripShade}" stroke-width="1.2" opacity="0.75"/>`;
    }
    wrapLines += `<line x1="${gripX + 4}" y1="${gripTop + 2}" x2="${gripX + 4}" y2="${hiltBot - 2}" stroke="${gripHi}" stroke-width="1.1" opacity="0.55"/>`;
  }

  // 4) Pommel & Red Tassel (distinct per grade)
  let pommelEl = '';
  if (g === 0) {
    pommelEl = `<circle cx="60" cy="${hiltBot + 7}" r="8.5" fill="#6b6763" stroke="${ink}" stroke-width="${strokeW}"/><circle cx="57.5" cy="${hiltBot + 4.5}" r="2.5" fill="#a8a198"/>`;
  } else if (g === 1) {
    pommelEl = `
      <ellipse cx="60" cy="${hiltBot + 6}" rx="8.5" ry="6.5" fill="url(#${id}gold)" stroke="${ink}" stroke-width="${strokeW}"/>
      <path d="M 60 ${hiltBot + 12} L 57 ${hiltBot + 24} M 60 ${hiltBot + 12} L 63 ${hiltBot + 23}" stroke="#c73928" stroke-width="2.4" stroke-linecap="round"/>
    `;
  } else {
    const tasselLen = g === 4 ? 30 : g === 3 ? 26 : 22;
    pommelEl = `
      <polygon points="60,${hiltBot - 2} 68,${hiltBot + 7} 60,${hiltBot + 16} 52,${hiltBot + 7}" fill="url(#${id}gold)" stroke="${ink}" stroke-width="${strokeW}"/>
      <circle cx="60" cy="${hiltBot + 18}" r="3.2" fill="url(#${id}gold)" stroke="${ink}" stroke-width="1.2"/>
      <path d="M 58 ${hiltBot + 20} Q 54 ${hiltBot + 20 + tasselLen * 0.6} 53 ${hiltBot + 20 + tasselLen} L 60 ${hiltBot + 18 + tasselLen} L 67 ${hiltBot + 20 + tasselLen} Q 66 ${hiltBot + 20 + tasselLen * 0.6} 62 ${hiltBot + 20} Z"
            fill="#cc3726" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round"/>
      <line x1="60" y1="${hiltBot + 21}" x2="60" y2="${hiltBot + 17 + tasselLen}" stroke="#f27a57" stroke-width="1.1"/>
    `;
  }

  // Optional subtle ember motes for grade 4 only when glow is on
  const sparksEl = glow && g === 4
    ? `<g fill="#ffd86e" opacity="0.88">
         <circle cx="31" cy="108" r="1.8"/><circle cx="89" cy="104" r="1.6"/>
         <circle cx="38" cy="70" r="1.3"/><circle cx="83" cy="64" r="1.5"/>
       </g>`
    : '';

  const inner = `
    <g ${glowFilter}>
      <path d="${bladeOutline}" fill="url(#${id}blL)" stroke="${ink}" stroke-width="${strokeW}" stroke-linejoin="round"/>
      <path d="${bladeRightShade}" fill="rgba(26,34,46,0.16)"/>
      ${bladeDetails}
      ${stampEl}
      <rect x="${gripX}" y="${gripTop}" width="${gripW}" height="${gripH}" rx="3" fill="${gripFill}" stroke="${ink}" stroke-width="${strokeW}"/>
      ${wrapLines}
      ${pommelEl}
      ${guardEl}
      ${sparksEl}
    </g>
  `;

  if (orientation === 'horizontal') {
    // Rotate sword horizontally (tip pointing right, hilt left) for counter close-up
    return `<svg viewBox="0 0 264 116" role="img" aria-label="羽锋单手剑·${SWORD_GRADES[g].tier}${SWORD_GRADES[g].name}">
      ${defs}
      <g transform="translate(262 0) rotate(90)">
        ${inner}
      </g>
    </svg>`;
  }

  return `<svg viewBox="0 0 120 260" role="img" aria-label="羽锋单手剑·${SWORD_GRADES[g].tier}${SWORD_GRADES[g].name}">
    ${defs}
    ${inner}
  </svg>`;
}

/**
 * Renders the steel helmet (wrongKind case in feather.json) as clean cel-shaded SVG.
 */
export function renderHelmetSVG(orientation = 'vertical') {
  const id = `hl${++uidSeq}`;
  const vb = orientation === 'horizontal' ? '0 0 220 116' : '0 0 120 120';
  const tr = orientation === 'horizontal' ? 'translate(50 -2)' : '';
  return `<svg viewBox="${vb}" role="img" aria-label="钢制头盔">
    <defs>
      <linearGradient id="${id}st" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#e5edf5"/>
        <stop offset="55%" stop-color="#96a4b4"/>
        <stop offset="100%" stop-color="#4e5866"/>
      </linearGradient>
    </defs>
    <g transform="${tr}">
      <path d="M 24 68 C 24 30 40 16 60 16 C 80 16 96 30 96 68 L 102 88 L 78 96 L 74 72 L 46 72 L 42 96 L 18 88 Z"
            fill="url(#${id}st)" stroke="#2b1b14" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M 55 14 L 65 14 L 63 68 L 57 68 Z" fill="#e5ad48" stroke="#2b1b14" stroke-width="1.8"/>
      <rect x="34" y="54" width="52" height="10" rx="3" fill="#231c21" stroke="#e5ad48" stroke-width="1.6"/>
      <path d="M 38 34 Q 50 24 62 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0.7"/>
      <circle cx="30" cy="78" r="2.6" fill="#e5ad48"/><circle cx="90" cy="78" r="2.6" fill="#e5ad48"/>
    </g>
  </svg>`;
}

/**
 * Renders Lea's expressive cel-shaded bust for the grip close-up reaction.
 */
export function renderLeaBustSVG(mood = 'happy') {
  const id = `lb${++uidSeq}`;
  const mouth = mood === 'delight'
    ? 'M 44 63 Q 50 70 56 63 Z'
    : mood === 'ok'
      ? 'M 45 64 Q 50 68 55 64'
      : 'M 45 66 Q 50 62 55 66';
  const brow = mood === 'bad'
    ? '<path d="M 35 45 L 44 48 M 65 45 L 56 48" stroke="#472816" stroke-width="2.2" stroke-linecap="round"/>'
    : '<path d="M 35 46 Q 40 43 44 45 M 56 45 Q 60 43 65 46" fill="none" stroke="#5b3419" stroke-width="2" stroke-linecap="round"/>';
  return `<svg viewBox="0 0 100 96" role="img" aria-label="白羽游侠莉雅">
    <defs>
      <linearGradient id="${id}cape" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#1b746b"/>
        <stop offset="100%" stop-color="#0f413f"/>
      </linearGradient>
    </defs>
    <!-- Cloak shoulders -->
    <path d="M 16 94 Q 24 72 50 71 Q 76 72 84 94 Z" fill="url(#${id}cape)" stroke="#291913" stroke-width="2.2"/>
    <path d="M 36 74 L 50 86 L 64 74" fill="none" stroke="#e5b04a" stroke-width="2"/>
    <!-- Honey-blonde braid -->
    <path d="M 66 56 Q 78 68 74 86 Q 68 92 64 84 Q 67 74 61 64 Z" fill="#f0bd55" stroke="#291913" stroke-width="2"/>
    <path d="M 65 66 L 73 70 M 65 74 L 72 78" stroke="#b67622" stroke-width="1.6"/>
    <!-- Head & Hair -->
    <ellipse cx="50" cy="52" rx="19" ry="20" fill="#ffdbb5" stroke="#291913" stroke-width="2.2"/>
    <path d="M 30 46 Q 32 28 50 28 Q 68 28 70 46 Q 63 39 55 43 Q 48 36 41 44 Q 35 40 30 46 Z" fill="#f3c159" stroke="#291913" stroke-width="2"/>
    <!-- Green ranger cap & WHITE FEATHER -->
    <path d="M 24 38 Q 34 15 62 18 Q 76 22 76 36 Q 55 30 24 38 Z" fill="#2c6f42" stroke="#291913" stroke-width="2.2"/>
    <path d="M 22 39 Q 48 30 78 37" fill="none" stroke="#e5b04a" stroke-width="2.2"/>
    <path d="M 60 22 Q 74 4 88 8 Q 79 18 74 22 Q 80 18 85 16 Q 74 26 61 25 Z" fill="#fffdf6" stroke="#291913" stroke-width="1.8"/>
    <!-- Eyes & expression -->
    ${brow}
    <circle cx="41" cy="53" r="3" fill="#2f2321"/><circle cx="40" cy="52" r="1.1" fill="#fff"/>
    <circle cx="59" cy="53" r="3" fill="#2f2321"/><circle cx="58" cy="52" r="1.1" fill="#fff"/>
    <ellipse cx="35" cy="59" rx="3.2" ry="1.8" fill="#ef8b75" opacity="0.55"/>
    <ellipse cx="65" cy="59" rx="3.2" ry="1.8" fill="#ef8b75" opacity="0.55"/>
    <path d="${mouth}" fill="${mood === 'delight' ? '#d45a4a' : 'none'}" stroke="#442318" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}
