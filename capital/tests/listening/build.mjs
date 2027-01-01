// Offline audition built from the same private cast and clips as build-voice.
// Only display names, audible text, the chosen poses and actual clips are exported.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LINES } from '../../next-blade/second-scenes/lines.js';
const dir = process.argv[2];
if (!dir) throw Error('Provide a private cast.json and mix/ directory');
const root = fileURLToPath(new URL('../../', import.meta.url));
const read = file => readFile(join(root,file),'utf8');
const data = async (path,type) => 'data:'+type+';base64,'+(await readFile(path)).toString('base64');
const cast = JSON.parse(await readFile(join(dir,'cast.json'),'utf8'));
// The previous private bank ends at bran8. A newer one adds the trial
// in full, including four takes where the second cut and grip share a line.
const trial = cast.bran?.lines.length > 8;
const variants = trial ? {
  edge: ['第一剑', {bran12:'锋利',bran13:'卷刃',bran14:'钝刃'}],
  grip: ['第二剑与握柄', {bran16:'木柄·稳',bran15:'皮缠·稳',bran18:'木柄·震手',bran17:'皮缠·震手'}],
  detail: ['看剑身', {bran20:'折纹',bran19:'过烧',bran21:'裂口',bran22:'柄歪',bran23:'干净',bran24:'黑点'}],
} : {};
const parts = [
  ['首位客人','shop','bran4 bran bran2 bran5 finn'],
  ...(trial ? [['布兰试剑','shop','bran9 bran10 edge bran11 grip detail']] : []),
  ['下一把剑','street','finn2 bran3 bran6 bran7 bran8 finn3'],
  ['金狮大厅','hall','hero greven hero2 greven2 greven3'],
  ['喷泉边','street','nora8 nora5 hero3 nora3 nora6 nora7'],
  ['街灯后屋','lamp','nora maeve nora2 maeve2 hero4 maeve3 r2 r3 r4 r5'],
  ['举盾示范','shop','f1 f2 f3 f4 f5 f6 f_weight f7'],
  ['哈克验剑','shop','g1 g2 g3 g6 g7 g8 g9 g10'],
  ['艾琳试剑','street','h1 h_mid h2 h3 h4 h5 h6 h7'],
];
const art = {}, sprites = {}, clips = {}, refs = new Set();
for (const [id,path] of Object.entries({shop:'pixel/art/shop',hall:'halls/play/art/royal-hall',
  lamp:'halls/play/art/lamp-backroom',street:'market/play/art/street',bust:'next-blade/second-scenes/art/bust',
  people:'pixel/art/people',nora:'next-blade/art/cast',greven:'halls/play/art/people'})) {
  art[id]=await data(join(root,path+'.png'),'image/png');
  if(['bust','people','nora','greven'].includes(id))sprites[id]=JSON.parse(await read(path+'.json'));
}
for(const [id,{name,lines}] of Object.entries(cast)){
  if(!/^[a-z]+$/.test(id))throw Error('Invalid role');
  for(const [i,line] of lines.entries()){
    const file=id+(i?i+1:'');
    const key=Object.keys(LINES).find(k=>LINES[k].text===(line.scriptText||line.text) &&
      (LINES[k].who===id || LINES[k].who==='hero' && ['ryan','ella'].includes(id)));
    const tag=key ? LINES[key].who==='hero' ? id+'_'+key : key : file;
    if (clips[tag]) throw Error('Two takes for '+tag);
    const pose=line.pose;
    const sheet=sprites.bust['head_'+pose]?'bust':sprites.nora[pose]?'nora':sprites.greven[pose]?'greven':'people';
    const rect=sheet==='bust'?sprites.bust['head_'+pose]:sprites[sheet][pose] ||
      sprites[sheet][id+'_down'];
    const off=id==='nora' && line.text==='七号铺！';
    clips[tag]={name:off?'有人喊':name,text:line.text,sheet:off?'nora':sheet,
      rect:off?sprites.nora.nora_call:rect,url:await data(join(dir,'mix',file+'.mp3'),'audio/mpeg')};
  }
}
for (const [, , sequence] of parts)for(const cue of sequence.split(' ')){
  const keys=variants[cue] ? Object.keys(variants[cue][1]) : cue.startsWith('hero') ? ['ryan','ella'].map(id=>cue.replace('hero',id)) :
    LINES[cue]?.who==='hero' ? ['ryan_'+cue,'ella_'+cue] : [cue];
  for(const k of keys){
    if(!clips[k]?.rect)throw Error('Missing take or portrait for '+k);
    refs.add(k);
  }
}
if(!clips.h_low?.rect)throw Error('Missing lighter sword reaction');
refs.add('h_low');
for(const k of Object.keys(clips))if(!refs.has(k))throw Error('Unscheduled take '+k);
const font=await data(join(root,'pixel/art/px-extra.woff2'),'font/woff2');
const page=(await read('tests/listening/index.html'))
  .replace('/*font*/',()=>font)
  .replace('/*payload*/',()=>JSON.stringify({parts,clips,art,variants}).replaceAll('<','\\u003c'))
  +'\n<!-- '+(await read('pixel/art/FusionPixel-OFL.txt')).replaceAll('-->','-- >')+' -->';
const out=join(root,'../dist/listening');
await mkdir(out,{recursive:true});
await writeFile(join(out,'index.html'),page);
console.log('private listening page',refs.size,'takes',Buffer.byteLength(page),'bytes');
