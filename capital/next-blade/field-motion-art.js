import { hasShoulders, armorFrame, dressWalk, paintLegs, paintHelm, paintPauldrons, paintChest } from '../pixel/armor.js';
import { figure, P } from '../forge/people.js';
import { drawArm, cutter } from '../a09/kit/arm.js';
import { walkTracks } from '../pixel/motion.js';
import { samplePose, turnGuard, sheathPose, sheathLength, guardOffset } from './field-motion.js';
import { gripElbow, gripPose } from './field-grip.js';
const frame=walkTracks(P);
const dot=(g,x,y,w,h,c)=>{
  g.fillStyle=c;
  g.fillRect(Math.round(x),Math.round(y),w,h);
};
const outlines='#261622';
const backCut={
  id:'fieldBack',
  run(g,b) {
    cutter('ryan','up','R').run(g,b);
    cutter('ryan','up','L').run(g,b);
  },
};
// The authored side sprites have a long, relaxed sleeve covering the near
// apron. Restore the belt and the missing edge before drawing the grip arm.
const sideCut={
  id:'fieldSide',
  run(g,b) {
    g.save();g.translate(b.ax,b.ay);
    g.clearRect(0,-63,15,22);
    g.clearRect(0,-51,25,23);
    g.clearRect(8,-32,9,7);
    dot(g,-1,-64,10,31,outlines);
    dot(g,-1,-63,8,29,'#64311f');
    dot(g,1,-62,4,26,'#8f4d2b');
    dot(g,1,-60,4,13,'#b37143');
    dot(g,-2,-47,12,6,outlines);
    dot(g,-2,-46,10,3,'#773c27');
    dot(g,-2,-46,8,1,'#b06840');
    dot(g,3,-47,2,5,'#c79959');
    dot(g,-2,-41,11,14,outlines);
    dot(g,-3,-41,10,11,'#512636');
    dot(g,-2,-42,7,10,'#673322');
    dot(g,-2,-41,5,1,'#895433');
    // A short sling ties the mouth of the scabbard to the apron belt.
    dot(g,3,-47,8,7,outlines);dot(g,4,-46,6,5,'#814728');
    dot(g,4,-46,6,1,'#cb7f42');dot(g,6,-44,2,2,'#f8ce7f');
    g.restore();
  },
};
let tool;
function pick() {
  if(tool) return tool;
  const c=document.createElement('canvas'); c.width=94;c.height=64;
  const g=c.getContext('2d');
  for(const [x,y,w,h,col] of [[2,28,80,9,outlines],[3,29,78,7,'#69341e'],[12,29,67,4,'#c18548'],[15,29,57,1,'#ffe19a']])dot(g,x,y,w,h,col);
  for(let j=0;j<8;j++)dot(g,4+j*4,29,2,6,'#372037');
  for(let j=-30;j<=30;j++) {
    const x=76-j*j/45,w=9-Math.floor(Math.abs(j)*.28);
    dot(g,x-w,32+j,2*w+2,1,outlines);
    dot(g,x-w+2,32+j,Math.max(1,w*2-2),1,'#4a4c66');
    dot(g,x,32+j,w,1,'#919bb1');
    dot(g,x+w-1,32+j,1,1,'#e7f3f2');
  }
  dot(g,69,25,15,14,outlines);dot(g,70,26,13,12,'#985931');
  dot(g,71,26,11,3,'#ffd379');dot(g,73,29,7,7,outlines);dot(g,74,30,5,4,'#a7adb8');
  tool={canvas:c,main:{x:26,y:32},off:{x:10,y:32},tip:{x:79,y:32},two:true};
  return tool;
}
function slice(g,c,top,bottom,dx=0,dy=0) {
  const y=Math.max(0,top+c.ay), h=Math.min(c.h,bottom+c.ay)-y;
  if(h>0)g.drawImage(c.c,0,y,c.w,h,-c.ax+dx,y-c.ay+dy,c.w,h);
}
function shimmer(g,rig,p,lead) {
  if(!p.arc) return;
  const {tip,main}=rig, span=(tip.x-main.x-lead)*p.length;
  g.save();
  const amount=Math.abs(p.arc);
  const blue=rig.two?'#ffd36f':'#70e3df';
  for(let i=20;i>=0;i--) {
    const k=1-i/21, a=p.angle-p.arc*(i/18), len=span*(.87+.11*k);
    g.globalAlpha=amount*k*.72;
    dot(g,Math.cos(a)*len,Math.sin(a)*len,2+Math.floor(k*3),3,blue);
    if(k>.24)dot(g,Math.cos(a)*(len+3),Math.sin(a)*(len+3),3,2,'#fffee0');
  }
  g.restore();
}
function blade(g,r,p,lead) {
  shimmer(g,r,p,lead);
  g.rotate(p.angle);g.scale(p.length, Math.min(.95,p.length+.16));
  g.translate(-lead,0);
  if(p.bladeScale===1 && p.stopAt===null) {
    g.drawImage(r.canvas,-r.main.x,-r.main.y);
    return;
  }
  const cut=r.main.x+p.collar, h=r.canvas.height;
  const end=p.stopAt===null ? r.canvas.width : r.main.x+p.stopAt;
  g.drawImage(r.canvas,0,0,cut,h,-r.main.x,-r.main.y,cut,h);
  if(end>cut)g.drawImage(r.canvas,cut,0,end-cut,h,p.collar,-r.main.y,(end-cut)*p.bladeScale,h);
}
function glove(g,x,y,angle) {
  g.save();g.translate(x,y);g.rotate(angle);
  dot(g,-4,-4,8,8,outlines);
  dot(g,-5,-2,10,5,outlines);
  dot(g,-3,-3,6,6,'#69341e');
  dot(g,-3,-3,5,2,'#98592b');
  dot(g,-2,-3,3,1,'#da934d');
  for(let i=-2;i<=2;i+=2)dot(g,i,0,1,3,'#432016');
  dot(g,2,-2,2,3,'#b9723c');
  g.restore();
}
function arm(g,who,dir,x,y,hand,hold,shoulder) {
  const flip=dir==='side';
  // The pauldron sits on top of the sleeve but under anything held. The
  // hand rig restores the knuckles after the hilt, including during recoil.
  const anchor=shoulder&&g.getTransform();
  const grip=(hold||shoulder)?ctx=>{
    if(shoulder){
      ctx.save();ctx.setTransform(anchor);shoulder();ctx.restore();
    }
    if(hold){if(flip)ctx.scale(-1,1);hold(ctx);}
  }:null;
  const tx=flip?-x:x, joint=gripElbow(who,dir,hand,tx,y);
  return drawArm(g,who,dir,0,0,{side:hand,flip,hand:[tx,y],joint,hold:grip});
}
function sparks(g,x,y,k,ore,hurt=false) {
  if(k<=0) return;
  g.save(); g.translate(x,y);
  g.globalAlpha=Math.min(1,k*1.65);
  const colors=hurt?['#ff7049','#ffa76a']:ore?['#82d5ea','#c1eeff']:['#fcab4a','#ffeb90'];
  for(let j=0;j<9;j++) {
    const a=j*2.4, len=(1-k)*(16+(j*7)%18)+3;
    const dx=len*Math.cos(a),dy=len*Math.sin(a)*.7+(ore?8:0)*(1-k)**2;
    dot(g,dx,dy,2+j%2,2+j%3,colors[j%2]);
    dot(g,dx*.8,dy*.8,2,2,'#fff6cd');
  }
  if(k>.54) {
    dot(g,-10,-1,21,2,colors[1]);dot(g,-1,-14,2,29,colors[0]);
    dot(g,-3,-3,7,7,'#fff6dd');
  }
  g.restore();
}
export function paintSmith(g,who,m,rig,scale,armor=0) {
  const held=m.action?.pick?pick():rig;
  const p=samplePose(m,held);
  const view=turnGuard(m,p);
  const {action:a,dir,side,t,walking,phase,calm}=view;
  const draw=!!(a || held && m.draw>.01);
  const profile=dir==='side', up=dir==='up';
  const base=who+'_'+dir;
  const stride=frame(who,{dir,walking,phase});
  const blink=!calm && !a && !m.turn && t%4.2<.1;
  g.save();g.scale(side,1);
  const back=()=>{
    if(!rig)return;
    const [sx,sy,axis]=sheathPose(dir);
    g.save();g.translate(sx+(draw?p.lean:0),sy+(draw?Math.min(8,p.bend):0));
    g.rotate(axis);
    const collar=guardOffset(rig);
    const rim=Math.round(collar*.62);
    const len=sheathLength(rig,dir);
    g.translate(rim-7,0);
    dot(g,0,-5,12,11,outlines);dot(g,1,-4,10,9,'#79452e');
    dot(g,3,-4,2,9,'#e6b359');dot(g,4,-4,1,3,'#fff2c3');
    dot(g,7,-5,len-5,11,outlines); dot(g,8,-4,len-8,8,'#502d30');
    dot(g,9,-4,len-11,2,'#9c5833');dot(g,8,-5,4,10,'#efb15e');
    dot(g,len-7,-4,4,9,'#d99755');
    for(let i=16;i<len-12;i+=5) dot(g,i,2,3,1,'#ad6646');
    dot(g,12,-3,1,7,'#642c21');
    dot(g,len-7,-4,3,2,'#ffefb5');
    if (!draw || a?.pick) {
      g.translate(7-rim,0);
      const grip=rig.main.x+collar;
      g.scale(.62,.78);g.drawImage(rig.canvas,0,0,grip,rig.canvas.height,-rig.main.x,-rig.main.y,grip,rig.canvas.height);
    }
    g.restore();
  };
  if(!up) back();
  if(!draw) {
    figure.draw(g,stride||base,0,0,{flip:profile,calm,t,walking,face:p.face,head:[p.lean,p.bend]});
    if(armor)dressWalk(g,armor,who,dir,armorFrame(stride||base),profile,{t,calm,head:[p.lean,p.bend],mine:m.mine,rain:m.rain});
    if(up)back();
  } else {
    const body=figure.cell(base,blink?{...p.face,eyes:'shut'}:p.face,!profile&&!up?'rl':null,profile?sideCut:up?backCut:null);
    const grounded=stride || (profile && a ? base+(a.combo===1?'6':'0') : base);
    const legs=figure.cell(grounded);
    const cut=-26;
    const {x,y,off:h2,lead,joined}=gripPose(who,view,held,p);
    const scales=hasShoulders(armor)?[x,y,h2[1]]:null;
    const cap=sign=>()=>paintPauldrons(g,armor,dir,12,scales,sign);
    const left=()=>arm(g,who,dir,h2[0],h2[1],'L',null,!profile&&!up&&scales?cap(-1):null);
    const right=()=>arm(g,who,dir,x,y,'R',held?ctx=>blade(ctx,held,p,lead):null,!up&&scales?cap(1):null);
    g.save();
    if(profile)g.scale(-1,1);
    // The edge of a lowered glove on walking frames may overlap the
    // leg section. Only let the trousers through the top of this mask.
    g.beginPath();
    g.rect(-15,-38,30,20);
    g.rect(-legs.ax,-18,legs.w,30);
    g.clip();
    slice(g,legs,cut+Math.min(p.bend,0)-2,12);
    g.restore();
    if(armor){
      g.save();if(profile)g.scale(-1,1);
      paintLegs(g,armor,dir,armorFrame(grounded));g.restore();
    }
    g.save();g.translate(p.lean,p.bend);
    if(profile||up)left();
    if(up)right();
    g.save();
    if(profile)g.scale(-1,1);
    slice(g,body,-150,cut+1);
    paintChest(g,armor,dir,true);
    paintHelm(g,armor,dir,who,m);
    g.restore();
    if(up&&scales)paintPauldrons(g,armor,dir,12,scales);
    if(!up)right();
    if(!profile&&!up)left();
    if(!up && joined) {
      // Fingers curl over the rear grip, under the leading glove.
      glove(g,...h2,p.angle);
      glove(g,x,y,p.angle);
    }
    g.restore();
    if(up)back();
    if(a && p.contact) {
      // Sparks stay at the place of contact while the blade follows through.
      const hit=samplePose({...m,progress:p.impact},held);
      const hand=gripPose(who,m,held,hit);
      const reach=held ? (held.tip.x-held.main.x-hand.lead)*hit.length : 7;
      const offset=held ? (held.tip.y-held.main.y)*Math.min(.95,hit.length+.16) : 0;
      const dx=Math.cos(hit.angle),dy=Math.sin(hit.angle);
      const atX=hit.lean+hand.x-dy*offset,atY=hit.bend+hand.y+dx*offset;
      const along=(Math.abs(a.dx)/scale-atX)*dx+(a.dy/scale-21-atY)*dy;
      const at=held&&!a.pick?Math.max(reach*.56,Math.min(reach,along)):reach;
      sparks(g,atX+at*dx,atY+at*dy,p.contact,a.pick);
    }
  }
  if (!calm && m.recoil>.15) sparks(g,-12,-49,m.recoil,false,true);
  g.restore();
}
