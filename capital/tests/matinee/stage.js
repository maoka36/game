import { playScene } from '../../next-blade/road/echo/play.js';
import { evidence, fragments, script } from '../../next-blade/road/echo/script.js';
import { imagesReady, take } from '../../next-blade/road/echo/scene.js';
import { peopleReady } from '../../forge/people.js';
import { setMuted, context } from '../../../docs/collab/gemini/audio/foley.js';

const el=q=>document.querySelector(q);
const home=el('main'), cover=el('#cover'), stage=el('canvas'), all=el('#all'), trailer=el('#trailer');
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const keys=Object.keys(fragments);
el('#scenes').classList.toggle('extended',keys.length>4);
const encore=keys.indexOf('lantern');
el('#lamp').hidden=encore<0;
all.querySelector('b').textContent=({4:'四',6:'六',7:'七',9:'九'}[keys.length]||keys.length)+'幕连放';
let gender=0, role='smith', lamp='make', muted=false;
let animation=0, playing=false, ready=false, shown=0, last=0, time=.25, data, preview;
function state(){
  const name=gender?'艾拉':'莱恩';
  return {smith:{gender,name},settings:{},lea:{deliveredItemId:'loan'},
    neighbors:{pitLamp:lamp,breadRun:'share',reins:{notebook:true}},
    westCart:{escortActual:role,escortWeaponId:role==='lea'?'loan':null},
    road:{prop:'hand',signature:name,bell:{joint:'分段连接'}}};
}
const buttons=keys.map((k,i)=>{
  const b=document.createElement('button');
  b.dataset.key=k;b.disabled=true;
  const {place,title}=fragments[k];
  b.innerHTML='<i></i><span></span><b></b><small></small>';
  b.querySelector('i').textContent=String(i+1).padStart(2,'0');
  b.querySelector('span').textContent=place;
  b.querySelector('b').textContent=title;
  b.onclick=()=>run([k]);el('#scenes').append(b);
  return b;
});
function reset(index=0){
  data=evidence(state());
  let total=0;
  preview=keys.map((k,i)=>{
    const lines=script(k,data), n=lines.reduce((sum,l)=>sum+l.seconds,0);
    total+=n;buttons[i].querySelector('small').textContent=Math.round(n)+'″';
    return lines[0];
  });
  all.querySelector('span').textContent='约 '+Math.round(total)+' 秒';
  selectPreview(Math.max(0,index));
}
function selectPreview(i){
  shown=i;time=.25;last=0;
  const {place,title}=fragments[keys[i]];
  trailer.setAttribute('aria-label','播放'+place+' · '+title);
  if(ready)cover.textContent=place+' · '+title;
  buttons.forEach((b,j)=>b.classList.toggle('lit',j===i));
}
function frame(now){
  if(playing)return;
  const delta=now-last;
  if(!document.hidden&&(!last||delta>=40)){
    if(last)time+=Math.min(110,delta)/1000;
    if(time>preview[shown].seconds+.5)selectPreview((shown+1)%keys.length);
    take(stage,preview[shown].shot,data,calm.matches?1.35:time);
    last=now;
  }
  if(!calm.matches)animation=requestAnimationFrame(frame);
}
function refresh(){
  cancelAnimationFrame(animation);
  last=0;
  if(ready&&!playing)frame(0);
}
calm.addEventListener?.('change',refresh);
function setUp(which,set){
  const group=[...document.querySelectorAll('[data-'+which+']')];
  group.forEach(b=>b.onclick=()=>{
    group.forEach(c=>c.setAttribute('aria-pressed',String(c===b)));
    set(b.dataset[which]);reset(which==='role'?keys.indexOf('axle'):which==='lamp'?encore:0);refresh();
  });
}
setUp('hero',v=>{gender=Number(v)});
setUp('role',v=>{role=v});
setUp('lamp',v=>{lamp=v});
el('#sound').onclick=e=>{
  muted=!muted;setMuted(muted);
  e.target.setAttribute('aria-pressed',String(!muted));
  e.target.textContent='音效 '+(muted?'关':'开');
};
trailer.onclick=()=>run([keys[shown]]);
all.onclick=()=>run(keys);

// Reuse the game's speaker, gesture, timing, focus trap and sound cues. Only
// change the two return labels, since the notebook doesn't exist in this page.
async function run(list){
  if(!ready||playing)return;
  const origin=document.activeElement;
  cancelAnimationFrame(animation);playing=true;home.inert=true;document.body.classList.add('watch');
  let closed=false;
  const exit=e=>{if(e.key==='Escape'||e.target.closest?.('[data-echo=skip]'))closed=true;};
  window.addEventListener('click',exit,true);
  window.addEventListener('keydown',exit,true);
  try{
    if(!muted)context();
    for(const [i,k] of list.entries()){
      selectPreview(keys.indexOf(k));
      const playingNow=playScene(k,state(),false,true);
      const panel=el('.echo-panel');
      if(!panel)break;
      const q=s=>panel.querySelector(s);
      const next=q('[data-echo=next]');
      q('[data-echo=skip]').textContent='退出';
      const tail=()=>{if(next.textContent==='回到手记')next.textContent=i<list.length-1?'下一幕':'返回';};
      const observer=new MutationObserver(tail);
      observer.observe(next,{childList:true});tail();
      await playingNow;observer.disconnect();
      if(closed)break;
    }
  }finally{
    window.removeEventListener('click',exit,true);
    window.removeEventListener('keydown',exit,true);
    document.body.classList.remove('watch');home.inert=false;playing=false;
    origin?.focus({preventScroll:true});refresh();
  }
}
Promise.all([peopleReady(),imagesReady()]).then(()=>{
  ready=true;reset();frame(0);
  for(const b of [all,trailer,...buttons])b.disabled=false;
}).catch(e=>{cover.textContent='画面未载入，请重新打开';console.error(e);});
