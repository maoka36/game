import { gear, counterweight, wedge, matched } from './rescue.js';
import { swordRig } from '../../pixel/pixel-sword.js';
import { pen } from '../bell/paint.js';

const ink='#1b1426',coal='#3f2c3f',iron='#435071',steel='#839bb0',silver='#c7e0df';
const beam='#582e31',oak='#94472e',cedar='#bc6939',light='#ffbe65',paper='#fff0b0';
const sea='#286489',blue='#358ec0',mint='#77ecdc',rust='#cd452e';
const noise=i=>Math.abs(Math.sin(i*16.23)*435.98)%1;
const round=Math.round;
function oval({r},x,y,rx,ry,c){
  for(let i=-ry;i<=ry;i++){
    const w=round(rx*Math.sqrt(1-i*i/(ry*ry)));
    r(x-w,y+i,2*w+1,1,c);
  }
}
function disk(p,x,y,n,c){oval(p,x,y,n,n,c);}
export function timber({r,line},x,y,w,h){
  r(x,y,w,h,ink);r(x+1,y+1,w-2,h-3,beam);
  r(x+2,y+1,w-4,h-5,oak);
  if(w>h){
    r(x+1,y+1,w-2,2,cedar);
    for(let i=2;i<w-10;i+=12)r(x+i,y+3+noise(i+y)*(h-6),3+noise(i)*7,1,beam);
  } else {
    r(x+2,y+1,3,h-4,cedar);
    for(let i=3;i<h-9;i+=11)line(x+5,y+i,x+4,y+i+7,beam);
  }
}
function cable({line,r},x,y,u,v,c,lit){
  line(x-1,y-1,u-1,v-1,ink,7);
  line(x,y,u,v,c,5);
  const n=round(Math.hypot(u-x,v-y)/5);
  for(let j=0;j<n;j++)r(x+(u-x)*j/n,y+(v-y)*j/n,3,2,lit);
}
export function wheel(p,x,y,n,a,metal){
  const {line,bolt,r}=p;
  disk(p,x,y,n,ink);disk(p,x,y,n-2,metal?steel:light);
  disk(p,x,y,n-5,metal?iron:oak);disk(p,x,y,n-8,ink);disk(p,x,y,n-10,coal);
  for(let j=0;j<8;j++){
    const u=Math.cos(a+j*Math.PI/4),v=Math.sin(a+j*Math.PI/4);
    const dx=u*(n-8),dy=v*(n-8);
    line(x-4,y-4,x-4+dx,y-4+dy,ink,8);
    line(x-3,y-3,x-3+dx,y-3+dy,metal?iron:oak,6);
    line(x-3,y-3,x-3+dx,y-3+dy,metal?steel:cedar,2);
    if(metal)r(x+(n+1)*u-3,y+(n+1)*v-3,7,7,iron);
    bolt(x+(n-5)*u,y+(n-5)*v);
  }
  disk(p,x,y,14,ink);disk(p,x,y,12,steel);disk(p,x,y+1,10,iron);
  disk(p,x,y,7,ink);disk(p,x,y-1,5,silver);
  bolt(x,y);
}
export function sack(p,x,y) {
  oval(p,x,y,21,18,ink);oval(p,x,y,19,16,'#ba7341');
  oval(p,x-3,y-3,16,13,'#e0a760');oval(p,x-5,y-6,12,9,'#f8d98e');
  const {r,line}=p;
  r(x-6,y-21,15,7,beam);r(x-4,y-21,11,5,light);
  r(x-7,y-16,16,3,sea);r(x-6,y-16,13,1,mint);
  for(let j=-1;j<2;j++)line(x+j*3,y-12,x+j*7,y-7,cedar);
  for(let j=0;j<4;j++)r(x+12,y-5+j*4,3,1,beam);
}
export function river(p){
  const {r,line,bolt}=p;
  r(0,0,240,45,'#dbbc89');
  for(let k=0;k<3;k++)for(let i=0;i<240;i++) {
    const y=10+k*8+Math.sin(i/17+k*3)*6+noise(i+k)*5;
    r(i,y,1,48-y,['#ac8864','#738259','#346554'][k]);
  }
  r(0,44,240,48,sea);
  for(let j=0;j<4;j++){
    const x=149+j*35;
    r(x,16,18,57,ink);r(x+1,16,15,53,'#72616b');r(x+2,18,4,51,'#a58972');
    for(let k=0;k<5;k++)r(x+1,17+k*10,14,1,coal);
    r(x-3,10,24,9,ink);r(x-2,11,22,6,'#856e65');
  }
  line(187,32,239,32,ink,9);line(187,32,239,32,'#ab8769',5);
  for(let i=0;i<5;i++){
    const y=73+i*17;
    timber(p,0,y,240,17);
    for(let j=0;j<3;j++) {
      const x=(i*29+j*94)%242;
      r(x,y,2,16,ink);bolt(x+6,y+9);
    }
  }
}
function marker({r},x,y,c) {
  for(const i of [-1,1])for(const j of [-1,1]){
    r(x+i*14-1,y+j*14-1,3,3,ink);
    r(x+i*14,y+j*14,1,-j*6,c);
    r(x+i*14,y+j*14,-i*6,1,c);
  }
}
export function bridge(p,s,t,calm){
  const {r,line,bolt,g}=p;
  river(p);
  for(let j=0;j<15;j++)r((noise(j)*230+t*10)%248,46+noise(j+31)*25,5+j%7,1,j%3?blue:mint);
  // First the edge reaches the rope, then the cart rolls away. The wheel
  // cannot rotate before contact and the chock stays put until the cut.
  const dt=calm?2:t-s.stamp+(s.team?0:.19);
  const cut=s.won&&dt>=.19;
  const rolling=cut?Math.min(1,(dt-.19)*1.52):0;
  const chocked=s.locked;
  const x=round(89-rolling*41+(chocked?0:Math.sin(t*2)*2));
  g.save();g.translate(x-89,0);
  for(let i=0;i<3;i++)sack(p,35+48*i,24);
  sack(p,123,6);sack(p,156,25);
  for(let j=0;j<3;j++)timber(p,-8,35+j*13,211,13);
  for(const u of [16,159,191]){
    r(u,30,9,44,ink);r(u+1,30,6,42,iron);r(u+1,30,2,40,steel);bolt(u+4,36);bolt(u+4,68);
  }
  timber(p,8,72,162,16);
  cable(p,166,-5,185,76,sea,mint);
  wheel(p,89,82,53,.18-rolling*.9,false);
  r(88,75,69,16,ink);r(90,76,65,11,iron);r(92,77,63,3,steel);
  bolt(89,82);
  if(!cut){
    cable(p,137,72,149,92,oak,light);
    cable(p,145,73,136,90,oak,light);
    cable(p,146,88,190,128,oak,light);
    cable(p,155,89,189,126,oak,light);
  }else{
    cable(p,145,74,141,95,oak,light);
  }
  g.restore();
  if(!cut){
    const u=round(58+s.position);
    for(let j=0;j<18;j++){
      r(u-j,115+j,j+12,1,ink);
      if(j>1)r(u-j+3,115+j,j+7,1,j<16?steel:iron);
      if(j>3&&j<13)r(u-j+4,115+j,4,1,silver);
    }
    if(!chocked){
      const c=matched(wedge,s.position)?paper:mint;
      for(let j=0;j<8;j++)r(110+4*j,136,3,2,c);
      r(124,134,2,9,c);r(121,140,8,2,c);
    }else if(!s.won){
      marker(p,146,92,light);marker(p,185,51,mint);
    }
  }else{
    const drop=Math.min(1,(dt-.19)*5);
    cable(p,148+20*drop,92+32*drop,195+22*drop,128+17*drop,oak,light);
  }
  if(s.won&&s.team){
    const blade=swordRig(s.team.blade);
    const a=Math.min(1,dt/.36),y=round(61+25*a);
    g.save();
    g.translate(213,y);
    g.rotate(3.42-1.04*a);
    g.drawImage(blade.canvas,-blade.main.x,-blade.main.y);
    g.restore();
    const coat=s.team.role==='lea'?sea:s.team.role==='bran'?oak:iron;
    r(215,y-7,27,17,ink);r(216,y-5,25,12,coat);
    r(216,y-4,25,3,steel);r(218,y-8,10,17,ink);r(219,y-6,7,13,steel);
    r(204,y-7,16,15,ink);r(205,y-5,14,11,beam);
    for(let i=0;i<4;i++){r(206+3*i,y-5,2,7,cedar);r(206+3*i,y-5,2,2,light);}
    if(dt>=.19&&dt<.39)for(let j=0;j<8;j++){
      const d=(dt-.19)*5;
      r(146+Math.sin(j*2.4)*30*d,92+Math.cos(j*2.4)*21*d,2,3,paper);
    }
  }
}

