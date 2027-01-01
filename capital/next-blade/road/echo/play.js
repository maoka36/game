import { play } from '../../../../docs/collab/gemini/audio/foley.js';
import { snd } from '../../../forge/sound.js';
import { evidence, fragments, script } from './script.js';
import { imagesReady, take } from './scene.js';
import css from './play.css?inline';

function sound(key) {
  const samples={
    bell:['ring',.115,1.45,.42],cloth:['paper',.13,.79,.22],wood:['thud',.18,.88,.23],pluck:['latch',.13,1.24,.12],
    pipe:['rivet2',.22,.76,.34],stop:['thick',.21,.79,.36],bowl:['ring',.25,1.19,.85],
    page:['book',.22,1,.32],pencil:['set',.15,1.2,.22],scratch:['rasp',.067,1.2,.18],
    soft:['plate',.14,.86,.32],clink:['coin',.16,.95,.3],slide:['book',.23,.65,.4],
    toll:['ring',.33,.57,1.28],crack:['crack',.15,.78,.29],
    step:['knock1',.12,.67,.17,0,'steps'],
  };
  if(key==='wheel')snd.wagon(104,78);
  else if(samples[key])play(...samples[key]);
}

// A short, self-contained scene. Time stops when the page is hidden.
// The caller alone owns progression. Replay has no write, spend or reward.
export function playScene(key,state,calm=false,replay=false) {
  const data=evidence(state), lines=script(key,data);
  if(!lines.length || (!replay&&state.settings.skipAnim))return Promise.resolve();
  const still=calm||state.settings.reduceFlash||matchMedia('(prefers-reduced-motion:reduce)').matches;
  const {place,title}=fragments[key];
  return new Promise(resolve=>{
    const root=document.createElement('section');
    root.className='echo-panel';
    root.dataset.echo=key;
    root.role='dialog';root.ariaModal='true';root.setAttribute('aria-label',title);
    root.innerHTML='<style></style><article><header><span></span><button data-echo="auto"></button><button data-echo="skip">跳过</button></header>'+
      '<div class="echo-stage"><canvas width="240" height="146" aria-hidden="true"></canvas></div>'+
      '<footer><div class="echo-words" aria-live="polite"><strong></strong><p></p></div>'+
      '<nav><button data-echo="back" aria-label="上一镜">回看</button><span aria-hidden="true"></span><button data-echo="next"></button></nav></footer></article>';
    const el=q=>root.querySelector(q);
    const controls=Array.from(root.querySelectorAll('button'));
    const [auto,skip,back,next]=controls;
    const canvas=el('canvas');
    const previous=document.activeElement;
    const dots=el('nav span');
    for(const l of lines)dots.append(document.createElement('i'));
    el('style').textContent=css;
    el('header span').textContent=place+' · '+title;
    if(replay)skip.textContent='合上';
    const app=document.getElementById('world-app');
    let index=0,time=0,id,last=0,drawn=-1,playing=!still,done=false,loaded=false;
    function end(){
      if(done)return;
      done=true;
      cancelAnimationFrame(id);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('keydown',keyDown,true);
      root.remove();
      if(previous?.isConnected)previous.focus({preventScroll:true});
      resolve();
    }
    function paint(){
      // Decode/paint failures must not strand a signed order or lock the map.
      try{take(canvas,lines[index].shot,data,still?lines[index].seconds-.05:time);}
      catch(e){console.warn('演出插画暂时不可用',e);end();}
    }
    function titleBar(){
      auto.textContent=playing?'自动 ✓':'手动';
      auto.setAttribute('aria-pressed',String(playing));
      auto.setAttribute('aria-label',playing?'切到手动翻页':'自动播放');
    }
    function page(i){
      if(i>=lines.length)return end();
      index=Math.max(0,i);time=0;last=0;drawn=-1;
      root.dataset.shot=lines[index].shot;
      el('strong').textContent=lines[index].who;
      el('p').textContent=lines[index].text;
      for(const [k,dot] of Array.from(dots.children).entries())dot.classList.toggle('lit',k<=index);
      back.disabled=index===0;
      next.textContent=index===lines.length-1?(replay?'回到手记':'继续'):'下一镜';
      if(loaded)paint();
    }
    function tick(now){
      if(done)return;
      if(!root.isConnected)return end();
      const duration=lines[index].seconds;
      const from=time;
      if(!document.hidden)time=Math.min(duration,time+(last?Math.min(100,now-last):0)*.001);
      last=now;
      if(!document.hidden&&time>from){
        if(!still)for(const [at,fx] of lines[index].sounds)if(from<at&&time>=at)sound(fx);
        if(!still&&time-drawn>=1/30){paint();drawn=time;}
      }
      if(time>=duration){
        if(!playing)return;
        page(index+1);
      }
      if(!done)id=requestAnimationFrame(tick);
    }
    function start(){cancelAnimationFrame(id);last=0;if(loaded&&!done&&!document.hidden)id=requestAnimationFrame(tick);}
    function visibility(){start();}
    function move(delta){
      if(delta<0){playing=false;titleBar();}
      page(index+delta);start();
    }
    function keyDown(e){
      if(!['ArrowLeft','ArrowRight','Enter',' ','Escape','Tab','e','E','ArrowUp','ArrowDown'].includes(e.key))return;
      e.stopImmediatePropagation();e.preventDefault();
      if(e.repeat)return;
      if(e.key==='Tab'){
        const enabled=controls.filter(b=>!b.disabled);
        const k=enabled.indexOf(document.activeElement);
        return enabled[(k+(e.shiftKey?-1:1)+enabled.length)%enabled.length].focus();
      }
      if(e.key==='Escape')end();
      else if(e.key==='ArrowLeft')move(-1);
      else if(e.key==='ArrowRight')move(1);
      else if(['Enter',' ','e','E'].includes(e.key))(controls.includes(document.activeElement)?document.activeElement:next).click();
    }
    auto.onclick=()=>{playing=!playing;titleBar();start();};
    back.onclick=()=>move(-1);
    next.onclick=()=>move(1);
    skip.onclick=end;
    for(const kind of ['click','pointerdown','pointerup'])root.addEventListener(kind,e=>e.stopPropagation());
    app.append(root);
    titleBar();page(0);
    window.addEventListener('keydown',keyDown,true);
    document.addEventListener('visibilitychange',visibility);
    next.focus({preventScroll:true});
    imagesReady().then(()=>{
      if(done)return;
      loaded=true;paint();start();
    }).catch(end);
  });
}
