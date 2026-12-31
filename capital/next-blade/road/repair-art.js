import { bridge, hoist, serial } from './rescue-art.js';
import { pen } from '../bell/paint.js';
import sheet from '../second-scenes/art/close.png?inline';
import atlas from '../second-scenes/art/close.json';

const metal='#abbbca',ink='#211929',steel='#546380',blue='#343d5c',glint='#faf0c9';
const copper='#d78646',gold='#ffc75d',rust='#884732',mint='#7eede1',coal='#513539';
const image=Object.assign(new Image(),{src:sheet});
const checksum=i=>Math.abs(Math.sin(i*3.71)*1870)%1;
function disc(p,x,y,d,c) {
  for(let j=-d;j<=d;j++){const a=Math.round(Math.sqrt(d*d-j*j));p.r(x-a,y+j,a*2+1,1,c);}
}
function metalBand(p,x,y,d,bright,shade) {
  disc(p,x,y,d,ink);disc(p,x,y,d-2,bright);disc(p,x,y+2,d-4,shade);
}
function mill(p,s,t) {
  const {r,bolt,line}=p;
  r(0,0,240,156,'#7cc4ca');r(0,52,240,31,'#bed9b9');
  for(let j=0;j<8;j++){
    const x=(checksum(j+20)*274+t*1.5)%275-38;
    r(x,12+j*7,28,3,'#f4e1b6');r(x+7,8+j*7,14,6,'#fff0c8');
  }
  for(let x=0;x<240;x++){
    const y=74+Math.sin(x/17)*9+checksum(x)*2;
    r(x,y,1,95,'#629370');r(x,96-y*.17,1,68,'#a8b464');
    r(x,96+Math.sin(x/30)*5,1,62,'#d6a64f');
    if(x%4===1)r(x,100+checksum(x)*11,1,9,'#ffdc72');
  }
  r(0,118,240,42,coal);r(0,120,240,3,copper);
  for(let j=0;j<33;j++)r(checksum(j)*240,122+checksum(j*5)*32,17,1,rust);
  // The mill in the distance only spins once the bearing is centered.
  for(let j=0;j<68;j++) {
    const size=10+j*.16;
    r(54-size,44+j,2*size,1,ink);
    r(56-size,44+j,2*size-4,1,'#b3784d');r(56-size,44+j,size,1,'#ebc989');
  }
  r(51,94,8,17,rust);r(54,96,4,15,ink);
  for(let j=0;j<16;j++)r(52-j,31+j,2*j+4,2,rust);
  r(37,47,34,2,ink);
  for(let j=0;j<4;j++){
    const a=.39+j*Math.PI/2+(s.won?Math.max(0,t-s.stamp)*1.72:0);
    const c=Math.cos(a),d=Math.sin(a);
    const draw=(u,v,w,color)=>line(53+c*u,53+d*u,53+c*45-d*v,53+d*45+c*v,color,w);
    for(let k=15;k<44;k++){
      line(54+c*k,54+d*k,54+c*k-d*9,54+d*k+c*9,k%6===0?rust:glint);
    }
    draw(0,0,3,ink);draw(1,0,1,copper);
    line(54+c*15-d*9,54+d*15+c*9,54+c*44-d*9,54+d*44+c*9,rust);
  }
  bolt(54,54);
  r(99,16,128,125,ink);r(102,19,122,119,coal);r(104,21,118,114,'#743f31');
  for(const x of [110,215])for(const y of [27,128])bolt(x,y);
  metalBand(p,163,78,49,metal,steel);disc(p,163,78,40,ink);
  const x=163+(s.x-50)*.33,y=78+(50-s.y)*.33;
  metalBand(p,x,y,29,s.sleeve==='copper'?gold:glint,s.sleeve==='copper'?rust:metal);
  metalBand(p,x,y,18,steel,blue);
  if(s.won){
    bolt(x,y);
    for(let i=0;i<17;i++){
      const k=(Math.max(0,t-s.stamp)*1.7+i*.39)%1;
      r(44+checksum(i)*18-k*24,111-k*25,2,2,glint);
    }
  }else{
    for(let j=-52;j<53;j+=6){
      r(163+j,78,4,1,s.round?mint:steel);
      r(163,78+j,1,4,s.round?steel:mint);
    }
    disc(p,x,y,5,ink);disc(p,x,y,3,glint);
  }
}

function brace(p,s){
  const {g,r,bolt}=p;
  const a=atlas.eileen_plate_arm,f=atlas.eileen_fist;
  r(0,0,240,156,blue);
  if(image.naturalWidth){
    g.drawImage(image,a.x,a.y,a.w,a.h,0,0,240,163);
  }
  const pivot=54, y=117;
  g.save();g.translate(pivot,y);g.rotate(.26-s.pose*1.22);
  const start=6+Math.round(s.gap*.26);
  r(-6,-8,77,17,ink);r(1,-6,62,12,'#30335b');
  r(start,-11,64-start,23,ink);r(start+1,-9,62-start,19,steel);
  r(start+2,-8,61-start,12,metal);r(start+2,-8,61-start,3,'#fff8d5');
  for(const x of [start+1,44]){r(x,-11,4,23,rust);r(x,-10,2,20,gold);}
  bolt(start+9,0);
  if(image.naturalWidth)g.drawImage(image,f.x,f.y,f.w,f.h,49,-13,40,27);
  else r(52,-9,28,18,ink);
  g.restore();
  metalBand(p,pivot,y,13,gold,steel);bolt(pivot,y);
  if(!s.won&&!s.test&&s.pose===0){
    const x=58+start;
    r(x,95,2,11,mint);r(x-3,96,8,2,mint);
    r(40,140,70,8,ink);r(42,142,66,4,rust);
    r(65,142,19,4,mint);r(42+s.gap*.65,138,2,12,glint);
  }
}

