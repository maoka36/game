// Field repairs. Only the caller can spend material or award a receipt.
import { snd } from '../../forge/sound.js';
import { sfx } from '../../../docs/collab/gemini/audio/sfx.js';
import { advance, sector, ropes, wedge, counterweight, matched, distance, rescueState } from './rescue.js';
import { paintRepair } from './repair-art.js';
import css from './repair.css?inline';

const labels = { axle:'西桥 · 稳住后轮', mill:'风车溪 · 换轴套', brace:'艾琳 · 护臂试穿', repair:'莉雅 · 旧剑护手', rubbing:'井下 · 绞盘与拓印' };
const wins = {
  axle:'湿绳断了。车轮跟着马往前滚，麦袋一只也没掉。',
  mill:'磨盘转起来了。头一捧面粉扑了出来，米拉赶紧往旁边躲。',
  brace:'“再弯一点……好，能举盾了。这样就行。”',
  repair:'莉雅单手拔出旧剑，护手稳稳的。刃还是你当初打的那一道。',
  rubbing:'燕羽印显出来了。你带走这张纸，救生轴留在原处。',
};
const button=(id,text,extra='')=>`<button type="button" data-rp="${id}" ${extra}>${text}</button>`;
const main=(text)=>button('try',text,'class="rp-primary px-big"');
const slide=(label,value)=>`<input aria-label="${label}" type="range" min="0" max="100" value="${value}">`;
export function openRepair({step, calm=false, sleeve='iron', team, onClose, onWin}) {
  if(!Object.hasOwn(labels,step))throw new TypeError('Unknown repair');
  const root=document.createElement('section');
  root.className='rp-job';
  root.dataset.step=step;
  root.setAttribute('role','dialog');
  root.setAttribute('aria-modal','true');
  root.setAttribute('aria-label',labels[step]);
  root.innerHTML=`<style>${css}</style>
    <header><b class="px-big">${labels[step]}</b>${button('mute',sfx.isMuted()?'静音':'有声')}${button('quit','暂离')}</header>
    <div class="rp-frame"><canvas width="240" height="156" aria-label="${labels[step]}"></canvas></div>
    <p class="rp-line px-big" role="status" aria-live="polite"></p>
    <div class="rp-tools"></div>
    <footer>${button('again','从头再试')}${button('assist','请工友帮忙')}</footer>`;
  const before=document.activeElement;
  document.getElementById('world-app').append(root);
  const q=sel=>root.querySelector(sel);
  const say=text=>{q('.rp-line').textContent=text;};
  const canvas=q('canvas'), box=q('.rp-tools');
  const draw=paintRepair(canvas,step);
  let frame, t=0, last=performance.now(), done=false, state, finger;
  function exit(success){
    if(done)return;
    done=true;
    cancelAnimationFrame(frame);
    window.removeEventListener('keydown',key,true);
    root.remove();
    if(before?.isConnected)before.focus({preventScroll:true});
    if(success)onWin();else onClose();
  }
  function key(e){
    if(e.key==='Escape'){
      e.stopImmediatePropagation();
      if(!e.repeat)exit(false);
    }else if(['e','E','Enter',' ','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.key)){
      e.stopImmediatePropagation();
    }else if(e.key==='Tab'){
      const enabled=root.querySelectorAll('button:enabled,input');
      const from=e.shiftKey?0:enabled.length-1;
      if(document.activeElement===enabled[from]){e.preventDefault();enabled[e.shiftKey?enabled.length-1:0].focus();}
    }
  }
  const title=t=>`<h2>${t}</h2>`;
  const values=()=>state.round===0?state.x:state.y;
  const align=()=>Math.abs(values()-50)<=7;
  const bend=()=>state.gap>=35 && state.gap<65;
  const tolerance=()=>Math.min(21,12+state.misses*3);
  function reset(){
    state={ ...rescueState(),team,x:19,y:79,round:0, sleeve, gap:8, pose:0, pressure:14,
      target:29, misses:0, marked:new Set(), won:false, stamp:-1, hit:-2, start:t, test:null };
    finger=null;
    root.dataset.phase='adjust';
    q('[data-rp=assist]').disabled=false;
    const part={copper:'可换铜套',iron:'轻铁芯',loan:'借来的轴销'}[sleeve];
    say({
      mill:'米拉把'+part+'递来。滑动下面的尺，让轴心的白点对上青线。',
      brace:'“你先留四五格缝，我试试看。以前这截铁片老是卡住。”',
      repair:'“别给我换新剑。只把这片松掉的护手铆紧，行吗？”',
      axle:'乔里在前面控马。把薄钢楔移到青色刻线，抵住后轮。',
      rubbing:'贝克装上'+(sleeve==='mithril'?'秘银导轮。“这只轻些，':'样件。“这只沉些，')+'配重移到青色格才能起吊。”',
    }[step]);
    render();
  }
  function render(){
    const wasFocused=box.contains(document.activeElement);
    if(state.won){
      box.innerHTML=title('手记 · '+labels[step])+
        button('finish',step==='rubbing'?'收好拓纸':step==='axle'?'跟上粮车':'交回工件','class="rp-primary px-big"');
    }else if(step==='axle'){
      if(!state.locked)box.innerHTML=title('稳住车轮 · 让楔尖对上青线')+
        slide('钢楔位置',state.position)+'<div class="rp-scale"></div>'+main('推紧轮楔');
      else box.innerHTML=title('割哪一段？也能直接点画面')+
        '<div class="rp-split">'+button('cargo','车上的蓝绳')+button('axle','轴上的麻绳')+'</div>';
      measure();
    }else if(step==='rubbing'&&!state.cleared){
      if(!state.locked)box.innerHTML=title('配平吊车 · 白线滑到青色格')+
        slide('配重',state.anchor)+'<div class="rp-scale"></div>'+main('扣住配重');
      else if(state.visual<1)box.innerHTML=title('顺时针转动绞盘一圈')+
        '<div class="rp-scale"></div>'+main('摇柄转四分之一圈');
      else box.innerHTML=title('吊车到站，锁好绞盘')+main('落下止退销，检查轴端');
      measure();
    }else if(step==='mill'){
      const a=state.round===0?'左右':'上下';
      box.innerHTML=title('第'+(state.round+1)+'步 · 校正'+a+'偏差')+
        slide(a+'调节',values())+'<div class="rp-scale"></div>'+main(state.round===0?'试插轴套':'上销，试转风车');
      measure();
    }else if(step==='brace'){
      box.innerHTML=title('滑动调节两片甲之间的活动缝')+slide('甲片间隙',state.gap)+'<div class="rp-scale"></div>'+main('让艾琳试着弯肘');
      measure();
    }else if(step==='repair'){
      box.innerHTML=title('第 '+(state.round+1)+' / 3 颗铆钉 · 对准青色区')+
        '<div class="rp-meter"><i></i><b></b></div>'+
        (calm?slide('落锤位置',state.pressure):'<div class="rp-scale">白线经过青色区时，点下方落锤</div>')+main('落锤');
      measure();
    }else{
      box.innerHTML=state.round===0?title('先把纸铺在轴端，保留原件')+main('压住纸角'):
        title('用指尖在图上来回擦，显出旧印')+
        '<div class="rp-scale"></div>'+main('用炭条擦一行');
      measure();
    }
    if(wasFocused)box.querySelector('button')?.focus({preventScroll:true});
  }
  function measure(){
    if(state.won)return;
    const scale=q('.rp-scale');
    if(step==='axle'){
      if(scale)scale.textContent=matched(wedge,state.position)?'对准了。':state.position<wedge?'朝右移，楔尖还差一点。':'过头了，往左收。';
    }else if(step==='rubbing'&&!state.cleared){
      if(!scale)return;
      if(state.locked){
        scale.textContent='吊车高度　'+Math.floor(state.visual*100)+'%';
        q('[data-rp=try]').disabled=state.lift>=1;
      }else{
        const target=counterweight(sleeve);
        scale.textContent=matched(target,state.anchor)?'配重已平。':state.anchor<target?'左边沉，把配重往右送。':'右边沉，往左收。';
      }
    }else if(step==='mill'){
      const n=values();
      const pull=n<50?'往右拖':'往左拖';
      const direction=state.round===0?'再看白点':n<50?'白点会下移':'白点会上移';
      scale.textContent=align()?'对准了，试试合不合。':pull+'，'+direction+'。';
    }else if(step==='brace'){
      scale.textContent='贴紧　　　活动缝 '+Math.round(state.gap/10)+' 格　　　放宽';
    }else if(step==='repair'){
      q('.rp-meter i').style.left=(state.target-tolerance())+'%';
      q('.rp-meter i').style.width=2*tolerance()+'%';
      q('.rp-meter b').style.left=state.pressure+'%';
    }else if(state.round===1)scale.textContent='拓纸　'+state.marked.size+' / 12 格';
  }
  function win(){
    if(state.won)return;
    state.won=true;
    state.stamp=t;
    root.dataset.phase='won';
    say(step==='axle' && team?.role==='lea'?'莉雅一手控马，一手拔出你打的剑。湿绳断了，护手也磕松了。':
      step==='axle' && team?.role==='bran'?'布兰抡起重剑。绳子断了，麦袋一只也没掉。':wins[step]);
    q('[data-rp=assist]').disabled=true;
    render();
    if(step==='rubbing')snd.page();
    else if(step==='axle')snd.drop();
    else if(step==='mill')snd.latch();
    else snd.fit();
    draw(state,t,calm);
  }
  function assist(){
    if(state.won)return;
    state.x=state.y=50;state.gap=48;state.pose=1;state.round=3;
    state.cleared=state.locked=true;
    state.lift=state.visual=1;
    state.position=wedge;
    state.marked=new Set(Array.from({length:12},(_,i)=>i));
    state.test=null;
    win();
  }
  function ink(ids){
    if(state.won||state.round!==1)return;
    const n=state.marked.size;
    ids.forEach(id=>state.marked.add(id));
    if(n===state.marked.size)return;
    if(t-state.hit>0.14){snd.skim();state.hit=t;}
    if(state.marked.size>=12)win();
    else measure();
  }
  function cut(which){
    if(step!=='axle'||!state.locked||state.won)return;
    if(which==='cargo'){
      snd.no();say('蓝绳连着整车粮，松开麦袋就会掉。乔里指了指轮心下的麻绳。');
    }else if(which==='axle')win();
  }
  function turn(next){
    if(state.lift>=1 || next<=state.lift)return;
    if(Math.floor(next*8)>Math.floor(state.lift*8))snd.latch();
    state.lift=next;
    if(state.lift>=.997)state.lift=1;
    measure();
  }
  function act(tap){
    if(state.won||state.test)return;
    if(step==='axle'){
      if(state.locked)return;
      if(!matched(wedge,state.position)){snd.no();say('钢楔一碰就晃，再看看轮底那道青线。');return;}
      state.locked=true;state.position=wedge;snd.fit();root.dataset.phase='rope';
      say('车轮稳了。蓝绳系着麦袋，麻绳缠着轮轴。'+(!team || team.role==='smith'?'刀已经在手里。':'你指给'+team.name+'看。'));render();
    }else if(step==='rubbing'&&!state.cleared){
      if(!state.locked){
        if(!matched(counterweight(sleeve),state.anchor)){snd.no();say('止扣还咬不住。白线压在青色格上就能卡紧。');return;}
        state.locked=true;snd.fit();root.dataset.phase='lift';
        say('蒂娅贴住井沿。“灯还在动！顺时针转，松手时我帮你卡着。”');render();
      }else if(state.visual<1)turn(Math.min(1,state.lift+.25));
      else{
        state.cleared=true;state.round=0;snd.fit();root.dataset.phase='paper';
        say('蒂娅擦去轴头的油泥。“这只燕子我见过。帮我拓一张，别动主轴。”');render();
      }
    }else if(step==='mill'){
      if(!align()){snd.no();say('轴套还蹭着一边。看白点，顺着尺旁的提示移过去。');return;}
      if(!state.round){
        state.x=50;state.round=1;snd.fit();
        say('左右齐了。往左拖，白点会上移。对准横线再上销。');
        render();
      }else{state.y=50;win();}
    }else if(step==='brace'){
      snd.latch();state.test={at:t,ok:bend()};
      q('[data-rp=try]').disabled=true;
      q('input').disabled=true;
      say('艾琳握紧拳头，慢慢弯起手肘。');
    }else if(step==='repair'){
      const pressure=tap&&contact?.round===state.round&&t-contact.time<.5?contact.pressure:state.pressure;
      contact=null;
      const ok=Math.abs(pressure-state.target)<=tolerance();
      if(!ok){state.misses++;snd.miss();say(calm?'滑动尺子，让白线对准青色区。':'敲在垫木上了。别急，等它转回来。');measure();return;}
      state.hit=t;snd.rivet();
      state.round++;
      if(state.round===3){win();return;}
      state.target=state.round===1?72:42;
      state.pressure=14;state.misses=0;state.start=t;
      say(state.round===1?'这一头压住了。换另一头，受力才匀。':'最后敲中间。听见一声脆响就收手。');render();
    }else if(state.round===0){
      state.round=1;snd.paper();say('把纸上十二格都擦过。蓝色的地方还没沾上炭。');render();
    }else{
      for(let i=0;i<12;i+=4){
        const cells=[i,i+1,i+2,i+3];
        if(!cells.every(j=>state.marked.has(j))){ink(cells);break;}
      }
    }
  }
  function trace(e){
    if(state.won||finger!==e.pointerId)return;
    const r=canvas.getBoundingClientRect();
    const u=(e.clientX-r.left)*240/r.width,v=(e.clientY-r.top)*156/r.height;
    if(step==='axle'){
      if(state.locked){
        if(e.type!=='pointerdown')return;
        for(const [kind,pt] of Object.entries(ropes))if(distance(pt,u,v)<=26){cut(kind);break;}
      }else if(v>100){
        state.position=Math.min(100,Math.max(0,Math.round(u-58)));
        q('input').value=state.position;measure();
      }
      return;
    }
    if(!state.cleared){
      if(!state.locked)return;
      const angle=sector(u,v);
      turn(advance(state.lift,state.angle,angle));state.angle=angle;
      return;
    }
    if(state.round!==1)return;
    const x=(u-56)/32, y=(v-36)/28;
    const cells=[];
    for(let i=0;i<12;i++){
      if(Math.abs(x-(i%4+.5))<=.68&&Math.abs(y-(Math.floor(i/4)+.5))<=.72)cells.push(i);
    }
    ink(cells);
  }
  // Score at finger contact, before the tap is released. On a busy phone
  // release can be several frames later than the position the player saw.
  let contact;
  root.addEventListener('pointerdown',e=>{
    e.stopPropagation();
    if(step==='repair'&&e.isPrimary&&e.target.closest('[data-rp=try]')){
      contact={round:state.round, pressure:state.pressure, time:t};
    }
  });
  root.addEventListener('pointercancel',()=>{contact=null;});
  canvas.onpointerdown=e=>{
    if((step==='rubbing'||step==='axle')&&e.isPrimary){
      finger=e.pointerId;state.angle=null;canvas.setPointerCapture(finger);trace(e);
    }
  };
  canvas.onpointermove=trace;
  canvas.onlostpointercapture=()=>{finger=null;};
  root.addEventListener('click',e=>{
    switch(e.target.closest('button')?.dataset.rp){
      case 'cargo':cut('cargo');break;
      case 'axle':cut('axle');break;
      case 'quit':exit(false);break;
      case 'finish':if(state.won)exit(true);break;
      case 'assist':assist();break;
      case 'again':snd.page();reset();break;
      case 'mute':e.target.textContent=sfx.toggleMute()?'静音':'有声';if(!sfx.isMuted())snd.ding();break;
      case 'try':act(e.detail>0);break;
    }
  });
  root.addEventListener('input',e=>{
    if(state.won)return;
    const n=Number(e.target.value);
    if(step==='mill'){if(state.round===0)state.x=n;else state.y=n;}
    if(step==='brace'){state.gap=n;state.pose=0;}
    if(step==='repair')state.pressure=n;
    if(step==='axle')state.position=n;
    if(step==='rubbing')state.anchor=n;
    measure();draw(state,t,calm);
  });
  function tick(now){
    if(done||!root.isConnected)return;
    frame=requestAnimationFrame(tick);
    if(document.hidden||now-last<30)return;
    const dt=Math.min(.1,(now-last)/1000);
    t+=dt;last=now;
    if(step==='rubbing'&&!state.cleared&&state.locked&&state.visual<state.lift){
      const before=state.visual;
      state.visual=calm?state.lift:Math.min(state.lift,state.visual+dt*.82);
      if(state.visual===1){
        root.dataset.phase='landed';snd.ding();
        say('蓝灯升过井沿，车夫伸手接住栏杆。落下止退销就能下车。');render();
      }else{
        if(before<.55&&state.visual>=.55)say('灯下面是两个安全帽。“还有半圈，别急！”');
        measure();
      }
    }
    if(!calm&&!state.won&&step==='repair'){
      state.pressure=50-47*Math.cos((t-state.start)*1.75);
      measure();
    }
    if(state.test){
      const a=(t-state.test.at)/(calm?.22:.85);
      const extent=state.gap<35?.35:1;
      state.pose=extent*(calm?1:Math.sin(Math.min(1,a)*Math.PI/2));
      if(a>=1){
        const ok=state.test.ok;state.test=null;
        if(ok)win();
        else{
          snd.no();
          say(state.gap<35?'“卡住了。缝留四五格，让甲片能滑过去。”':'“胳膊露在外面了。缝收窄些，留四五格就好。”');
          q('[data-rp=try]').disabled=false;q('input').disabled=false;
        }
      }
    }
    draw(state,t,calm);
  }
  reset();
  window.addEventListener('keydown',key,true);
  q('[data-rp=quit]').focus({preventScroll:true});
  frame=requestAnimationFrame(tick);
  return {close:()=>exit(false)};
}
