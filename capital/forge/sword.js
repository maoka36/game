// The finished sword, drawn from what the player actually did. Shapes, palettes and trims are the
// approved ones from the ore-to-sword sketch. Bran's broad sword gets a hilt long enough for two hands.
import { FORM, formOf, widthAt } from '../../docs/collab/gemini/world/src/craft-rules.js';
import { clamp, hash, INK } from './pixels.js';

export const SW = 80, SH = 284, GY = 190, NC = 32, WS = 0.74;
export const GL = { broad: 62, willow: 34 };
export const partMiddle = form => [GY + 2, GY + 7 + GL[form] / 2, GY + 13 + GL[form]];
// Light rolls across each bevel, then falls into the groove. Keep the shadow
// colours saturated: the same pixels have to survive shrinking into a hand.
const METAL = {
  iron: ['#fff9ed','#e4dfd5','#b4b1b1','#878795','#5d5b70','#363448'],
  steel: ['#ffffff','#e5f6ff','#b1d4e7','#789cbf','#4b6288','#283955'],
  copper: ['#fffcde','#ffdea5','#ec9a6d','#b55c49','#873944','#49283c'],
  redCopperSteel: ['#fffbea','#ffddbc','#e79b86','#aa5b5b','#66384b','#372436'],
  gold: ['#ffffec','#fff59f','#ffd055','#de8126','#9a4125','#532133'],
  goldGleamSteel: ['#ffffff','#fff4cd','#f2d184','#c99255','#805048','#472d44'],
  silver: ['#ffffff','#f5f7ff','#c6c9ef','#8c8ac7','#565188','#2b3159'],
  mithril: ['#ffffff','#e2fffc','#a6eced','#6db0c4','#485e9b','#272959'],
  featherSteel: ['#ffffff','#cbfff0','#7aded0','#3fa1a7','#2f5b84','#243454'],
  swallow: ['#ffffff','#c8ffff','#73f3ef','#25aec6','#195697','#172a5d'],
};
const BRASS = ['#fff8c3','#ffcf67','#c57b32','#79412d','#462233'];
const NICKEL = ['#faffff','#cdd8eb','#8597b5','#4d5571','#2b293a'];
const BRONZE = ['#ffe3ad','#e7a561','#b56438','#783338','#431e2c'];
const RUBY = ['#fff9bf','#ff9273','#e73740','#921536','#450f26'];
const JADE = ['#ffffff','#83fff1','#22c3ac','#146180','#153552'];
const LEATHER = ['#8ed9c9','#318d84','#206166','#123844'];
const WOOD = ['#ffe0a1','#d68d49','#8b4a32','#4e2930'];

export const MARK = ['1.....1', '11...11', '121.121', '.12321.', '..131..', '...1...'];
export const plainLook = form => ({ v: 1, form, w: [...FORM[form].T], L: FORM[form].L, spots: [], cracks: [], folds: 0, luck: null, hot: true, boil: false, th: Array(NC).fill(1), lim: 2.5, tier: 0, off: [0, 0, 0] });
export const halfWidth = (o, t) => widthAt(o.w, t, o.form) * WS;

// Keep metal and fittings out of the saved contour. Older stock has a profile
// but no look; never infer a two-hand grip from weight (a gold sword is heavy).
function metalOf(item, base) {
  const m = item.materialCounts || {};
  if (item.patternId === 'swallow_return' || item.swallow) return 'swallow';
  if (item.isPureGold || m.gold === 10) return 'gold';
  for (const id of ['goldGleamSteel','redCopperSteel','featherSteel','mithril','silver','copper']) if (m[id]) return id;
  if (m.gold) return 'goldGleamSteel';
  if (m.steel || item.steel) return 'steel';
  return m.iron || !base?.hot ? 'iron' : 'steel';
}
export function swordLook(item, base = item?.look) {
  item ||= {};
  const form = base?.form || (item.grip ? item.grip === 'two' ? 'broad' : 'willow' : formOf(item.profileId));
  const look = base || plainLook(form), metal = metalOf(item, base);
  const max = item.maxDurability || item.technique?.durability;
  const left = max && Number.isFinite(item.currentDurability) ? item.currentDurability / max : 1;
  return {
    ...look, metal, family:item.patternId, inlay:item.inlay, grade:item.grade ?? [0,1,3][look.tier] ?? 0,
    ridge:metal === 'swallow' || !!item.technique?.keepRidge,
    inward:metal === 'swallow' || item.technique?.guardFold === 'inward',
    damaged:!!item.damagedGuard, wear:left <= 0 ? 3 : left < .25 ? 2 : left < .55 ? 1 : 0,
  };
}
export const bendAt = (o,t) => o.metal === 'swallow' ? -Math.round(7 * t ** 3) : 0;