export function lamp(p,x,y,c) {
  const {r}=p;
  r(x-6,y-10,13,20,ink);
  r(x-4,y-7,9,12,c);
  r(x-2,y-5,4,9,paper);
  r(x-8,y-11,17,4,ink);r(x-6,y-11,13,2,cedar);
  r(x-3,y-16,7,5,ink);r(x-1,y-15,3,4,light);
}
export function mine(p){
  const {r,line,bolt}=p;
  r(0,0,240,156,'#141127');
  for(let i=0;i<120;i++){
    const x=noise(i*7)*242,y=noise(i+30)*155;
    r(x,y,4+noise(i)*22,4+noise(i+128)*7,i%4?'#231d35':'#392a3e');
  }
  for(const u of [3,116,221])timber(p,u,-2,16,169);
  line(118,55,155,12,ink,10);line(118,55,155,12,oak,6);
  line(188,10,221,51,ink,10);line(188,10,221,51,oak,6);
  timber(p,0,-3,240,17);timber(p,0,110,127,17);
  for(const x of [11,124,231])for(const y of [5,55,118])bolt(x,y);
  for(const x of [139,211]){
    r(x,14,6,146,ink);r(x+1,14,3,146,iron);r(x+2,14,1,146,steel);
  }
  r(145,37,67,5,coal);
  for(let j=0;j<6;j++)r(152+9*j,38,4,1,steel);
  for(let j=0;j<3;j++) {
    timber(p,-6,127+j*10,143,10);
    timber(p,219,127+j*10,37,10);
  }
  lamp(p,20,30,mint);
}
function lift(p,y,t) {
  const {r,line,bolt}=p;
  cable(p,174,-4,174,y-28,beam,cedar);
  line(174,y-27,145,y-7,ink,4);line(176,y-27,207,y-7,ink,4);
  line(174,y-28,145,y-8,steel);line(176,y-28,207,y-8,steel);
  r(143,y-7,68,7,ink);r(145,y-6,64,2,steel);
  r(149,y,55,38,'#2d293e');
  // A worker holds the same blue lamp that blinked from below.
  for(const x of [154,191]){
    r(x-4,y+6,14,20,ink);r(x-3,y+8,12,17,'#925045');
    r(x-3,y+1,13,10,ink);r(x-2,y+4,11,6,'#e19b64');
    r(x-4,y,15,5,ink);r(x-3,y+1,13,4,light);r(x-5,y+4,17,2,oak);
    r(x+1,y+6,2,2,ink);r(x+5,y+6,2,2,ink);
  }
  lamp(p,174,y+17+Math.sin(t*3),mint);
  for(const x of [144,205])r(x,y-6,5,45,steel);
  for(let i=0;i<3;i++)timber(p,142,y+23+i*7,70,7);
  for(const x of [147,205]){r(x-2,y+22,5,20,iron);bolt(x,y+29);}
  for(let i=0;i<6;i++)r(154+7*i,y+25,5,2,blue);
}
export function hoist(p,s,t){
  const {r,line,bolt}=p;
  mine(p);
  for(let j=0;j<15;j++)r(140+noise(j)*76,(noise(j+11)*156+t*9)%156,1,2,steel);
  const amount=s.visual;
  lift(p,round(132-66*amount),t);
  const a=amount*Math.PI*2-.6;
  wheel(p,gear.x,gear.y,gear.radius,a,true);
  const x=gear.x+round(Math.cos(a)*34),y=gear.y+round(Math.sin(a)*34);
  line(72,64,x,y,ink,7);line(73,65,x,y,cedar,4);
  disk(p,x+3,y+3,8,ink);disk(p,x+3,y+3,6,light);disk(p,x+2,y+1,3,paper);
  if(!s.locked){
    const target=counterweight(s.sleeve);
    r(18,122,101,18,ink);r(20,127,96,7,iron);
    r(18+target-6,124,13,12,mint);
    r(17+s.anchor,119,4,22,paper);r(13+s.anchor,119,12,3,light);
    for(let j=0;j<=100;j+=10)r(18+j,138,1,3,silver);
    for(let j=0;j<4;j++){
      r(158+j*10,54,7,2,j<(s.sleeve==='mithril'?2:4)?light:iron);
    }
  }else{
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      r(71+Math.sin(a)*47,65-Math.cos(a)*47,3,4,i<Math.ceil(amount*12)?mint:steel);
    }
    r(18,120,103,9,ink);r(20,122,99*amount,5,mint);
    if(amount===1)lamp(p,213,109,light);
  }
}

