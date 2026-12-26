// 原型美术：内联 SVG（Q 版粗描边）。以后换成正式素材时，只要保持 key 不变即可。
const K = '#2a1a3e';
const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 100 100"><g stroke="${K}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
const eyes = (x1: number, x2: number, y: number, r = 4.5) =>
  `<g stroke="none"><circle cx="${x1}" cy="${y}" r="${r}" fill="${K}"/><circle cx="${x2}" cy="${y}" r="${r}" fill="${K}"/><circle cx="${x1 + 1.5}" cy="${y - 1.7}" r="${r * 0.35}" fill="#fff"/><circle cx="${x2 + 1.5}" cy="${y - 1.7}" r="${r * 0.35}" fill="#fff"/></g>`;
const blush = (x1: number, x2: number, y: number) =>
  `<g stroke="none" fill="#ff7d8a" opacity=".55"><ellipse cx="${x1}" cy="${y}" rx="5" ry="3"/><ellipse cx="${x2}" cy="${y}" rx="5" ry="3"/></g>`;
const smile = (x: number, y: number, w = 5) => `<path d="M${x - w} ${y}q${w} ${w} ${w * 2} 0" fill="none" stroke-width="3"/>`;
const stall = (roof: string, stripe: string, goods: string) => svg(`
  <rect x="16" y="54" width="68" height="36" rx="5" fill="#a8623a"/>
  <path d="M16 68h68" stroke-width="3"/>
  <path d="M22 30v26M78 30v26" stroke-width="5"/>
  ${goods}
  <path d="M10 32L20 10h60l10 22z" fill="${roof}"/>
  <path d="M36 10l-6 22h14l2-22zM64 10l6 22H56l-2-22z" fill="${stripe}" stroke="none"/>
  <path d="M10 32q8 10 16 0q8 10 16 0q8 10 16 0q8 10 16 0q8 10 16 0L80 10H20z" fill="none"/>`);

