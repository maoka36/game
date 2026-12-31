// The simulation has already committed its hit before rendering starts.
// Observe countdown edges and one-off receipts. Never use a pose to deal damage.
const clamp = x => Math.max(0,Math.min(1,x));
export const smooth = x => clamp(x)**2*(3-2*clamp(x));
export const mix = (a,b,t) => a+(b-a)*t;

function closest(items,x,y,range,eligible) {
  let best;
  for (const e of items || []) {
    if (!eligible(e)) continue;
    const d=Math.hypot(e.x-x,e.y-y);
    if (d<range) { best=e; range=d; }
  }
  return best;
}
function contact(engine,x,y,sign) {
  if (engine.sim.leader.strikePoint) return engine.sim.leader.strikePoint;
  const bridge=engine.cartEvent;
  if (bridge?.active && bridge.smithAtkCd>0 && engine.sim.leader.swingT>0.24) {
    const e=closest(bridge.wolves,x,y,91,()=>true);
    if (e) return e;
  }
  // Practice targets and older snapshots lack a recorded point of contact.
  const struck=e=>e.hurtT>0;
  const a=closest(engine.sim.ents,x,y,138,e=>struck(e) && (e.x-x)*sign>=0)
    || closest(engine.sim.ents,x,y,138,struck);
  return a || {x:x+64*sign,y};
}
export function bearing(dx,dy,facing) {
  return {dir:Math.abs(dy)>Math.abs(dx)*1.3 ? dy<0?'up':'down' : 'side',
    side:Math.abs(dx)>3 ? Math.sign(dx) : facing<0?-1:1};
}
export function fieldMotion() {
  let prev, action, heldAim, turn, hurtAt=-Infinity, draw=0, raisedUntil=0, lastStrike=-Infinity, combo=0;
  function reset() {
    prev=action=heldAim=turn=null;
    hurtAt=lastStrike=-Infinity;
    draw=raisedUntil=combo=0;
  }
  function read(engine,s,{x,y,t,facing,weapon,obscured=false},gait) {
    const L=engine.sim.leader, field=engine.area==='overworld', hp=L.hp;
    const swing=field ? L.swingT||0 : 0;
    const hurt=field ? L.hurtT||0 : 0;
    const nodes=s.mine?.nodesMined||[], cart=s.westCart||{};
    const hand=!!weapon && engine.smithDrawn;
    const dt=prev ? Math.min(.1,Math.max(0,t-prev.t)) : 0;
    if (!prev) draw=hand?1:0;
    if (prev && (hp<prev.hp||hurt>prev.hurt)) hurtAt=t;
    const cut=field && prev && !prev.cut && cart.ropeCut && cart.escortActual==='smith';
    // Mining leaves the results card open. Play the stroke when the world
    // is visible again, even inside a mine whose clock runs behind the card.
    const mined=!obscured && prev && nodes.length>prev.nodes ? nodes.at(-1) : null;
    if(gait.walking) heldAim=null;
    const start=swing>0 && (!prev || swing>prev.swing);
    if (start || cut || mined) {
      let target;
      if (mined) {
        const vein=engine.nearby;
        target=mined==='surface' ? vein || {x:x+facing*48,y}
          : {x:vein?.x ?? x, y:Math.min(y-16,(vein?.y ?? y)-44)};
      }
      else if (cut) target={x:cart.cartX-24,y:cart.cartY+6};
      else target=contact(engine,x,y,facing);
      const pick=!!mined || !!target.ore || target.def?.rank==='ore';
      const heavy=weapon?.grip==='two' || (weapon?.weight||0)>=14;
      const interval=L.interval||.9;
      const duration=pick ? .52 : Math.min(interval*.86,heavy ? .47 : .38);
      combo=!pick&&!cut&&t-lastStrike<interval+.28?(combo+1)%3:0;
      lastStrike=pick||cut?-Infinity:t;
      const aim=bearing(target.x-x,target.y-y,facing);
      heldAim=aim;
      action={at:t,duration,dx:target.x-x,dy:target.y-y,...aim,pick,heavy,cut,combo,
        mode:pick?'pick':!weapon?'punch':cut?'cut':combo===2?'thrust':combo===1?'rise':'cleave'};
      if(!pick) raisedUntil=t+duration+Math.max(.26,interval*.76);
    }
    if (action && t-action.at>=action.duration) action=null;
    const talking=['windmillMira','riverpost'].includes(engine.nearby?.id);
    const raised=!!weapon && ((hand&&!talking)||t<raisedUntil);
    const calm=!!(s.settings?.reduceFlash||s.settings?.skipAnim);
    if (calm || (action && !action.pick)) draw=raised?1:0;
    else draw=clamp(draw+(raised?1:-1)*dt/(raised ? .32 : .38));
    const progress=action?clamp((t-action.at)/action.duration):0;
    const recoil=clamp(1-(t-hurtAt)/.25);
    const idleDir=gait.via||gait.dir;
    const dir=action?.dir||heldAim?.dir||idleDir;
    // Preserve the grip side through vertical strides. Small changes in
    // horizontal joystick noise must not repeatedly flip the whole actor.
    const stance=idleDir==='side' || gait.via==='down' ? gait.face : draw>0 && prev?.model.side;
    const side=action?.side || heldAim?.side || stance || 1;
    const model={action,progress,calm,draw,raised,recoil,dir,side,walking:gait.walking,
      phase:gait.phase, t, heavy:action?.heavy || weapon?.grip==='two' || (weapon?.weight||0)>=14};
    // The walk cycle already turns the body via a middle view. Only pivot
    // the held sword when changing hands on screen, never rotate a hit.
    if (calm || draw<.85 || action?.pick || !weapon) turn=null;
    else if(prev?.model.draw>=.85 && side!==prev.model.side) {
      const pose=samplePose(prev.model,{two:weapon.grip==='two'});
      const old=turnGuard(prev.model,pose);
      turn={from:{...pose,dir:old.dir,side:old.side},at:prev.t};
    }
    if(turn){
      const time=clamp((t-turn.at)/.14);
      if(time<1)model.turn={from:turn.from,time};
      else turn=null;
    }
    prev={hp,t,hurt,swing,cut:!!cart.ropeCut,nodes:obscured && prev ? prev.nodes : nodes.length,model};
    return model;
  }
  return {read,reset};
}

