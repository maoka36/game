// The 143 frame offsets and expression patches come from Claude's 3d7b762 trial.
// Cache only the affected sprite, including its real blink or walking frame.
// An empty patch means the source already has the requested expression.
import atlas from './art/faces.json';
import url from './art/faces.png?inline';
import {createMoods} from './moods.js';

export const moods = createMoods();
let patch;
export async function facesReady() {
  patch = new Image();
  patch.src = url;
  await patch.decode();
}
const index = new Map();
for (const {faces,at} of Object.values(atlas)) {
  for (const [key,offset] of Object.entries(at)) {
    const id=key.split('_')[0];
    index.set(key,{faces,offset,who:id==='ella'||id==='ryan'?'smith':id});
  }
}
const cache = new WeakMap();
export function expressionFrame(sheet,meta,key) {
  const entry=index.get(key);
  if (!entry) return;
  const face=moods.get(entry.who);
  const region=entry.faces[face]?.[key.endsWith('_blink')?'blink':'all'];
  if (!region) return;
  let frames=cache.get(meta);
  if (!frames) cache.set(meta,frames=new Map());
  const token=key+':'+face;
  if (frames.has(token)) return frames.get(token);
  const frame=meta[key];
  const canvas=document.createElement('canvas');
  canvas.width=frame.w;
  canvas.height=frame.h;
  const g=canvas.getContext('2d');
  g.drawImage(sheet,frame.x,frame.y,frame.w,frame.h,0,0,frame.w,frame.h);
  const [x,y,w,h,dx,dy]=region;
  g.drawImage(patch,x,y,w,h,entry.offset[0]+dx,entry.offset[1]+dy,w,h);
  frames.set(token,canvas);
  return canvas;
}
