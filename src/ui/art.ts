// 占位美术：参数化 SVG。以后换正式素材只需要替换这个文件。
import { ADDITIVES, HANDLES, MAT, MATERIALS } from '../sim/data';
import type { Gear } from '../sim/craft';

const K = '#2b1a10';
const wrap = (vb: string, body: string, cls = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" class="${cls}"><g stroke="${K}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(Math.max(0, Math.min(255, k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join('')}`;
}

// ---------- 图标 ----------
export function matIcon(id: string, locked = false) {
  const m = MAT[id];
  const c = locked ? '#6b5a48' : m.color, d = shade(c, -0.3), l = shade(c, 0.45);
  if (m.route === 'metal') return wrap('0 0 64 64', `<path d="M10 44L18 26h28l8 18z" fill="${c}"/><path d="M18 26l6-8h28l-6 8z" fill="${l}"/><path d="M46 26l6-8 8 17-6 9z" fill="${d}"/><path d="M20 40l3-8" stroke="#fff" stroke-opacity=".7"/>`);
  if (m.route === 'gem') return wrap('0 0 64 64', `<path d="M32 5L50 22 44 56H20L14 22z" fill="${c}"/><path d="M32 5v51L20 56 14 22z" fill="${l}" stroke="none"/><path d="M32 5L50 22 44 56H20L14 22zM14 22l18 8 18-8M32 30v26" fill="none"/>`);
  if (m.route === 'beast') return id === 'bone'
    ? wrap('0 0 64 64', `<path d="M16 40L40 16q-3-9 5-10 6 0 6 6 7 0 7 6-1 8-10 6L24 48q2 9-6 10-6 0-6-6-7 0-7-6 1-8 11-6z" fill="${c}"/>`)
    : wrap('0 0 64 64', `<path d="M32 6q22 14 18 34-6 16-18 18-12-2-18-18Q10 20 32 6z" fill="${c}"/><path d="M32 14v36M22 26l10 6 10-6M20 38l12 6 12-6" fill="none"/>`);
  return wrap('0 0 64 64', `<path d="M14 40Q6 18 28 12q26-6 30 16 0 26-24 28-16-2-20-16z" fill="${c}"/><circle cx="27" cy="29" r="5" fill="${d}"/><circle cx="42" cy="38" r="6" fill="${d}"/><path d="M36 18l4 6" stroke="${l}"/>`);
}
export function addIcon(id: string) {
  const c = ADDITIVES.find(a => a.id === id)!.color;
  const body: Record<string, string> = {
    fang: `<path d="M18 12h28q-2 30-16 44-12-18-12-44z" fill="${c}"/><path d="M26 18q0 14 4 24" fill="none"/>`,
    slimegel: `<path d="M8 48q0-34 24-34t24 34q-4 8-24 8T8 48z" fill="${c}"/><circle cx="24" cy="30" r="4" fill="#fff" stroke="none"/>`,
    firefly: `<ellipse cx="32" cy="40" rx="11" ry="15" fill="${c}"/><circle cx="32" cy="20" r="8" fill="#4a3a2a"/><path d="M22 30Q4 22 10 40zM42 30q18-8 12 10z" fill="#fff" fill-opacity=".7"/>`,
    shell: `<path d="M8 44Q12 12 32 12t24 32l-10 8-8-6-8 8-8-8-6 4z" fill="${c}"/><path d="M32 12v28M20 18l4 22M44 18l-4 22" fill="none"/>`,
    chili: `<path d="M44 16q8 30-30 40 22-16 16-40z" fill="${c}"/><path d="M30 16q7-8 14 0M38 12q0-8 8-8" fill="none" stroke="#4c9a3a" stroke-width="5"/>`,
  };
  return wrap('0 0 64 64', body[id]);
}
export const inlayIcon = (id: string) => {
  const c = id === 'icegem' ? '#7fd8ff' : '#ff7a3c';
  return wrap('0 0 64 64', `<path d="M20 14h24l10 14-22 26L10 28z" fill="${c}"/><path d="M10 28h44M20 14l12 40 12-40" fill="none"/><path d="M22 19h8" stroke="#fff"/>`);
};
export const handleIcon = (id: string) => {
  const c = HANDLES.find(h => h.id === id)!.color;
  return wrap('0 0 64 64', `<rect x="25" y="8" width="14" height="38" rx="5" fill="${c}"/><circle cx="32" cy="51" r="8" fill="${id === 'copper' ? '#e2954e' : shade(c, -0.15)}"/>${id === 'leather' ? '<path d="M25 16l14 6M25 25l14 6M25 34l14 6"/>' : id === 'bone' ? '<path d="M25 8q-6-4 0-6 7-3 7 3 0-6 7-3 6 2 0 6"/>' : '<path d="M32 14v24" stroke-opacity=".4"/>'}`);
};
/** 装备图标：颜色取自主材料，元素和手柄都看得出来 */
export function gearIcon(g: Pick<Gear, 'kind' | 'main' | 'handle' | 'elem' | 'adds' | 'weight'>) {
  const c = MAT[g.main].color, l = shade(c, 0.5), d = shade(c, -0.3);
  const glow = g.adds.includes('firefly') ? '<circle cx="50" cy="46" r="42" fill="#e8ff7a" fill-opacity=".28" stroke="none"/>' : '';
  const stone = g.adds.includes('shell') ? `<path d="M46 26l6 7-5 7 6 8" fill="none" stroke="${d}"/>` : '';
  const gem = g.elem ? `<path d="M50 62l6 6-6 7-6-7z" fill="${g.elem === 'ice' ? '#7fd8ff' : '#ff7a3c'}"/>` : '';
  if (g.kind === 'chest') return wrap('0 0 100 100', `${glow}<path d="M22 18l16-6q12 12 24 0l16 6 8 20-10 8v34q-26 16-52 0V46l-10-8z" fill="${c}"/><path d="M50 22v64" stroke="${d}"/><path d="M26 26l10-6v52l-8-2z" fill="${l}" stroke="none"/><path d="M28 50q22 14 44 0" fill="none"/>${stone}`);
  if (g.kind === 'helmet') return wrap('0 0 100 100', `${glow}<path d="M16 78V52Q16 14 50 14t34 38v26l-18 8V56H34v30z" fill="${c}"/><path d="M24 70V52q0-24 16-30" fill="none" stroke="${l}" stroke-width="6"/><path d="M50 14v34" stroke="${d}"/><path d="M50 14q-4-12 12-10" fill="none" stroke="#c9382e" stroke-width="7"/>${stone}`);
  const w = 8 + Math.max(0, Math.min(14, g.weight - 6)) * 0.7; // 越重剑越宽
  const h = HANDLES.find(x => x.id === g.handle)!.color;
  return wrap('0 0 100 100', `${glow}<g transform="rotate(38 50 50)"><path d="M50 -8L${50 + w} 6V62H${50 - w}V6z" fill="${c}"/><path d="M50 -8V62H${50 - w}V6z" fill="${l}" stroke="none"/><path d="M50 -8L${50 + w} 6V62H${50 - w}V6zM50 0v58" fill="none"/>${stone}<rect x="${50 - w - 9}" y="62" width="${w * 2 + 18}" height="9" rx="4" fill="#d9a441"/><rect x="45" y="71" width="10" height="24" rx="4" fill="${h}"/><circle cx="50" cy="98" r="6" fill="#d9a441"/>${gem}</g>`);
}

// ---------- 人物 ----------
export type Burden = 0 | 1 | 2; // 轻松 / 吃力 / 拖地
export function heroSvg(id: string, gear: { weapon?: Gear | null; chest?: Gear | null; helmet?: Gear | null } = {}, burden: Burden = 0, cls = '') {
  const big = id === 'dashi', knight = id === 'ailin';
  const skin = '#f2c49a', hair = big ? '#6b3a1e' : knight ? '#e8c266' : '#2f4f7a', cloth = big ? '#a4452f' : knight ? '#3c629c' : '#3f7a5c';
  const arm = gear.chest ? MAT[gear.chest.main].color : null, hel = gear.helmet ? MAT[gear.helmet.main].color : null;
  const body = big
    ? `<path d="M44 126l-4 26h16l4-22M80 126l6 26H70l-6-22" fill="#5b4632"/>
       <path d="M30 74q30-14 64 0l6 44q-38 18-76 0z" fill="${cloth}"/>
       <path d="M28 76Q8 84 10 112l14 4q2-18 12-26z" fill="${skin}"/><path d="M34 116h56v9H34z" fill="#6b4226"/><rect x="56" y="114" width="13" height="13" rx="2" fill="#d9a441"/>
       ${arm ? `<path d="M32 74q30-13 60 0l3 30q-33 16-66 0z" fill="${arm}"/><path d="M62 70v42M36 78l4 24" fill="none" stroke="${shade(arm, 0.5)}"/>` : ''}`
    : `<path d="M54 122l-3 32h10l4-28M72 122l4 32H66l-4-28" fill="#4a3a52"/>
       <path d="M36 70q-16 40-10 66 14-6 22-18z" fill="#b8423a"/>
       <path d="M46 74q17-8 34 0l2 44q-19 10-38 0z" fill="${cloth}"/>
       <path d="M46 78q-12 10-10 30l8 2q0-16 8-22z" fill="${skin}"/><path d="M45 112h36v7H45z" fill="#6b4226"/>
       ${arm ? `<path d="M46 74q17-8 34 0l1 28q-18 10-36 0z" fill="${arm}"/><path d="M63 71v36" stroke="${shade(arm, 0.5)}"/>` : ''}`;
  const face = big
    ? `<path d="M40 50q0-28 22-28t22 28q0 24-22 24T40 50z" fill="${skin}"/><path d="M38 46Q34 14 62 14t26 32l-8-12-10 6-10-8-10 8-8-4z" fill="${hair}"/>
       <path d="M50 46l8 2M76 46l-8 2" /><circle cx="54" cy="52" r="3" fill="${K}" stroke="none"/><circle cx="71" cy="52" r="3" fill="${K}" stroke="none"/><path d="M52 62q10 8 20 0l-3 12H55z" fill="${hair}"/>`
    : `<path d="M44 48q0-24 19-24t19 24q0 24-19 24T44 48z" fill="${skin}"/><path d="M42 54Q34 14 64 14q26 2 22 40l-8-20q-14 6-28 0z" fill="${hair}"/><path d="M82 26q22 4 20 34-8-10-18-14z" fill="${hair}"/>
       <circle cx="55" cy="51" r="3.6" fill="${K}" stroke="none"/><circle cx="72" cy="51" r="3.6" fill="${K}" stroke="none"/><circle cx="56.5" cy="49.500" r="1.2" fill="#fff" stroke="none"/><circle cx="73.500" cy="49.500" r="1.2" fill="#fff" stroke="none"/><path d="M59 62q4 4 8 0" fill="none"/>`;
  const helm = hel ? `<path d="M38 50Q36 12 63 12t25 38l-7 2-2-14H47l-2 14z" fill="${hel}"/><path d="M63 12q0-9 11-7" fill="none" stroke="#c9382e" stroke-width="6"/>` : '';
  // 右手和武器：太重就双手举，再重就拖地
  const hx = big ? 100 : 86, hy = burden === 2 ? 122 : big ? 104 : 100;
  const rot = burden === 0 ? 22 : burden === 1 ? 52 : 118;
  const w = gear.weapon;
  const len = w ? (w.kind === 'sword' ? 58 + (w.weight - 10) * 2 : 58) : 0, wd = w ? 5 + Math.max(0, w.weight - 6) * 0.55 : 0;
  const c = w ? MAT[w.main].color : '#999';
  const sword = w ? `<g transform="translate(${hx} ${hy}) rotate(${rot})"><path d="M0 ${-len}l${wd} 11V-6h${-2 * wd}v${17 - len}z" fill="${c}"/><path d="M0 ${-len}V-6h${-wd}v${17 - len}z" fill="${shade(c, 0.5)}" stroke="none"/><path d="M${-wd - 6} -7h${2 * wd + 12}v6h${-2 * wd - 12}z" fill="#d9a441"/><path d="M-3-1h6v15h-6z" fill="${HANDLES.find(h => h.id === w.handle)!.color}"/></g>` : '';
  const rarm = big
    ? `<path d="M92 76q20 6 ${hx - 80} ${hy - 72}l-14 4q-4-18-14-20z" fill="${skin}"/><circle cx="${hx}" cy="${hy}" r="8" fill="${skin}"/>`
    : `<path d="M78 78q12 6 ${hx - 74} ${hy - 76}l-9 2q-2-12-9-14z" fill="${skin}"/><circle cx="${hx}" cy="${hy}" r="6" fill="${skin}"/>`;
  const sweat = burden ? `<path d="M34 34q-6 8 0 11 6-3 0-11z" fill="#8fd6ff"/>${burden === 2 ? '<path d="M28 52q-6 8 0 11 6-3 0-11zM94 22q-6 8 0 11 6-3 0-11z" fill="#8fd6ff"/>' : ''}` : '';
  return wrap('0 -14 150 172', `<ellipse cx="64" cy="154" rx="${big ? 40 : 30}" ry="5" fill="#000" fill-opacity=".22" stroke="none"/><g ${burden === 2 ? 'transform="rotate(5 64 154)"' : ''}>${body}${face}${helm}${sword}${rarm}</g>${sweat}`, cls);
}

// ---------- 怪物 ----------
const eye = (x: number, y: number, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${K}" stroke="none"/><circle cx="${x + r / 3}" cy="${y - r / 3}" r="${r / 3}" fill="#fff" stroke="none"/>`;
export const MONSTER_ART: Record<string, string> = {
  slime: `<path d="M8 82q-4-56 42-60 46 4 42 60-42 14-84 0z" fill="#6fd98a"/><path d="M22 50q4-14 16-18" fill="none" stroke="#fff" stroke-width="5"/>${eye(38, 58, 6)}${eye(64, 58, 6)}<path d="M44 70q7 6 14 0" fill="none"/>`,
  mushroom: `<path d="M34 56h32l5 32q-21 8-42 0z" fill="#f4e3c2"/><path d="M6 58Q8 12 50 12t44 46q-44 14-88 0z" fill="#c9453a"/><g fill="#fff3d6"><circle cx="30" cy="36" r="8"/><circle cx="62" cy="28" r="9"/><circle cx="76" cy="48" r="6"/></g>${eye(42, 70)}${eye(58, 70)}<path d="M44 80q6-5 12 0" fill="none"/>`,
  wolf: `<path d="M72 46q20-18 22-2-6 12-18 14z" fill="#6d7788"/><path d="M26 82l2-24h48l4 24H68l-4-12H42l-4 12z" fill="#6d7788"/><path d="M22 38q30-12 54 6v20H30z" fill="#7f8a9c"/><path d="M4 52l14-30 6 10 12-10 2 14q8 20-10 26z" fill="#8f9bae"/><path d="M4 52l12-6 6 12z" fill="#d8dee8"/>${eye(24, 42)}<path d="M8 58l3 7 4-6" fill="#fff"/>`,
  beetle: `<path d="M12 84l8-14M30 88l4-14M88 84l-8-14M70 88l-4-14"/><path d="M8 72Q8 20 52 20t42 52q-42 16-86 0z" fill="#8a7d6c"/><path d="M52 20v58M22 40l14 10-8 18M80 38L68 50l8 18" fill="none"/><path d="M4 74q2-20 18-18 8 14 2 24-14 4-20-6z" fill="#5d5348"/>${eye(12, 68)}<path d="M6 60L-2 46" fill="none"/>`,
  thrower: `<path d="M22 88V56l10-26h38l12 28v30H62V72H42v16z" fill="#7d8794"/><path d="M36 32L50 10l18 20z" fill="#99a4b3"/><path d="M22 56L6 34l12-8 14 22z" fill="#8b96a5"/><circle cx="8" cy="22" r="14" fill="#5f6874"/><path d="M40 44l9 4M64 44l-9 4"/><circle cx="46" cy="52" r="3.500" fill="#ffd34d"/><circle cx="60" cy="52" r="3.500" fill="#ffd34d"/>`,
  moth: `<path d="M48 46Q14 2 6 30q-2 26 38 30zM56 46Q90 2 96 30q2 26-38 30z" fill="#9ec95b"/><path d="M46 56Q16 66 24 84q12 6 24-18zM58 56q30 10 22 28-12 6-24-18z" fill="#c6e27a"/><ellipse cx="52" cy="58" rx="10" ry="24" fill="#f2ff9a"/>${eye(48, 46, 3.5)}${eye(57, 46, 3.5)}<path d="M46 34q-8-12-14-10M58 34q8-12 14-10" fill="none"/>`,
  lizard: `<path d="M70 66q28 8 26-24-10 12-26 4z" fill="#d8502a"/><path d="M28 84l4-18h40l6 18H66l-6-8H42l-4 8z" fill="#c1431f"/><path d="M20 44q30-14 56 8 2 18-12 20H28z" fill="#e8632f"/><path d="M2 54q4-24 28-22 14 8 10 26-18 14-38-4z" fill="#f27a3c"/><path d="M36 38l6-16 6 14 8-12 4 16 9-7 1 14" fill="#ffc13d"/>${eye(20, 44)}<path d="M4 56q14 6 28 0" fill="none"/>`,
  magma: `<path d="M12 90L8 54l16-28 24-14 28 10 16 30-4 38z" fill="#4a3438"/><path d="M24 26l14 22-12 18 14 24M76 22L62 44l14 20-10 26M38 48h24" fill="none" stroke="#ff8a2b" stroke-width="5"/><circle cx="38" cy="42" r="6" fill="#ffd34d"/><circle cx="62" cy="42" r="6" fill="#ffd34d"/><path d="M36 60q14 10 28 0" fill="none" stroke="#ff8a2b" stroke-width="4"/>`,
  colossus: `<path d="M26 98l4-26h40l6 26H58l-6-14-8 14z" fill="#33262b"/><path d="M4 74L0 44l14-20 18 4-4 26-10 22z" fill="#46343a"/><path d="M96 74l4-30-14-20-18 4 4 26 10 22z" fill="#46343a"/><path d="M20 72l-2-40 16-18h32l16 18-2 40-30 10z" fill="#54404a"/><path d="M34 14L50 0l16 14-4 20H38z" fill="#6a5058"/><path d="M50 40v34M30 34l12 12-8 20M70 34L58 46l8 20" fill="none" stroke="#ff7a22" stroke-width="4"/><circle cx="50" cy="50" r="9" fill="#ffd34d" stroke="#ff7a22"/><circle cx="44" cy="20" r="3.500" fill="#fff0a0"/><circle cx="57" cy="20" r="3.500" fill="#fff0a0"/>`,
};
export const monsterSvg = (id: string, cls = '') => wrap('-4 -4 108 104', MONSTER_ART[id], cls);

// ---------- 场景 ----------
export const townSvg = (lit: boolean) => {
  const win = (x: number, y: number) => `<rect x="${x}" y="${y}" width="7" height="10" rx="3" fill="#ffc861" stroke="none"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 250" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3d5c"/><stop offset=".55" stop-color="#8a6a7a"/><stop offset="1" stop-color="#f0a765"/></linearGradient><radialGradient id="fire"><stop offset="0" stop-color="#ffd07a" stop-opacity=".95"/><stop offset="1" stop-color="#ff7a22" stop-opacity="0"/></radialGradient></defs>
  <rect width="390" height="250" fill="url(#sky)"/>
  <g fill="#4d4a66"><path d="M148 150V74h10V60l12-22 12 22v14h22V48l14-26 14 26v26h20V62l11-20 11 20v88z"/><path d="M168 38V22l16 5-16 5M218 22V4l18 6-18 6" fill="#c9453a"/></g>${win(166, 84)}${win(214, 66)}${win(252, 84)}${win(190, 104)}${win(232, 104)}
  <g fill="#3c3850"><path d="M0 170v-58l28-24 28 24v-14l22-20 22 20v72zM290 170v-66l24-22 24 22v-18l26-22 26 24v82z"/></g>${win(24, 122)}${win(74, 118)}${win(310, 124)}${win(358, 108)}${win(376, 130)}
  <path d="M0 168h390v82H0z" fill="#6f665c"/><path d="M0 184h390M0 206h390M0 230h390M40 168v16M120 168v16M210 168v16M300 168v16M80 184v22M170 184v22M260 184v22M345 184v22M30 206v24M140 206v24M230 206v24M320 206v24" stroke="#554d45" stroke-width="2"/>
  <g stroke="#2b1a10" stroke-width="3" stroke-linejoin="round"><path d="M0 206V104h112v102z" fill="#7a5230"/><path d="M-8 108L4 78h104l18 30z" fill="#8f3f2d"/><path d="M12 206v-62q22-24 46 0v62z" fill="#3a2a26"/><path d="M78 206v-46h26v46z" fill="#5a3a22"/><path d="M84 122h24v18H84z" fill="#d9a441"/></g>
  <circle cx="35" cy="184" r="${lit ? 52 : 30}" fill="url(#fire)"/><path d="M20 204q2-24 14-36 2 14 10 16 6 8 4 20z" fill="#ff9a3c"/><path d="M28 204q0-12 8-20 6 8 6 20z" fill="#ffe08a"/>
  <path d="M89 131h14M92 127v8" stroke="#5a3a22" stroke-width="3"/></svg>`;
};

const cache = new Map<string, HTMLImageElement>();
/** 把 SVG 变成画布能画的图片 */
export function svgImage(svg: string): HTMLImageElement {
  let img = cache.get(svg);
  if (!img) {
    img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg ', '<svg width="300" height="300" '))}`;
    if (cache.size > 80) cache.clear();
    cache.set(svg, img);
  }
  return img;
}
export const OPEN_MATS = MATERIALS.filter(m => m.open);
