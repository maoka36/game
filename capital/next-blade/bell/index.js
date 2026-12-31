import { snd } from '../../forge/sound.js';
import { sfx } from '../../../docs/collab/gemini/audio/sfx.js';
import { play } from '../../../docs/collab/gemini/audio/foley.js';
import { supplies, materials, joints, testCasting, sendBeat, pumpStroke } from './rules.js';
import { makePainting } from './paint.js';
import css from './style.css?inline';

const titles = { signal: '灰烬前哨 · 回声铃', pump: '断索岸 · 抢修', cast: '七号铺 · 最后一炉' };
const button = (key, label, attrs='') => `<button type="button" data-do="${key}" ${attrs}>${label}</button>`;
const primary = (key,label,can=true) => button(key,label,`class="bell-main px-big"${can ? '' : ' disabled'}`);
const track = '<div class="bell-track" aria-hidden="true"><div style="width:0%"></div></div>';
const mixCounts = slots => materials.map((_,i)=>slots.filter(k=>i===k).length);

// Each vignette runs only while mounted. The campaign owns the reward and
// decides whether it can persist. No material leaves inventory on a failed try.
export function openBell({step, name, calm=false, onClose, onWin}) {
  if (!Object.hasOwn(titles, step)) throw new TypeError('Unknown bell scene');
  const el = document.createElement('section');
  el.className='nb-bell';
  el.setAttribute('role','dialog');
  el.setAttribute('aria-modal','true');
  el.setAttribute('aria-label',titles[step]);
  el.innerHTML=`<style>${css}</style>
    <header><b class="px-big">${titles[step]}</b>
    <div>${button('mute',sfx.isMuted()?'静音':'有声')}${button('quit','暂离')}</div></header>
    <div class="bell-scene"><canvas width="240" height="156" aria-hidden="true"></canvas></div>
    <div class="bell-say px-big" role="status" aria-live="polite"></div>
    <div class="bell-actions"></div>`;
  const oldFocus = document.activeElement;
  const mount = document.getElementById('world-app');
  mount.append(el);
  const draw=makePainting(el.querySelector('canvas'),step);
  const say=text=>{ el.querySelector('.bell-say').textContent=text; };
  const box=el.querySelector('.bell-actions');
  const state={name, phase:'', selected:[], tune:14, attempts:0, beats:0, strokes:0, handle:0,
    mix:[], joint:0, charge:0, failed:false, started:0, hit:-1};
  const has=id=>state.selected.includes(id);
  let done=false, frame=0, clock=0, previous=performance.now(), pressed=null;
  let feedback=null, ticking=-1;
  const pressLength=()=>state.phase==='stamp'?680:has('water')?420:600;
  const hasBrace=()=>has('brace');
  const tuning=()=>Math.abs(state.tune-50) <= (hasBrace()?12:7);
  const pumpHint=()=>state.strokes%2?'向左提起':'向右压下';
  const samples=()=>mixCounts(state.mix);
  const result=()=>({
    step, name, ...(step==='signal' ? {supplies:[...state.selected],attempts:state.attempts+1}
      : step==='pump' ? {strokes:state.strokes}
        : {alloy:samples(),joint:joints[state.joint],attempts:state.attempts}),
  });
  function close(win=false) {
    if(done) return;
    done=true;
    cancelAnimationFrame(frame);
    window.removeEventListener('keydown',keyboard,true);
    window.removeEventListener('keyup',keyboard,true);
    window.removeEventListener('blur',cancel);
    document.removeEventListener('visibilitychange',cancel);
    el.remove();
    if(oldFocus?.isConnected) oldFocus.focus({preventScroll:true});
    if(win) onWin(result()); else onClose();
  }
  function phase(next, text) {
    state.phase=next;
    state.started=clock;
    if(text) say(text);
    el.dataset.phase=next;
    render();
  }
  function render() {
    let html='';
    switch(state.phase){
      case 'supplies':
        html='<h2>动身前，选两份补给</h2>'+supplies.map(([id,label,desc])=>
          button(id,`<span>${desc}</span>${has(id)?'◆':'◇'} ${label}`,`class="bell-pick" aria-pressed="${has(id)}"`)).join('')+
          primary('depart','去修铃　'+state.selected.length+' / 2',state.selected.length===2);
        break;
      case 'tune':
        html=`<h2>让铃舌对准下方的青色刻痕</h2>
          <input aria-label="铃舌左右位置" type="range" min="0" max="100" value="${state.tune}">
          ${primary('align','拧紧轴销')}`;
        break;
      case 'ring':
        html='<h2>旧手记　'+['短','短','长'].map((v,i)=>i<state.beats?'◆ '+v:i===state.beats?'【'+v+'】':v).join('　')+'</h2>'+
          track+'<div class="bell-note">短响轻点。长响按住，青条满了再松手。<br>不用抢时间，下一声由你决定。</div>'+
          button('beat',state.beats===2?'按住敲长响':'点一下敲短响','class="bell-main bell-hold px-big"');
        break;
      case 'answer': html='<h2>断索那头，矿镐在敲铁管……</h2>';break;
      case 'pump':
        html=`<h2>${pumpHint()}　·　${state.strokes} / 4</h2>
          <input aria-label="压水泵把手" type="range" min="0" max="100" value="${Math.round(state.handle*100)}">
          <div class="bell-note">滑到头再折回，做两趟。也可点下面的把手。</div>
          ${primary('stroke',pumpHint())}`;
        break;
      case 'pin':
        html='<h2>水管变青了。轮到接索。</h2>'+primary('latch','扣紧第二根索');break;
      case 'ride': html='<h2>吊篮回来了。</h2>';break;
      case 'mix':{
        const count=samples();
        html='<h2>星鸣钢小样　'+state.mix.length+' / 6 份</h2>'+
          '<div class="bell-grid">'+materials.map((m,i)=>button('ore'+i,m+' × '+count[i]+'<br>'+['承力','传声','共振'][i],state.mix.length===6?'disabled':'')).join('')+'</div>'+
          '<div class="bell-grid">'+joints.map((m,i)=>button('join'+i,m,`aria-pressed="${i===state.joint}"`)).join('')+'</div>'+
          '<div class="bell-grid two">'+button('undo','取回一份',state.mix.length?'':'disabled')+button('reset','清空',state.mix.length?'':'disabled')+'</div>'+
          primary('test','敲小样，等回信',state.mix.length===6);
        break;
      }
      case 'letters':
        html=feedback.letters.map(({who,text,pass})=>
          `<div class="bell-letter ${pass?'':'failed'}"><b>${who}</b><span>${text}</span></div>`).join('')+
          (feedback.ok ? primary('mark','给钟舌落印') : primary('retry','回炉再试 · 不耗新料'));
        break;
      case 'stamp':
        html='<h2>燕羽旧印旁，给自己留一记</h2>'+track+
          '<div class="bell-note">按住蓄力，青条满了松手。只差这一锤了。</div>'+
          button('beat','按住举锤','class="bell-main bell-hold px-big"');
        break;
      case 'signed': html='<h2>炉印落下。风停了一瞬。</h2>';break;
      case 'win':
        html=primary('finish',{signal:'取下旧信筒',pump:'迎接吊篮',cast:'把钟舌交给守钟人'}[step]);
        break;
    }
    const focused=box.contains(document.activeElement)?document.activeElement.dataset.do:null;
    box.innerHTML=html;
    if(focused) box.querySelector(`button[data-do="${focused}"]:enabled`)?.focus({preventScroll:true});
    draw(state,clock,calm);
  }
  function pump(to) {
    const before=state.strokes;
    Object.assign(state,pumpStroke(state,to));
    if(state.strokes===before)return;
    state.hit=clock;
    if(state.strokes===4) {
      snd.quench(0.32);
      phase('pin','轴承凉下来了。趁着绞盘还稳，把吊篮接回来。');
    } else {
      play('splash',0.12+0.02*state.strokes,1,0.33);
      play('latch',0.21);
      // Keep the input node alive: dropping its pointer capture would
      // require a separate gesture for every half-stroke.
      box.querySelector('h2').textContent=pumpHint()+'　·　'+state.strokes+' / 4';
      box.querySelector('[data-do=stroke]').textContent=pumpHint();
    }
  }
  function act(id) {
    if(done)return;
    if(id==='quit')return close();
    if(id==='finish' && state.phase==='win')return close(true);
    if(id==='mute'){
      const off = sfx.toggleMute();
      el.querySelector('[data-do=mute]').textContent=off?'静音':'有声';
      if(!off)snd.ding();
      return;
    }
    if(supplies.some(([key])=>key===id)) {
      if(has(id))state.selected.splice(state.selected.indexOf(id),1);
      else if(state.selected.length<2)state.selected.push(id);
      else return say('只能带两份。点一下已选的补给就能换下。');
      say(state.selected.length===2?'装好了。山路窄，今夜就靠这两件了。':'凯恩把空桶倒过来。吃的拿走了，人还在那头。');
      snd.fit();render();
    } else if(id==='depart') {
      snd.latch();
      if(has('shaft')) {
        state.tune=50;
        phase('ring','耐热轴正合适。铃能响了，照旧手记把信号送出去。');
      } else phase('tune','撑架稳住了铃身。左右拖动滑杆，把铃舌扶正。');
    } else if(id==='align') {
      if(!tuning()){snd.no();say(state.tune<50?'还差一点，往右挪。':'过了，往左回来一点。');return;}
      state.tune=50;snd.rivet();
      phase('ring','铃舌不蹭边了。照旧手记敲，看看对岸有没有人。');
    } else if(id==='stroke'){
      const target=state.strokes%2?0:1;
      box.querySelector('input').value=target*100;
      pump(target);
    } else if(id==='latch'){
      snd.fit();
      phase('ride','第二根索绷紧了。灰里传来三声熟悉的敲击。');
    } else if(id.startsWith('ore')){
      if(state.mix.length<6)state.mix.push(Number(id.slice(-1)));
      snd.place();render();
    } else if(id.startsWith('join')){
      state.joint=Number(id.slice(-1));snd.fit();render();
      say(['前任那块整料，裂缝就在连接处。','轻铁能缓冲冲击。磨薄了，铺里还能换。','把接头分开。哪一段坏了，就修哪一段。'][state.joint]);
    } else if(id==='undo'||id==='reset'){
      if(id==='reset')state.mix=[];else state.mix.pop();
      snd.page();render();
    } else if(id==='test'){
      feedback=testCasting(samples(),joints[state.joint]);
      state.failed=!feedback.ok;state.attempts++;state.hit=clock;
      if(state.failed)snd.crack();else play('ring',0.41);
      phase('letters',state.failed?'有回信了。先看看哪儿没过，关键材料都还在。':'三处都听清了。绞盘的旧轴，也能继续留在井里。');
    } else if(id==='retry'){
      state.failed=false;snd.fire();
      phase('mix','留住合用的料。陨铁扛冲击，星银传声，赤晶留住回音。');
    } else if(id==='mark') {
      snd.snug();
      phase('stamp','你握住锤柄。旧掌柜把钢印扶正，退开一步。');
    }
  }
  function begin(key) {
    if(pressed!==null||!['stamp','ring'].includes(state.phase))return;
    pressed={key,at:performance.now()};
    state.charge=0;
    snd.wake();
  }
  function cancel(){
    pressed=null;
    state.charge=0;
    const bar=el.querySelector('.bell-track div');
    if(bar)bar.style.width='0%';
  }
  function release(key) {
    if(pressed?.key!==key)return;
    const held=performance.now()-pressed.at;
    cancel();
    state.hit=clock;
    if(state.phase==='stamp'){
      if(held<pressLength()){snd.knock();say('还差一点。按到青条全满再松手。');return;}
      snd.clang(true,0.24);phase('signed','他把旧印擦亮了。旁边，是你的名字。');
    } else {
      const hit=sendBeat(state.beats,held,has('water'));
      state.beats=hit.next;
      if(!hit.correct){
        state.attempts++;
        snd.no();
        say(hit.long?'头两下要短。轻点就好，从头再敲一回。':'最后一声得拖长。青条满了再松手，从头试试。');
        render();
      } else {
        play(hit.long?'ring':'tap1',0.38);
        if(state.beats===3)phase('answer','沿路的灯都亮了。听，远处还有声音。');
        else {say(state.beats===1?'第一盏亮了。再敲个短响。':'两盏。最后这声，让它响到对岸。');render();}
      }
    }
  }
  function keyboard(e){
    const hold=el.contains(document.activeElement)&&document.activeElement.dataset.do==='beat';
    if(e.key==='Escape'){
      e.stopImmediatePropagation();
      if(e.type==='keydown'&&!e.repeat)close();
    } else if((e.key===' '||e.key==='Enter')&&(hold||pressed?.key==='key')){
      e.preventDefault();e.stopImmediatePropagation();
      if(e.type==='keyup')release('key');else if(!e.repeat)begin('key');
    } else if(e.type==='keydown' && ['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','e','E','Enter',' '].includes(e.key)){
      e.stopImmediatePropagation();
    } else if(e.key==='Tab'&&e.type==='keydown'){
      const focus=el.querySelectorAll('button:enabled,input');
      if(e.shiftKey&&document.activeElement===focus[0]){e.preventDefault();focus[focus.length-1].focus();}
      else if(!e.shiftKey&&document.activeElement===focus[focus.length-1]){e.preventDefault();focus[0].focus();}
    }
  }
  el.addEventListener('click',e=>{
    const id=e.target.closest('button')?.dataset.do;
    if(id && id!=='beat')act(id);
  });
  el.addEventListener('input',e=>{
    if(state.phase==='pump')pump(e.target.value/100);
    else if(state.phase==='tune')state.tune=Number(e.target.value);
  });
  el.addEventListener('pointerdown',e=>{
    e.stopPropagation();
    const target=e.target.closest('[data-do=beat]');
    if(!target||!e.isPrimary||e.button!==0)return;
    target.setPointerCapture(e.pointerId);
    begin(e.pointerId);
  });
  el.addEventListener('pointerup',e=>release(e.pointerId));
  el.addEventListener('pointercancel',cancel);
  el.addEventListener('lostpointercapture',e=>{if(pressed?.key===e.pointerId)cancel();});
  el.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('keydown',keyboard,true);
  window.addEventListener('keyup',keyboard,true);
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',cancel);

  // An identical impact recording from further away, with light cues for
  // muted play. The last echo is allowed to decay naturally.
  function echo(progress){
    const i=Math.min(2,Math.floor(progress/0.32));
    if(i>ticking){ticking=i;play('thick',0.2-i*.025,1,i===2?.68:.21);}
  }
  function tick(now) {
    if(done||!el.isConnected)return;
    frame=requestAnimationFrame(tick);
    if(document.hidden){previous=now;return;}
    if(now-previous < 30)return;
    clock+=Math.min(.1,(now-previous)/1000);
    previous=now;
    const elapsed=clock-state.started;
    if(pressed){
      state.charge=Math.max(0,Math.min(1,(now-pressed.at)/pressLength()));
      el.querySelector('.bell-track div').style.width=Math.floor(state.charge*100)+'%';
    }
    if(state.phase==='answer'||state.phase==='ride'){
      echo(elapsed);
      if(elapsed>1.75)phase('win',step==='signal'?'两短一长。旧手记里画的就是这三锤。':'吊篮稳稳靠岸了。有人用左手朝你挥了挥扳手。');
    } else if(state.phase==='signed' && elapsed>.48){
      play('ring',0.4);play('thick',0.23,1,.72,.015);
      phase('win','燕羽旧印旁，刻着「'+name+'」。远处的绞盘还在转。');
    }
    draw(state,clock,calm);
  }
  if(step==='signal')phase('supplies','凯恩把空桶倒过来。吃的拿走了，人还在那头。');
  else if(step==='pump')phase('pump','水泵卡住了。来回拉动把手，让水流过发烫的轴承。');
  else phase('mix','敲一个六份料的小样。陨铁承力，星银传声，赤晶留住回音。');
  el.querySelector('[data-do=quit]').focus({preventScroll:true});
  frame=requestAnimationFrame(tick);
  return { close:()=>close() };
}