export function steelAt(o, t, d, h, y, raw = false) {
  const p = METAL[o.metal] || (o.hot ? METAL.steel : METAL.iron), a = Math.abs(d), th = o.th[clamp(Math.floor(t * NC), 0, NC - 1)], bevel = th < 0.25 ? 0 : 1.4 + Math.min(th, o.lim) * 1.15;
  if (o.metal === 'swallow' && t > .76 && t < .84 && d > 0) {
    const bevel = h - Math.max(0,3 - Math.abs(t-.8)*80);
    if (a > bevel) return null;
    if (a+1 > bevel) return p[0];
  }
  if (o.wear && a >= h-2 && t > .18 && t < .9) {
    const chip = (y + (d < 0 ? 24 : 0)) % (o.wear === 3 ? 21 : 53);
    if (chip < 2*o.wear) return a >= h-o.wear+1 ? null : p[5];
  }
  for (const c of o.cracks) if (Math.abs(y - c.t * o.L - Math.sin(d * 1.3) * 2) < 1 && Math.abs(d - c.u * 5) < 5) return '#1a0f14';
  if (o.boil && Math.abs(y - o.L * 0.6 - Math.sin(d * 0.9) * 3) < 1 && d > 0) return '#1a0f14';
  if (th > o.lim && a >= h - 1) return y % 4 < 2 ? null : '#c98a5c';
  if (o.inlay==='silver' && t>.08 && t<.87 && h>3 && a>=h-2) return a===h ? '#f9ffff' : a===h-1 ? '#c8dfff' : '#767eae';
  if (bevel && a > h - bevel) {
    if (a >= h-.5) return p[d < 0 ? 0 : 1];
    return p[d < 0 ? 1 : h-a > 1 ? 4 : 2];
  }
  if (raw) return hash(d + 40, y >> 1) > 0.8 ? '#5d5862' : hash(d, y) > 0.5 ? '#4b4751' : '#443f49';
  for (const s of o.spots) if (Math.hypot(d - s.u * h * 0.8, (y - s.t * o.L) * 0.8) < 1.9) return p[5];
  if (o.luck) { const dx = d - o.luck.u * 5, dy = (y - o.luck.t * o.L) * 0.5, q = Math.hypot(dx * 1.3, dy) + Math.sin(Math.atan2(dy, dx) * 3 + o.luck.seed) * 2 + Math.sin(y * 0.13 + o.luck.seed) * 1.4; if (q < 30 && ((q / 2.9) % 2 + 2) % 2 < 0.95) return p[d < 0 ? 0 : 2]; }
  const broad = o.form === 'broad', stop = broad ? .73 : .61;
  let c = d < 0 ? 2 : 3;
  if (o.ridge) {
    if (a < 3 && t < .93) c = d === 0 ? 0 : d < 0 ? 1 : 5;
  } else if (a < 3 && t < stop - a * .023) {
    c = d === -2 ? 5 : d === 2 ? 1 : d === 1 ? 3 : 4;
  }
  if (o.folds && Math.sin(y * .15 * o.folds + Math.sin(d * .6) * 1.7) > .84) c = Math.min(5,c + 1);
  // Narrow inlay in the ricasso, a line of cut lozenges or a flight of chevrons.
  if (y > 20 && t < stop && h > 4) {
    if (o.family==='red_weir' && a<5 && (y+2*a)%19<4) return a<2 ? RUBY[3] : BRASS[1];
    if (o.family==='reed_glow' && Math.abs(d-(y%32<16?1:-1))+Math.abs(y%16-8)<3) return a===1 ? '#ffffb3' : JADE[3];
    if (o.family==='watch_light' && a<=3 && Math.abs(a+Math.abs(y%22-11)-3)<1) return RUBY[3];
    if (o.metal === 'swallow' && a < 5 && y < 70 && (y + a * 2) % 14 < 3) return a < 2 ? BRASS[1] : p[0];
    if (o.metal === 'gold' && a < 4 && a + Math.abs(y % 18 - 9) <= 3) return a + Math.abs(y % 18 - 9) === 3 ? BRASS[0] : RUBY[a ? 3 : 1];
    if (o.grade >= 3 && !o.ridge && a + Math.abs(y % 13 - 6) < 2) return o.grade > 3 ? BRASS[1] : p[0];
  }
  if (y < 9 && h > 4) {
    const step = y + (a >> 1);
    if (step === 5 || step === 9) return p[5];
    if (step < 9) return p[step < 5 ? 3 : 1];
  }
  const shine = (y + d * 2 + 99) % 57;
  if (shine < 8 || shine === 11) c = Math.max(0,c - 1);
  if (shine === 16 && a > 2 && o.hot) c = Math.min(5,c + 1);
  if (y < 7) c = Math.min(5,c + 1);
  return p[c];
}

