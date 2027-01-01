// Coordinates in the unmirrored, right-facing sprite. Mirror the entire rig,
// never one hand at a time. The arm painter rounds both wrists to whole pixels.
import { RIG, armOf } from '../a09/kit/arm.js';
import { mix, smooth } from './field-motion.js';

// Two-handed sword sprites are centred on the grip's copper collar. The
// palms sit on either side of it. A pick is already anchored at the lead hand.
export function gripPose(who,m,rig,p) {
  const {dir,action:a}=m,profile=dir==='side';
  const cos=Math.cos(p.angle),sin=Math.sin(p.angle);
  const span=rig?.off ? rig.main.x-rig.off.x : 0;
  const lead=a?.pick ? 0 : span/2;
  const join=span ? (a ? 1 : smooth((m.draw-.62)/.34)) : 0;
  const gap=span*p.length;
  const dx=Math.round(gap*cos),dy=Math.round(gap*sin);
  const shoulder=hand=>{
    const [x,y]=armOf(who,dir,hand).at;
    return [profile?-x:x,y];
  };
  const [rx,ry]=shoulder('R'),[lx,ly]=shoulder('L');
  const [upper,lower]=RIG[who].len, radius=upper+lower-1;
  let x=p.x+lead*p.length*cos,y=p.y+lead*p.length*sin;
  // Reachable points for the main wrist are the intersection of its own
  // reach and the other arm's reach translated by the rigid hilt vector.
  function bringIn(sx,sy){
    const d=Math.hypot(x-sx,y-sy);
    if(d<=radius)return;
    x=sx+(x-sx)*radius/d;
    y=sy+(y-sy)*radius/d;
  }
  bringIn(rx,ry);
  if(join) {
    // The free hand is still reaching. Applying its full constraint on the
    // first finger movement snaps a broad sword back through the apron.
    const vx=x,vy=y;
    bringIn(lx+dx,ly+dy);
    x=mix(vx,x,join);
    y=mix(vy,y,join);
  }
  x=Math.round(x);y=Math.round(y);
  const idle=profile ? [a?-11:-7,-35] : [-20,-32];
  const off=[Math.round(mix(idle[0],x-dx,join)),Math.round(mix(idle[1],y-dy,join))];
  return {x,y,off,lead,joined:join===1};
}

// The ordinary two-bone solver flips elbows by nearly a full arm span as a
// wrist crosses the shoulder. Here the forearm can point at the viewer. Bend
// a projected elbow outward within both bones' lengths, continuously through
// that crossing. flip belongs to the sprite sheet, not world facing.
export function gripElbow(who,dir,hand,x,y) {
  const [sx,sy]=armOf(who,dir,hand).at;
  const [a,b]=RIG[who].len, left=hand==='L', profile=dir==='side';
  const dx=(x-sx)/(a+b),dy=(y-sy)/(a+b);
  const vx=profile ? (left ? -.8 : .6) : (left ? -.96 : .96);
  const vy=profile ? (left ? .6 : .8) : .28;
  const dot=dx*vx+dy*vy;
  const radius=Math.sqrt(Math.max(0,1-dx*dx-dy*dy+dot*dot));
  const reach=.96*Math.min(a*(radius-dot),b*(radius+dot));
  return [sx+dx*a+reach*vx,sy+dy*a+reach*vy];
}