// Keep the machinery reusable in notebook illustrations and the 240×156 view.
export function rescueInsert(g,kind,t,calm) {
  g.save();g.translate(0,kind==='axle'?-37:-47);
  const p=pen(g);
  if(kind==='axle')bridge(p,{locked:true,won:true,stamp:0},calm?1:Math.min(t,1),calm);
  else hoist(p,{locked:true,visual:1},t);
  g.restore();
}

const glyphs={
  '1':['010','110','010','010','111'], '2':['111','001','111','100','111'],
  '3':['111','001','111','001','111'], '4':['101','101','111','001','001'],
  '7':['111','001','010','010','010'], '·':['000','000','010','000','000'],
};
export function serial({r},text,x,y,c,z=2) {
  for(const n of text){
    glyphs[n].forEach((row,j)=>[...row].forEach((v,i)=>{if(v==='1')r(x+i*z,y+j*z,z,z,c);}));
    x+=4*z;
  }
}
export function token(p,t) {
  const {r,line,mark}=p;
  for(let i=0;i<6;i++)timber(p,0,i*16,240,16);
  for(let j=0;j<12;j++) {
    const x=12+j*4,y=24+noise(j)*36;
    line(x,y,x+33,y+36,cedar);
    for(let i=0;i<6;i++)line(x+2*i,y+2*i,x+2*i+6,y+2*i+(i%2?2:10),light,2);
  }
  oval(p,131,54,55,30,ink);
  disk(p,122,45,43,ink);disk(p,122,45,41,beam);disk(p,122,43,40,light);
  disk(p,122,44,37,oak);disk(p,122,44,34,beam);disk(p,122,44,33,cedar);
  for(let j=0;j<20;j++){
    const a=j*Math.PI/10;
    r(121+Math.cos(a)*36,43+Math.sin(a)*36,2,2,j%5?light:paper);
  }
  mark(108,22,light,4);mark(107,21,beam,4);
  serial(p,'24·317',101,55,light);serial(p,'24·317',100,54,ink);
  line(148,10,192,47,ink,6);line(149,11,193,48,sea,4);line(150,11,194,48,blue,2);
  const f=round((Math.sin(t*3)+1)*2);
  r(152-f,17,2*f+1,1,paper);r(152,17-f,1,2*f+1,paper);
}
