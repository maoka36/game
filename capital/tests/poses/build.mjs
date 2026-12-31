// Independent art review page. No world engine, account, audio or game save.
import { build } from 'vite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root=fileURLToPath(new URL('../../',import.meta.url));
const read=path=>readFile(join(root,path),'utf8');
const out=join(root,'../dist/poses');
const {output}=await build({root,configFile:false,publicDir:false,logLevel:'warn',
  build:{write:false,target:'es2020',assetsInlineLimit:10e6,
    rollupOptions:{input:join(root,'tests/poses/study.js'),output:{codeSplitting:false}}}});
if(output.length!==1)throw Error('unexpected chunk count');
const fonts=await Promise.all(['px-extra','px-latin'].map(async (face,i)=>{
  const font=await readFile(join(root,'pixel/art/'+face+'.woff2'));
  const subset=i?'unicode-range:U+20-2AF,U+2013-2026;':'';
  return '@font-face{font-family:PX;src:url(data:font/woff2;base64,'+font.toString('base64')+');'+subset+'}';
}));
const license=await read('pixel/art/FusionPixel-OFL.txt');
const html=(await read('tests/poses/index.html'))
  .replace('/*fonts*/',()=>fonts.join(''))
  .replace('<!-- study -->',()=>'<script type="module">'+output[0].code.replace(/<\/script/gi,'<\\/script')+'</script>')
  +'\n<!-- '+license.replaceAll('-->','-- >')+' -->';
await mkdir(out,{recursive:true});
await writeFile(join(out,'index.html'),html);
console.log('poses',Buffer.byteLength(html),'bytes');