export function swordCells(o, handle = 'leather', { only = null, mark = false } = {}) {
  const M = Array(SW * SH).fill(null), cx = SW / 2, on = k => !only || only === k;
  const off = only ? [0,0,0] : o.off || [0,0,0], broad = o.form === 'broad', gl = GL[o.form];
  const grade = o.grade ?? [0,1,3][o.tier] ?? 0, sun = o.metal === 'gold', bird = o.metal === 'swallow';
  const bank=o.family==='red_weir', glow=o.family==='reed_glow', lamp=o.family==='watch_light';
  const ornate = grade >= 3 || sun || bird || bank || glow || lamp;
  const trim = bank ? BRONZE : glow ? NICKEL : ornate || o.metal === 'goldGleamSteel' ? BRASS : grade === 1 || o.metal === 'redCopperSteel' ? BRONZE : NICKEL;
  const stone = lamp ? RUBY : glow ? BRASS : sun || (!bird && broad) ? RUBY : JADE;
  let dx = 0;
  function p(x,y,c) {
    x = Math.round(x + dx); y = Math.round(y);
    if (c && x >= 0 && x < SW && y >= 0 && y < SH) M[y*SW+x] = c;
  }
  if (on('blade')) {
    for (let y=0; y<o.L; y++) {
      const t = y / (o.L-1), h = Math.max(0,Math.round(halfWidth(o,t))), x = cx + bendAt(o,t);
      for (let d=-h; d<=h; d++) p(x + d, GY-1-y, steelAt(o,t,d,h || 1,y));
    }
    if (mark) MARK.forEach((r,i) => [...r].forEach((c,j) => {
      if (c !== '.') p(cx-3+j,GY-17+i,c === '3' ? '#ffe28a' : c === '2' ? '#f08a3c' : '#6b2420');
    }));
  }
  // Faceted ferrules cast a hard shadow. Keep all bright lines two pixels
  // across where possible, so they still read on the half-size sprite.
  function band(y,w) {
    for (let x=-w; x<=w; x++) {
      p(cx+x,y-1,trim[x < 0 ? 0 : 1]);
      p(cx+x,y,trim[x < -1 ? 1 : x > 2 ? 3 : 2]);
      p(cx+x,y+1,trim[4]);
    }
  }
  if (on('grip')) {
    dx = off[1];
    const wood = handle === 'wood', G = wood ? WOOD : LEATHER;
    for (let y=0; y<gl; y++) {
      const h = 4 + (broad && y > 6 && y < gl-6 ? 1 : 0);
      for (let x=-h; x<=h; x++) {
        const wrap = (y + 10 - Math.abs(x)) % 7;
        let k = x < -1 ? 1 : x > 1 ? 3 : 2;
        if (wood) {
          if (x === Math.round(2*Math.sin(y*.18)) || x === -h) k = Math.max(0,k-1);
        } else if (!wrap) k = 3;
        else if (wrap < 3) k = Math.max(0,k-1);
        p(cx+x,GY+7+y,G[k]);
      }
    }
    if (wood) for (const t of broad ? [.24,.76] : [.5]) {
      const y = GY+7+Math.round(gl*t);
      for (let j=-1;j<=2;j++) for (let i=-2;i<=1;i++) if (Math.abs(i+.5)+Math.abs(j-.5)<=2) p(cx+i,y+j,NICKEL[i+j < 0 ? 0 : i+j > 1 ? 4 : 2]);
    }
    band(GY+8,6); band(GY+5+gl,6);
    if (broad) band(GY+7+gl/2,6);
    // Two dark copper rings, patinated along the collar to stand out even on
    // a bronze guard. Both sit outside the hand, so the player can read them.
    if(o.inlay==='copper') for(const y of [GY+12,GY+gl+1]) {
      for(let i=-7;i<=7;i++) for(let j=-2;j<=2;j++) {
        const edge=Math.abs(j)===2;
        p(cx+i,y+j,edge?BRONZE[j<0?0:4]:JADE[i<-3?0:i<1?1:i<5?2:3]);
      }
    }
  }
  function setting(y,r,rad,round) {
    for (let j=-r;j<=r;j++) for (let i=-r;i<=r;i++) {
      const q = round ? Math.hypot(i,j) : Math.abs(i) + Math.abs(j)*.87;
      if (q > r) continue;
      const a = i+j;
      if (q <= rad) p(cx+i,y+j,stone[a < -rad*.6 ? 0 : a < 0 ? 1 : a < rad*.5 ? 2 : 3]);
      else if (q <= rad+1) p(cx+i,y+j,trim[4]);
      else p(cx+i,y+j,trim[a < -r*.55 ? 0 : a < -1 ? 1 : a < r*.45 ? 2 : a < r ? 3 : 4]);
    }
  }
  if (on('pommel')) {
    dx = off[2];
    const y = GY+13+gl;
    if (ornate) {
      // Knot and forked silk tassel. The two-hand pommel has limited room.
      for (let i=4;i<24;i++) {
        const x = cx+i, shift = Math.round(Math.sin(i*.29)*1.7);
        for (let j=-3;j<=3;j++) if (i < 17 + Math.abs(j)*2) p(x,y+j+shift,stone[i < 9 ? 3 : j === -3 ? 1 : j >= 1 ? 3 : 2]);
        if (i === 9 || i === 10) for (let j=-4;j<=4;j++) p(x,y+j+shift,trim[j<0 ? 1 : 3]);
      }
    }
    setting(y,broad ? 7 : 6,ornate ? 3 : grade === 2 ? 2 : -2,broad || sun);
    if(o.inlay==='silver') for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
      if(Math.abs(i)+Math.abs(j)<=4)p(cx+i,y+j,NICKEL[i+j<-1?0:i+j<1?1:3]);
    }
  }
  if (on('guard')) {
    dx = off[0];
    for (const side of [-1,1]) {
      const broken = o.damaged && side > 0;
      // A straight, collared crossguard for plain blades. Individual vanes
      // sweep toward the grip for an inward fold, toward the tip otherwise.
      const fins = bank ? 1 : glow ? 3 : lamp ? 2 : bird ? 3 : sun || grade === 4 ? 4 : grade >= 2 ? 2 : 1;
      const reach = Math.min(37 - Math.max(Math.abs(dx),Math.abs(dx-off[1])), bird || sun || bank || lamp ? 35 : (broad ? 26 : 22) + grade*2);
      for (let f=0;f<fins;f++) {
        const len = reach - f*5, sign = o.inward ? 1 : -1;
        const hue = glow && f===0 ? JADE : lamp && f===1 ? BRONZE : bird && f !== 1 ? JADE : f === 1 && !sun ? NICKEL : trim;
        for (let x=0;x<=len;x++) {
          const t = x/len, plain = fins === 1;
          const rise = glow ? 16 : lamp ? 17 : bird ? 20 : sun ? 14 : broad ? 5 : 10;
          const b = Math.round(t*t*(plain && !o.inward ? (grade ? 4 : 0) : rise) - f*t*(bird ? 13 : 9));
          const y = GY+2+sign*b;
          const w = bank ? (x >= len-6 ? 7 : 4) : plain ? (x >= len-5 ? 4 : 3) : Math.round((1 - t*t)*3.5);
          for (let j=-w;j<=w;j++) {
            if (broken && x > 10+(j & 3)) continue;
            let k = j < -w+2 ? 0 : j >= w-1 ? 3 : j <= 0 ? 1 : 2;
            if (f && j === -sign*w) k = 4;
            if ((plain && x === len-6) || (broken && x >= 10)) k = 4;
            p(cx+side*x,y+j,hue[k]);
          }
        }
      }
      if (!broken && ornate) settingStud(side,10);
      if (!broken && bank) settingStud(side,reach-3);
      if (!broken && lamp) {
        for(let i=0;i<30;i++){
          const a=2*Math.PI*i/30;
          for(let j=4;j<=6;j++) p(cx+side*(23+Math.cos(a)*j),GY-5+Math.sin(a)*j,BRASS[j===4?3:a<3?2:0]);
        }
      }
      if(o.inlay==='copper') {
        for(let i=5;i<11;i++)for(let j=-5;j<=5;j++) p(cx+side*i,GY+2+j,BRONZE[i===5||i===10?4:j<-2?0:j>2?3:1]);
      }
    }
    setting(GY+2,ornate ? 9 : 7,ornate ? 4 : grade === 2 ? 3 : -2,sun || (!grade && broad));
  }
  function settingStud(side,x) {
    for (let j=-2;j<=2;j++) for (let i=-2;i<=2;i++) if (Math.abs(j)+Math.abs(i)<=2) p(cx+side*x+i,GY+2+j,stone[j<0 ? 0 : j ? 3 : 2]);
  }
  const out = [];
  for (let i=0;i<M.length;i++) if (!M[i] && (M[i-SW] || M[i+SW] || i%SW && M[i-1] || i%SW!==SW-1 && M[i+1])) out.push(i);
  for (const k of out) M[k] = INK;
  return M;
}
const cache = new Map();
// Tip up, as a canvas. `half` halves it cleanly for a rack slot or a hand.
export function swordUp(look, handle, { mark = true, half = false } = {}) {
  const key = JSON.stringify([look, handle, mark, half]); let cv = cache.get(key); if (cv) return cv;
  const M = swordCells(look, handle, { mark }); cv = document.createElement('canvas');
  if (!half) { cv.width = SW; cv.height = SH; const g = cv.getContext('2d'); M.forEach((c, i) => { if (c) { g.fillStyle = c; g.fillRect(i % SW, (i / SW) | 0, 1, 1); } }); }
  else {
    cv.width = SW / 2; cv.height = SH / 2; const g = cv.getContext('2d');
    for (let y = 0; y < SH / 2; y++) for (let x = 0; x < SW / 2; x++) {
      const four = [M[2 * y * SW + 2 * x], M[2 * y * SW + 2 * x + 1], M[(2 * y + 1) * SW + 2 * x], M[(2 * y + 1) * SW + 2 * x + 1]].filter(Boolean); if (four.length < 2) continue;
      const body = four.filter(c => c !== INK), pick = body.length > 1 ? body[0] : body.length && four.length > 3 ? body[0] : INK; g.fillStyle = pick; g.fillRect(x, y, 1, 1);
    }
  }
  if (cache.size > 120) cache.clear(); cache.set(key, cv); return cv;
}
// Tip right. Used by racks, sheets and the counter.
export function swordFlat(look, handle, options) {
  const key = 'flat' + JSON.stringify([look, handle, options]); let cv = cache.get(key); if (cv) return cv;
  const up = swordUp(look, handle, options), s = up.width; cv = document.createElement('canvas'); cv.width = up.height; cv.height = s;
  const g = cv.getContext('2d'); g.translate(up.height, 0); g.rotate(Math.PI / 2); g.drawImage(up, 0, 0); cache.set(key, cv); return cv;
}
// Tip right with the middle of the grip at (24, 20), the size and anchor the walking figures expect.
export function swordHeld(look, handle) {
  const key = 'held' + JSON.stringify([look, handle]); let cv = cache.get(key); if (cv) return cv;
  const up = swordUp(look, handle, { half: true }); cv = document.createElement('canvas'); cv.width = 142; cv.height = 40;
  const g = cv.getContext('2d'); g.translate(24 + partMiddle(look.form)[1]/2, -Math.round((look.off?.[1] || 0)/2)); g.rotate(Math.PI / 2); g.drawImage(up, 0, 0); cache.set(key, cv); return cv;
}
