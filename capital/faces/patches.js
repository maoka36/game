import atlas from './art/faces.json';
import url from './art/faces.png?inline';
import smith from '../a09/cast/smith/art.json';
import smithUrl from '../a09/cast/smith/art.png?inline';
import bran from '../a09/cast/bran/art.json';
import branUrl from '../a09/cast/bran/art.png?inline';
import finn from '../a09/cast/finn/art.json';
import finnUrl from '../a09/cast/finn/art.png?inline';
import {createFigures} from '../a09/kit/figure.js';
import {createMoods} from './moods.js';

export const moods = createMoods();
const cache = new WeakMap();
let art;

async function load(src,json) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return {img,json};
}
export async function facesReady() {
  const [old,smithPack,branPack,finnPack] = await Promise.all([load(url,atlas),load(smithUrl,smith),load(branUrl,bran),load(finnUrl,finn)]);
  art = {old,packs:{smith:smithPack,bran:branPack,finn:finnPack}};
}
function figures(sheet,meta) {
  if (!art || !sheet || (sheet.complete === false)) return;
  if (!cache.has(sheet)) cache.set(sheet,createFigures({meta,sheets:()=>sheet,...art}));
  return cache.get(sheet);
}
function actor(name) {
  const id = name.split('_')[0];
  return id==='ella' || id==='ryan' ? 'smith' : id;
}
export function expressionFrame(sheet,meta,name) {
  const face = moods.stage.pose(actor(name),{walking:true}).face;
  return figures(sheet,meta)?.cell(name,face)?.c;
}
export function drawStanding(g,sheet,meta,name,x,y,flip,t,seed) {
  const pose = moods.stage.pose(actor(name));
  const front = name.split('_')[0]+'_down';
  if (pose.act && pose.use && meta[pose.use]) name=pose.use;
  if (pose.front && meta[front]) { name=front; flip=false; }
  return figures(sheet,meta)?.draw(g,name,x,y,{...pose,flip,t,seed,calm:moods.calm});
}
