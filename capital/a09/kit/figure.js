// 绘制层：把「底图 + 眉眼嘴贴片 + 手臂小层 + 肩头位移」画到脚底坐标上。只读素材，不碰存档、订单和计时。
//   const fig = createFigures({ meta, sheets, packs, old })
//   fig.draw(g, 'ella_down', x, y, { flip, face:{eyes:'down',mouth:'press'}, arm:'look', chest:0, head:[0,1], t, seed, calm })
// face 也可以只写一个旧表情名：face:'smile'。arm 只在站着、正面时画。
import { drawSmithMouth, drawProfile, drawBranProfile, drawNoraProfile } from './profile.js';
const NEXT = { press: 'calm', breath: 'calm', part: 'calm', corner: 'smile', knit: 'frown', up: 'calm', soft: 'calm', flat: 'calm', hide: 'calm', down: 'calm', left: 'calm', right: 'calm', wide: 'calm', shut: 'calm' };
export function createFigures({ meta, sheets, packs = {}, old = null }) {
  // meta：帧名 → {x,y,w,h,ax,ay,waist,face}；sheets(帧名) → 图；packs：人 → {img,json}；old：{img,json} 第八轮后做的整脸贴片
  const view = new Map(), cache = new Map();
  for (const [who, p] of Object.entries(packs)) for (const [v, q] of Object.entries(p.json.views)) for (const [f, at] of Object.entries(q.at)) view.set(f, { who, v, q, at, img: p.img, pack: p });
  if (old) for (const [v, q] of Object.entries(old.json)) for (const [f, at] of Object.entries(q.at)) if (!view.has(f)) view.set(f, { who: v.split('_')[0], v, q, at, img: old.img, whole: q.faces });
  const slot = (table, name, dflt) => { let n = name; for (let i = 0; i < 3 && n != null; i++) { if (n in table) return table[n]; n = NEXT[n]; } return dflt in table ? table[dflt] : 0; };
  const faceKey = (f) => (!f ? '' : typeof f === 'string' ? f : `${f.brow || ''},${f.eyes || ''},${f.mouth || ''}`);
  // 拼好的一整格（含脸），按「帧|脸|去掉哪只手臂」缓存
  function cell(name, face, hide, cut) {
    const id = name + '|' + faceKey(face) + '|' + (hide || '') + '|' + (cut?.id || ''), hit = cache.get(id); if (hit) return hit;
    const f = meta[name]; if (!f) return null; const e = view.get(name), body = hide && e?.pack?.json.bodies[e.v + '-' + hide], b = body || f;
    const c = document.createElement('canvas'); c.width = b.w; c.height = b.h; const g = c.getContext('2d'); g.drawImage(body ? e.img : sheets(name), b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
    if (e) { const ox = e.at[0] + b.ax - f.ax, oy = e.at[1] + b.ay - f.ay, put = (r) => { if (r) g.drawImage(e.img, r.x, r.y, r.w, r.h, ox + r.dx, oy + r.dy, r.w, r.h); };
      if (e.whole) { const n = typeof face === 'string' ? face : face?.mouth === 'smile' || face?.mouth === 'corner' ? 'smile' : 'calm', r = (e.whole[n] || e.whole.calm)?.[name.endsWith('_blink') ? 'blink' : 'all']; if (r) g.drawImage(e.img, r[0], r[1], r[2], r[3], ox + r[4], oy + r[5], r[2], r[3]);
        // 莉雅的旧图集只有闭眼笑时的独立嘴型，其余表情为整脸贴片。
        const mouth = e.v === 'lea_side' && e.whole.joy?.blink;
        if (mouth) drawProfile(g, e.v, ox, oy, {dx:mouth[4],dy:mouth[5]}, face?.mouth || n);
      }
      else {
        const p = typeof face === 'string' ? { brow: face, eyes: face, mouth: face } : face || {};
        put(slot(e.q.brow, p.brow));
        if (!name.endsWith('_blink')) put(slot(e.q.eyes, p.eyes));
        if (e.v==='bran_side') drawBranProfile(g,ox,oy,e.q.mouth.grin,p.mouth);
        else {
          put(slot(e.q.mouth, p.mouth, 'calm'));
          drawProfile(g,e.v,ox,oy,e.q.mouth.talk,p.mouth);
          if (e.who==='smith') drawSmithMouth(g,e.v,ox,oy,e.q.mouth,p.mouth);
        }
      }
    } else if (name.startsWith('nora_side') || name.startsWith('nora_run')) {
      drawNoraProfile(g,name,b.ax,typeof face==='string'?face:face?.mouth);
    }
    cut?.run(g, b);          // 动作库伸手时，把垂着的那条胳膊让开
    const out = { c, w: b.w, h: b.h, ax: b.ax, ay: b.ay, neck: Math.round(f.h * 0.43) - f.ay, waist: (f.waist ?? Math.round(f.h * 0.58)) - f.ay }; if (cache.size > 600) cache.clear(); cache.set(id, out); return out;
  }
  const canShut = (name) => { const e = view.get(name); return !!(e && e.q.eyes && 'shut' in e.q.eyes); };
  function draw(g, name, x, y, { flip = false, face = null, arm = null, chest = 0, head = null, t = 0, seed = 0, calm = false, walking = false, cut = null } = {}) {
    if (!meta[name]) return false; const e = view.get(name), A = arm && !walking && e?.pack ? e.pack.json.arms[arm] || e.pack.json.mid[arm] : null, hide = A && e.pack.json.bodies[e.v + '-' + A.hide] ? A.hide : null;
    let fc = face, key = name; const blinking = !calm && !walking && (t + seed * 1.7) % 3.9 < 0.13, eyes = typeof face === 'object' && face ? face.eyes : null;
    if (blinking && !['shut', 'joy'].includes(eyes) && face !== 'joy') { if (canShut(name)) fc = typeof face === 'string' ? { brow: face, eyes: 'shut', mouth: face } : { ...(face || {}), eyes: 'shut' }; else if (meta[name + '_blink']) key = name + '_blink'; }
    const s = cell(key, fc, hide, cut); if (!s) return false; const br = (d) => (!calm && !walking && Math.sin((t - d) * 2.1 + seed) > 0.25 ? 1 : 0), dc = walking ? 0 : Math.round(chest + br(0)), dh = walking ? 0 : Math.round(chest + (head?.[1] || 0) + br(0.16)), hx = walking ? 0 : Math.round(head?.[0] || 0);
    g.save(); g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1);
    if (!dc && !dh && !hx) g.drawImage(s.c, -s.ax, -s.ay);
    else { const part = (a, b, dx, dy) => { const y0 = Math.max(0, a + s.ay), y1 = Math.min(s.h, b + s.ay); if (y1 > y0) g.drawImage(s.c, 0, y0, s.w, y1 - y0, -s.ax + dx, y0 - s.ay + dy, s.w, y1 - y0); };
      const low = () => part(s.waist, 99, 0, 0), mid = () => part(s.neck - 1, s.waist + (dc < 0 ? 1 : 0), 0, dc); if (dc > 0) { low(); mid(); } else { mid(); low(); } part(-300, s.neck + (dh < dc ? dc - dh : 0), hx, dh); }
    if (hide) g.drawImage(e.img, A.x, A.y, A.w, A.h, -A.ax, -A.ay + dc, A.w, A.h);
    g.restore(); return true;
  }
  return { draw, cell, has: (n) => !!meta[n], views: () => [...new Set([...view.values()].map((e) => e.v))], clear: () => cache.clear() };
}
// 给已经有自己画法的页面用：和正式版 expressionFrame(sheet, meta, key) 一样，换回一张同尺寸画布，只换脸
export const frameWith = (fig, faceOf) => (sheet, meta, key) => { const f = faceOf(key); return f ? fig.cell(key, f)?.c : undefined; };