function guard(p,s,t){
  const {g,r,bolt,line,mark}=p;
  if(image.naturalWidth){
    const f=atlas.bg_table;
    g.drawImage(image,f.x,f.y,f.w,f.h,0,0,240,156);
  }else r(0,0,240,156,rust);
  // Old grip, an intact edge and three service rivets.
  r(0,72,102,22,ink);r(0,74,100,18,coal);r(0,76,98,4,rust);
  for(let i=0;i<10;i++)line(i*9,73,i*9+7,90,ink,2);
  r(78,70,14,26,ink);r(79,73,10,20,rust);r(79,73,10,6,gold);
  r(96,66,146,34,ink);r(104,68,136,28,metal);r(104,82,136,15,steel);
  r(114,68,126,3,glint);r(112,93,128,4,metal);
  mark(141,75,blue,2);
  g.save();g.translate(99,82);
  if(!s.won)g.rotate((3-s.round)*.041);
  r(-11,-57,23,115,ink);r(-8,-54,17,109,rust);r(-8,-54,10,106,copper);r(-7,-53,3,104,gold);
  for(let i=0;i<3;i++){
    const y=[-41,41,0][i];
    metalBand(p,0,y,12,lightFor(i),rust);
    if(i<s.round)bolt(0,y);
    else {disc(p,0,y,6,ink);disc(p,0,y,4,i===s.round?mint:steel);}
  }
  function lightFor(i){return i===s.round?mint:gold;}
  g.restore();
  const dt=t-s.hit;
  const struck=dt>=0&&dt<.16;
  const rivet=[-41,41,0][Math.max(0,s.round-(struck?1:0))];
  if(!s.won||struck){
    const y=82+rivet-(struck?dt*70:12);
    const x=99-Math.sin((3-s.round)*.041)*rivet+(struck?0:(s.pressure-s.target)*.84);
    line(x,y,x+36,y-22,ink,5);line(x+1,y+1,x+35,y-21,copper,2);
    r(x-12,y-7,23,16,ink);r(x-10,y-5,19,12,steel);r(x-9,y-4,17,4,metal);
  }
  if(dt>=0&&dt<.35){
    const base=82+[-41,41,0][Math.max(0,s.round-1)];
    for(let j=0;j<9;j++){
      const a=j*2.7;
      r(99+Math.cos(a)*dt*73,base+Math.sin(a)*dt*87,2,2,glint);
    }
  }
}
function rubbing(p,s,t) {
  const {r,line,mark,bolt}=p;
  r(0,0,240,156,'#211e37');
  for(let j=0;j<45;j++)r(checksum(j+5)*245,checksum(j+20)*150,12,5,ash(j));
  function ash(j){return j%4?'#393149':blue;}
  for(const x of [11,210]){
    r(x,0,19,156,ink);r(x+2,0,14,156,coal);r(x+3,0,4,156,rust);
    for(let k=0;k<3;k++){
      r(x-1,12+k*60,21,9,ink);r(x,13+k*60,19,5,steel);bolt(x+10,16+k*60);
    }
  }
  r(0,110,240,16,ink);r(0,113,240,10,rust);r(0,113,240,3,copper);
  r(28,57,185,48,ink);r(27,61,184,40,blue);r(28,65,184,5,steel);
  metalBand(p,120,79,65,metal,steel);metalBand(p,120,79,55,steel,blue);
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4;bolt(120+60*Math.cos(a),79+60*Math.sin(a));
  }
  mark(99,52,metal,6);serial(p,'317',109,95,metal);
  r(28,42,20,29,ink);r(31,44,14,25,blue);r(33,46,10,21,'#2b88b1');r(35,49,6,14,mint);
  r(37,52,2,10,glint);line(26,39,47,39,ink,4);line(36,25,36,40,ink,3);
  for(let j=0;j<8;j++)r(23+checksum(j)*30,58-(t*11+checksum(j)*40)%40,1,1,mint);
  if(!s.round)return;
  r(50,30,142,97,ink);r(52,32,138,93,'#daac6e');
  r(55,35,132,87,'#f9e5b4');r(63,29,17,5,rust);r(156,29,17,5,rust);
  for(let i=0;i<12;i++){
    const x=56+i%4*32,y=36+Math.floor(i/4)*28;
    if(!s.marked.has(i))r(x+1,y+1,30,26,'#b3c5b9');
    else{
      for(let j=0;j<56;j++)r(x+checksum(j)*28,y+checksum(j+14)*27,3,1,j%3===0?steel:coal);
      p.g.save();p.g.beginPath();p.g.rect(x,y,32,28);p.g.clip();mark(92,44,ink,8);serial(p,'317',104,98,ink,3);p.g.restore();
    }
  }
  if(s.won){
    mark(92,44,ink,8);r(100,95,40,21,'#f9e5b4');serial(p,'317',104,98,ink,3);
  }
}
export function paintRepair(canvas,step){
  const g=canvas.getContext('2d'), p=pen(g);
  g.imageSmoothingEnabled=false;
  const paint={mill,brace,repair:guard,axle:bridge,rubbing:(p,s,t)=>s.cleared?rubbing(p,s,t):hoist(p,s,t)}[step];
  return (state,t,calm)=>paint(p,calm&&step==='repair'?{...state,hit:-2}:state,calm?0:t,calm);
}