// Local coordinates face right. The renderer mirrors the whole pose, so the
// glove, blade and trail all share the same hand pivot on both sides.
export function samplePose(m,rig) {
  const {dir,action:a,progress:p,heavy,calm,draw,walking,phase,t}=m;
  const side=dir==='side', up=dir==='up';
  const impact=a?.pick ? .41 : heavy ? .32 : .26;
  const step=walking?Math.cos(phase*2*Math.PI):0;
  const bounce=walking?Math.abs(step)*2:calm?0:Math.sin(t*2.3)*.85;
  const ready=side?(rig?.two?[23,-46,-.32]:[21,-38,-.25]):rig?.two?[8,-41,up?-.48:.32]:[24,-35,up?-.73:.31];
  let [x,y,angle]=ready;
  x+=step*(heavy?1:3); y+=step*2; angle+=step*.07;
  let lean=0,bend=0,arc=0,contact=0,exposed=1;
  let length=rig?.two ? .92 : .82;
  const stow=side?[-5,-44,2.55]:[15,-43,2.52];
  if (!a) {
    // Draw along the sheath, turning the tip out of the picture plane
    // before swinging forward. Sheathing retraces exactly the same path.
    const pull=smooth(draw/.48);
    const take=smooth((draw-.36)/.64);
    const tip=Math.sin(take*Math.PI);
    const distance=pull*(side?24:15);
    x=mix(stow[0]-Math.cos(stow[2])*distance,x,take)+tip*4;
    y=mix(stow[1]-Math.sin(stow[2])*distance,y,take)-tip*3;
    angle=mix(stow[2],angle,take);
    exposed=mix(pull*.48,1,take);
    length=mix(.62,length,take);
    lean=-tip*2; bend=tip*2;
  } else {
    const rise=a.mode==='rise', thrust=a.mode==='thrust'||a.mode==='punch';
    const prep=smooth(p/(impact*.42));
    const strike=smooth((p-impact*.42)/(impact*.58));
    const follow=smooth((p-impact)/.26);
    const recover=smooth((p-impact-.26)/(1-impact-.26));
    const drive=calm?0:(1-recover)*(strike-.38*prep*(1-strike));
    // A head-on hit should not cut 40 pixels to one side. Keep the rear
    // blade just clear of the silhouette, then fan out as the target moves.
    const pitch=Math.atan2(Math.max(1,Math.abs(a.dy)),Math.max(1,Math.abs(a.dx)));
    const aim=side?Math.max(-.45,Math.min(.63,Math.atan2(a.dy+17,Math.max(1,Math.abs(a.dx))))):
      up?-Math.min(1.38,pitch):Math.min(1.56,pitch);
    let wind=rise ? .6 : thrust ? .06 : -1.08;
    let stop=rise?-.95:thrust?aim:Math.min(.85,aim+.62);
    if(!side){
      wind=thrust?aim*.75:rise?(up?-1.38:1.35):(up?-.26:-.42);
      stop=thrust?aim:rise?(up?-.22:-.46):(up?-1.53:1.64);
    }
    const peak=side ? (thrust?36:rig?.two?28:25) :
      up ? (rig?.two?18:23) : (rig?.two?9:15);
    const level=side?-51:up?-59:-39;
    const cock=side?(rise?-37:-62):up?-53:-46;
    const reach=mix(mix(x,side?(thrust?13:21):12,prep),peak,strike);
    x=mix(reach,x,recover);
    y=mix(mix(mix(y,cock,prep),level,strike)+(rise?-11:thrust?0:side?6:3)*follow,y,recover);
    angle=mix(mix(mix(mix(angle,wind,prep),aim,strike),stop,follow),angle,recover);
    if (calm) { x=peak;y=level;angle=aim; }
    lean=side?8*drive:0;
    bend=(heavy?7:4)*drive;
    if (!side) length*=mix(1,up ? .86 : .7,prep*(1-recover));
    if (a.pick) length=1;
    arc=calm||thrust||a.pick?0:(rise?-1:1)*Math.sin(Math.PI*clamp((p-impact*.51)/.53));
    contact=calm?0:clamp(1-(p-impact)/.37)*(p>=impact?1:0);
  }
  const hurt=m.recoil;
  if(hurt && !calm) {
    const flinch=Math.sin(hurt*Math.PI*.79);
    lean-=side?5*flinch:0; bend+=flinch*4;
    if(!a) angle-=flinch*.21;
  }
  const face=hurt>.46?{eyes:'shut',brow:'knit',mouth:'press'}:
    a?{eyes:'calm',brow:'knit',mouth:p<.52?'press':'breath'}:
    draw>.5?{eyes:'calm',brow:'calm',mouth:'calm'}:null;
  return {x:Math.round(x),y:Math.round(y),angle,lean:Math.round(lean),bend:Math.round(bend+bounce),
    length,arc,contact,face,exposed,impact};
}

export function turnGuard(m, p) {
  if(!m.turn || m.calm) return m;
  const {from,time}=m.turn;
  // Cross at waist height, with the tip pointing downstage, before the
  // shoulders square up. Always release the guard before the strike.
  const k=m.action ? Math.max(time,m.progress/(p.impact*.76)) : time;
  if(k>=1)return m;
  // A rapid reversal can return to the original side before the blade
  // has crossed centre. Unwind from that actual pose without crossing twice.
  if(from.side===m.side){
    const back=smooth(k);
    for(const key of ['x','y','length','angle'])p[key]=mix(from[key],p[key],back);
    return {...m,dir:back<.5?from.dir:m.dir};
  }
  const cross=Math.sin(Math.PI*k);
  const dir=k<.18 ? from.dir : k>.82 ? m.dir : 'down';
  p.angle=mix(k<.5 ? from.angle : p.angle,1.57,cross);
  p.length=mix(k<.5?from.length:p.length,.52,cross);
  p.x=Math.round(mix(k<.5?from.x:p.x,3,cross));
  p.y=Math.round(mix(k<.5?from.y:p.y,-48,cross));
  p.arc=0;
  return {...m,dir,side:k<.5?from.side:m.side};
}