export const ART: Record<string, string> = {
  // ---- 摊位 ----
  'stall-grill': stall('#e8622c', '#ffd9a0', `<path d="M34 60L44 38M50 62V38M66 60L58 38" stroke="#e9c48f" stroke-width="3"/><g fill="#9a4a22" stroke-width="3"><rect x="37" y="42" width="9" height="9" rx="3"/><rect x="46" y="44" width="9" height="9" rx="3"/><rect x="56" y="42" width="9" height="9" rx="3"/></g>`),
  'stall-ice': stall('#3aa6d8', '#e6faff', `<path d="M36 46h28l-5 14H41z" fill="#fff"/><path d="M36 46q4-10 14-9q12-1 14 9z" fill="#bff0ff"/><circle cx="50" cy="42" r="3" fill="#e8455a" stroke="none"/>`),
  'stall-hotpot': stall('#c9252d', '#ffc94d', `<path d="M30 46h40q-1 15-13 15H43Q31 61 30 46z" fill="#4d4458"/><ellipse cx="50" cy="46" rx="20" ry="5" fill="#f0412e"/><path d="M44 40q-3-3 0-6M56 40q3-3 0-6" stroke="#ffb38a" stroke-width="2.5" fill="none"/>`),
  'stall-tofu': stall('#6f9638', '#e9f0b8', `<g fill="#5b5148"><rect x="33" y="48" width="12" height="11" rx="2"/><rect x="55" y="48" width="12" height="11" rx="2"/><rect x="44" y="41" width="12" height="11" rx="2"/></g>`),
  'stall-tea': stall('#ee7fa8', '#fff', `<path d="M41 42h18l-3 19H44z" fill="#d9a06a"/><path d="M39 42h22" stroke-width="5"/><path d="M52 40l5-7" stroke="#6fd3c0" stroke-width="3"/><g fill="${K}" stroke="none"><circle cx="47" cy="57" r="2"/><circle cx="52" cy="58" r="2"/><circle cx="50" cy="54" r="2"/></g>`),
  // ---- 飞出去的食物 ----
  'food-grill': svg(`<path d="M12 88L86 14" stroke="#e9c48f" stroke-width="7"/><g fill="#a34f22"><circle cx="38" cy="62" r="15"/><circle cx="60" cy="40" r="15"/></g>`),
  'food-ice': svg(`<path d="M14 48h72l-14 36H28z" fill="#fff"/><path d="M14 48q8-32 36-32t36 32z" fill="#9fe6ff"/>`),
  'food-hotpot': svg(`<circle cx="50" cy="50" r="34" fill="#f0412e"/><circle cx="40" cy="42" r="8" fill="#ffc94d"/><circle cx="62" cy="58" r="8" fill="#8bc34a"/>`),
  'food-tofu': svg(`<rect x="20" y="20" width="60" height="60" rx="12" fill="#5b5148"/><path d="M34 40h32M34 58h22" stroke="#a8c65c"/>`),
  'food-tea': svg(`<path d="M24 26h52l-9 62H33z" fill="#d9a06a"/><path d="M18 26h64" stroke-width="9"/>`),
  // ---- 妖怪 ----
  lantern: svg(`<path d="M50 6v12" /><path d="M40 90v7M50 90v8M60 90v7" stroke="#ffb52e"/><ellipse cx="50" cy="54" rx="36" ry="34" fill="#f2503b"/><path d="M34 26q-12 28 0 56M66 26q12 28 0 56" fill="none" stroke="#c22f28" stroke-width="3"/><path d="M34 20h32v8H34zM34 82h32v8H34z" fill="#ffb52e"/><circle cx="50" cy="50" r="13" fill="#fff"/><circle cx="51" cy="51" r="6" fill="${K}" stroke="none"/><path d="M36 68q14 12 28 0z" fill="#7a1420"/><path d="M50 72v9q5 3 8-1v-10" fill="#ff8a9a" stroke-width="3"/>`),
  umbrella: svg(`<path d="M50 60v28q0 7-8 7" fill="none" stroke="#d8a35c" stroke-width="7"/><path d="M50 8Q88 22 92 62Q78 54 64 64Q50 54 36 64Q22 54 8 62Q12 22 50 8z" fill="#8f6be0"/><path d="M50 8Q34 30 36 64M50 8Q66 30 64 64" fill="none" stroke-width="3"/><circle cx="50" cy="40" r="11" fill="#fff"/><circle cx="51" cy="41" r="5" fill="${K}" stroke="none"/>${blush(27, 73, 48)}`),
  frog: svg(`<ellipse cx="24" cy="84" rx="14" ry="7" fill="#3f9b52"/><ellipse cx="76" cy="84" rx="14" ry="7" fill="#3f9b52"/><ellipse cx="50" cy="62" rx="36" ry="27" fill="#5cc46b"/><circle cx="30" cy="32" r="14" fill="#5cc46b"/><circle cx="70" cy="32" r="14" fill="#5cc46b"/><ellipse cx="50" cy="72" rx="20" ry="13" fill="#e3f7c4" stroke="none"/>${eyes(30, 70, 32, 6.5)}<path d="M30 56q20 14 40 0" fill="none"/>${blush(22, 78, 58)}`),
  lion: svg(`<g fill="#7b8ba3"><circle cx="22" cy="36" r="13"/><circle cx="78" cy="36" r="13"/><circle cx="36" cy="18" r="13"/><circle cx="64" cy="18" r="13"/><circle cx="16" cy="58" r="12"/><circle cx="84" cy="58" r="12"/></g><rect x="18" y="66" width="64" height="26" rx="8" fill="#93a3ba"/><rect x="20" y="24" width="60" height="54" rx="20" fill="#b7c4d6"/>${eyes(37, 63, 46, 5.5)}<path d="M44 55h12l-6 7z" fill="${K}"/><path d="M32 68q18 7 36 0" fill="none"/><path d="M40 70l3 6 3-5M54 71l3 5 3-6" fill="#fff" stroke-width="3"/><path d="M29 36l12 3M71 36l-12 3" />`),
  fox: svg(`<path d="M74 82q26-6 18-38q-16 8-22 26z" fill="#ff9d3f"/><path d="M88 54q5-3 4-10q-6 2-9 6z" fill="#fff" stroke-width="3"/><path d="M16 12l26 18H20zM76 12L50 30h22z" fill="#ff9d3f"/><ellipse cx="46" cy="72" rx="24" ry="20" fill="#ff9d3f"/><path d="M12 42Q16 24 46 24T80 42Q74 68 46 70Q18 68 12 42z" fill="#ffb055"/><path d="M14 46q16 0 32 22Q20 66 14 46zM78 46q-16 0-32 22Q72 66 78 46z" fill="#fff" stroke="none"/><path d="M26 45q5-5 10 0M56 45q5-5 10 0" fill="none"/><circle cx="46" cy="64" r="3.5" fill="${K}" stroke="none"/><path d="M46 27l3 6-3 5-3-5z" fill="#e8455a" stroke="none"/>`),
  dumpling: svg(`<path d="M12 62Q12 22 50 16Q88 22 88 62Q88 90 50 90T12 62z" fill="#fff6e6"/><path d="M24 66h52v22q-26 6-52 0z" fill="#35523f"/>${eyes(37, 63, 48, 5)}${blush(25, 75, 56)}${smile(50, 55)}`),
  mini: svg(`<circle cx="50" cy="52" r="36" fill="#ffd0de"/>${eyes(38, 62, 48, 6)}${blush(26, 74, 59)}${smile(50, 58, 6)}`),
  boss: svg(`<path d="M22 30Q4 22 6 4Q24 6 34 20zM78 30Q96 22 94 4Q76 6 66 20z" fill="#ffd66b"/><path d="M8 58Q8 18 50 16T92 58Q92 94 50 94T8 58z" fill="#7c4bb8"/><path d="M50 16v14M38 18l4 11M62 18l-4 11" stroke="#ffd66b" stroke-width="3.5"/><path d="M22 36l18 7M78 36l-18 7"/><circle cx="32" cy="46" r="7" fill="#ffe14d"/><circle cx="68" cy="46" r="7" fill="#ffe14d"/><g fill="${K}" stroke="none"><circle cx="33" cy="47" r="3"/><circle cx="67" cy="47" r="3"/></g><path d="M18 60Q50 72 82 60Q80 88 50 88T18 60z" fill="#5a1030"/><path d="M24 62l6 9 6-6M64 65l6 6 6-9M44 67l6 7 6-7" fill="#fff" stroke-width="3"/><path d="M38 82q12-9 24 0q-12 6-24 0z" fill="#ff7d8a" stroke-width="3"/>`),
  // ---- 图标与场景 ----
  coin: svg(`<circle cx="50" cy="50" r="38" fill="#ffc93c"/><circle cx="50" cy="50" r="26" fill="none" stroke="#c98a12"/><rect x="41" y="41" width="18" height="18" fill="#c98a12" stroke="none"/>`),
  heart: svg(`<path d="M50 86Q8 58 12 34Q18 12 38 18Q48 22 50 32Q52 22 62 18Q82 12 88 34Q92 58 50 86z" fill="#ff5a6e"/>`),
  gate: svg(`<path d="M20 92V36M80 92V36" stroke="#c9252d" stroke-width="13"/><path d="M20 92V36M80 92V36" stroke="#e8453f" stroke-width="6"/><path d="M4 34Q50 18 96 34L90 18Q50 6 10 18z" fill="#e8453f"/><rect x="28" y="36" width="44" height="18" rx="3" fill="#ffc93c"/><circle cx="20" cy="60" r="8" fill="#ffb52e"/><circle cx="80" cy="60" r="8" fill="#ffb52e"/>`),
  horn: svg(`<path d="M18 40h18l38-22v64L36 60H18z" fill="#ffc93c"/><path d="M28 60l6 24h12l-6-24" fill="#e8622c"/><path d="M84 36q8 14 0 28" fill="none"/>`),
  pot: svg(`<path d="M12 46h76q-2 40-28 40H40Q14 86 12 46z" fill="#5a5070"/><ellipse cx="50" cy="46" rx="38" ry="10" fill="#ff9d3f"/><path d="M36 30q-6-7 0-14M50 28q-6-7 0-14M64 30q-6-7 0-14" fill="none" stroke="#fff" stroke-width="4"/>`),
};

export function loadArt(): Promise<Record<string, HTMLImageElement>> {
  return Promise.all(Object.entries(ART).map(([key, src]) => new Promise<[string, HTMLImageElement]>((ok, bad) => {
    const img = new Image();
    img.onload = () => ok([key, img]);
    img.onerror = () => bad(new Error(`素材加载失败：${key}`));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
  }))).then(Object.fromEntries);
}
