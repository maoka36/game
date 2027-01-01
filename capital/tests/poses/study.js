import { peopleReady, figure, P } from '../../forge/people.js';
import { createFigures } from '../../a09/kit/figure.js';
import { createEileen } from '../../a09/kit/eileen.js';
import eMeta from '../../a09/cast/eileen/art.json';
import eUrl from '../../a09/cast/eileen/art.png?inline';
import cast from '../../next-blade/art/cast.json';
import url from '../../next-blade/art/cast.png?inline';
import { paintSmith } from '../../next-blade/field-motion-art.js';
import { fieldMotion } from '../../next-blade/field-motion.js';
import { swordRig } from '../../pixel/pixel-sword.js';

const $=s=>document.querySelector(s), canvas=$('canvas'), g=canvas.getContext('2d');
const people={ryan:'莱恩',ella:'艾拉',finn:'芬恩',lea:'莉雅',bran:'布兰',eileen:'艾琳',nora:'诺拉'};
const image=src=>Object.assign(new Image(),{src}), guard=image(eUrl), clerk=image(url);
const eileen=createEileen(guard,eMeta), nora=createFigures({meta:cast,sheets:()=>clerk});
const weapons=['one','two'].map((grip,i)=>({grip,grade:i+2,handle:i?'wood':'leather',weight:i?16:11}));
const swords=weapons.map(w=>swordRig(w));
const toggle=(button,value)=>button.setAttribute('aria-pressed',String(value));
const preview=()=>mode==='转身'||mode==='挥剑'||mode==='拔剑';
let who='ryan',mode='走路',zoom=true,armor=false,grip=1,slow=false,frame=0,loaded=false;
let flipped=false;
let playing=!matchMedia('(prefers-reduced-motion:reduce)').matches;
const bar=$('input'), max=120;
const frames=new Map();
// Feed identical 60 Hz inputs into the live motion solver once per sequence.
// Scrubbing draws an exact pose without replaying a hit or changing inventory.
function sequence(){
  const key=mode+grip;
  if(frames.has(key))return frames.get(key);
  const tick=fieldMotion(), leader={hp:50,interval:.9};
  const engine={sim:{leader},area:'overworld',smithDrawn:true};
  const seq=Array.from({length:max},(_,i)=>{
    const pivot=mode==='转身', left=pivot&&i>=26&&i<87;
    const via=pivot&&[26,87].some(f=>i>=f&&i<f+5)?'down':null;
    const sign=left?-1:1;
    engine.smithDrawn=mode!=='拔剑'||(i>=10 && i<68);
    leader.swingT=mode==='挥剑'&&(i===12||i===68) ? .25 : 0;
    leader.strikePoint={x:65,y:0};
    return tick.read(engine,{settings:{}},{x:0,y:0,t:4.5+i/60,facing:sign,weapon:weapons[grip]},
      {dir:'side',phase:(i%40)/40,face:sign,via,walking:pivot});
  });
  frames.set(key,seq);
  return seq;
}
function portrait(t,i){
  const walk=mode==='走路', face={eyes:i>=96&&i<102?'shut':'calm',mouth:'calm'};
  const phase=walk?(i%40)/40:null;
  if(mode==='说话')face.mouth=['part','talk','oh','part','calm','talk','part','calm','corner','calm'][Math.floor(i/12)];
  if(who==='eileen'){
    eileen.draw(g,0,0,{gait:{view:'side',phase},pose:{face},calm:true,t});
  }else{
    const rig=who==='nora'?nora:figure, base=who+'_side';
    const name=walk?base+Math.floor(phase*12):base;
    rig.draw(g,name,0,0,{face,calm:true,t,walking:walk});
  }
}
function paint(){
  if(!loaded)return;
  const i=Math.floor(frame);
  bar.value=i;
  $('#counter').value=String(i+1).padStart(3,'0')+' / 120';
  g.fillStyle='#e6d1ac';g.fillRect(0,0,264,172);
  g.fillStyle='#dbbe97';g.fillRect(0,132,264,40);
  g.fillStyle='#b89471';g.fillRect(0,133,264,1);
  for(let k=0;k<264;k+=12)g.fillRect(k,134,1,k%60?2:5);
  g.save();g.imageSmoothingEnabled=false;
  if(!zoom){
    g.translate(132,134);g.fillStyle='#865f515c';g.beginPath();g.ellipse(0,1,24,5,0,0,7);g.fill();
  }else{
    const tall=who==='eileen'?114:(who==='nora'?cast:P)[who+'_side'].ay;
    g.translate(132,86);g.scale(3,3);g.translate(0,tall-27);
  }
  if(flipped)g.scale(-1,1);
  if(preview())paintSmith(g,who,sequence()[i],swords[grip],.75,armor?15:0);
  else portrait(i/60+1,i);
  g.restore();
}
function buttons(where,labels,select,active){
  const parent=$(where);
  for(const [key,name] of Object.entries(labels)){
    const b=document.createElement('button');
    b.textContent=name;b.onclick=()=>{select(key);update();};parent.append(b);
    b.sync=()=>toggle(b,active()===key);
  }
}
function update(){
  const hero=who==='ryan'||who==='ella';
  const disabled=!hero||!preview();
  for(const b of document.querySelectorAll('[data-lock]'))b.disabled=!hero;
  toggle(mirror,flipped);
  for(const b of document.querySelectorAll('button'))b.sync?.();
  $('#name').textContent=people[who];
  $('#armor').disabled=$('#grip').disabled=disabled;
  $('#grip').textContent=grip?'双手剑':'单手剑';
  toggle($('#armor'),!disabled&&armor);toggle($('#grip'),!disabled&&!!grip);
  toggle($('#crop'),zoom);toggle($('#slow'),slow);
  $('#play').textContent=playing?'暂停':'播放';
  paint();
}
buttons('.people',people,k=>{who=k;if(preview()&&!['ryan','ella'].includes(k)){mode='走路';zoom=true;}},()=>who);
const mirror=document.createElement('button');
mirror.textContent='镜像';
mirror.onclick=()=>{flipped=!flipped;update();};
$('.people').append(mirror);
buttons('#mode',{'走路':'走路','说话':'说话','转身':'转身','挥剑':'挥剑','拔剑':'拔剑'},k=>{mode=k;zoom=!preview();frame=mode==='拔剑'?20:preview()?26:0;},()=>mode);
for(const b of [...$('#mode').children].slice(2))b.dataset.lock='';
function seek(n){playing=false;frame=(n+max)%max;update();resume();}
bar.oninput=()=>seek(Number(bar.value));
$('#play').onclick=()=>{playing=!playing;update();resume();};
$('#next').onclick=()=>seek(Math.floor(frame)+1);
$('#prev').onclick=()=>seek(Math.floor(frame)-1);
$('#slow').onclick=()=>{slow=!slow;update();};
$('#armor').onclick=()=>{armor=!armor;update();};
$('#grip').onclick=()=>{grip=1-grip;update();};
$('#crop').onclick=()=>{zoom=!zoom;update();};
document.addEventListener('keydown',e=>{
  if(e.target===bar||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();seek(Math.floor(frame)+(e.key==='ArrowLeft'?-1:1));
});
let last=0,request;
function resume(){
  cancelAnimationFrame(request);
  last=0;
  if(playing&&loaded&&!document.hidden)request=requestAnimationFrame(tick);
}
function tick(now){
  const dt=last?Math.min(80,now-last):0;last=now;
  const previous=Math.floor(frame);
  frame=(frame+dt*.06*(slow ? .25 : 1))%max;
  if(Math.floor(frame)!==previous)paint();
  request=requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange',resume);
Promise.all([peopleReady(),guard.decode(),clerk.decode()]).then(()=>{
  loaded=true;update();resume();
}).catch(()=>{$('#stamp').textContent='人物图集载入失败，请重新打开。';});
