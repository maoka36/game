// Copper and midnight blue, drawn on the same 240×156 grid in each room.
import { MARK } from '../../forge/sword.js';
const ink = '#241728', brass = '#e9a457', light = '#ffe6a1', red = '#a75439';
const ash = '#55465b', silver = '#adcbcf', cyan = '#68cfcb', slate = '#526175';
const hash = n => Math.abs(Math.sin(19.43 * n + 1.53) * 713.25) % 1;
const round = Math.round;
export function pen(g) {
  const r = (x,y,w,h,c) => { g.fillStyle = c; g.fillRect(round(x), round(y), round(w), round(h)); };
  const line = (x,y,u,v,c,w=1) => {
    const d = Math.max(Math.abs(u-x), Math.abs(v-y), 1);
    for (let k=0;k<=d;k++) r(x+(u-x)*k/d, y+(v-y)*k/d, w,w,c);
  };
  const bolt = (x,y) => { r(x-3,y-2,7,5,ink); r(x-2,y-3,5,7,ink); r(x-2,y-2,4,4,brass); r(x-1,y-2,3,1,light); r(x-1,y,3,2,red); };
  const mark = (x,y,c,z=1) => MARK.forEach((row,j) => [...row].forEach((v,i) => {
    if(v!=='.') r(x+i*z,y+j*z,z,z,c);
  }));
  return { g,r,line,bolt,mark };
}

export function mountains({r,line}, camp) {
  const sky = camp ? ['#282139','#49344f','#75465e','#bc5a51','#ea8457','#ffd27e'] : ['#121733','#202752','#313d6b','#43547d','#537595','#749aad'];
  for(let i=0;i<6;i++) r(0,16*i,240,18,sky[i]);
  for(let i=0;i<86;i++) {
    const x = hash(i)*242, y = hash(i+101)*74;
    if(i%19===0) { r(x-1,y,3,1,'#f4b664'); r(x,y-1,1,3,'#f4b664'); }
    r(x,y,1,1,i%3===0?light:silver);
  }
  if(!camp) {
    for(let i=-10;i<=10;i++) { const w = Math.floor(Math.sqrt(114-i*i)); r(172-w,23+i,2*w,1,'#fff1c4'); }
    for(let i=-8;i<9;i++) { const w = Math.floor(Math.sqrt(76-i*i)); r(169-w,20+i,2*w,1,'#313d6b'); }
  }
  for(let i=0;i<18;i++) {
    const x = hash(i+21)*245,y=hash(i+90)*40 + 31;
    r(x-8,y,20,1,sky[3]);r(x,y-2,12,2,sky[3]);r(x+12,y+1,8,1,sky[4]);
  }
  for (let i=0;i<3;i++) {
    for(let x=0;x<240;x++) {
      const z= Math.abs((x+i*31)%78-39);
      const y=round(38+z*.91+Math.sin(.13*x+i)*6+18*i+hash(x)*2);
      r(x,y,1,156-y,[ash,'#382e49','#241e36'][i]);
      if (z<14 && i<2 && (x+i*31)%78<40) r(x,y,1,round((14-z)*.88+hash(x)*5), i ? slate : '#887485');
      if (camp && x%36<3 && i===2) line(x,y+16,x+9,y+42,'#b54a37',2);
    }
  }
  if(camp){
    r(0,125,240,31,'#bc4738');
    for(let i=0;i<72;i++) r(hash(i+45)*234,126+hash(i)*31,hash(i+18)*19,1,i%2?brass:'#ec703e');
  }
}

function beam({r,bolt},x,w,y,h) {
  r(x,y,w,h,ink);r(x+2,y+1,w-4,h-2,'#693832');r(x+3,y+1,3,h-2,'#ba6b40');
  for(let i=0;i<h-5;i+=17) r(x+w-6,y+i+2,2,6,'#452633');
  for(const f of [y+4,y+h-6]) { r(x-1,f-2,w+2,6,ink);r(x,f-1,w,4,slate);bolt(x+w/2,f+1); }
}

function outpost(p) {
  const {r,line}=p;
  mountains(p,false);
  // Wire and distant lamp posts. The echo comes back along these.
  for(const [x,y] of [[145,86],[179,77],[213,68]]) {
    r(x-1,y,4,151-y,ink); r(x-5,y,12,3,ink);r(x-8,y-4,17,5,ink);
    line(x-3,y+10,x+8,y,ink,2);line(x+6,y+3,x+32,y+4,ink);
  }
  for(let i=0;i<4;i++) {
    const x = 103+i*39, y=104+hash(i)*12;
    r(x,y,27,37,'#452738');r(x-3,y-3,33,5,ink);
    for(let j=0;j<4;j++) r(x+4+j*6,y+4,3,5,brass);
  }
  for(let i=0;i<4;i++) {
    const y=130+i*7;
    r(0,y,240,7,ink);r(0,y,240,5,'#583336');r(0,y,240,1,'#9b5945');
    for(let j=0;j<15;j++) r(hash(i*15+j)*236,y+2,4,1,'#7e4935');
  }
  beam(p,11,17,9,133);beam(p,113,17,9,133);
  line(26,52,53,25,'#301825',9);line(97,26,116,46,'#301825',9);
  r(3,5,136,20,ink);r(5,7,132,13,'#833f31');r(5,7,132,3,'#c47643');
  for(let j=0;j<10;j++)r(8+hash(j+13)*110,11+hash(j)*8,11,1,'#61312e');
  for(const x of [17,120]) p.bolt(x,14);
  for(let j=0;j<3;j++) {r(67,24+j*6,10,8,ink);r(69,25+j*6,5,6,slate);r(70,25+j*6,2,2,silver);}
}

function signal(p,s,t,hit) {
  const {r,mark,line}=p;
  const visible = s.phase==='answer' ? Math.min(3,Math.floor((t-s.started)/0.32)+1) : s.phase==='win'?3:s.beats;
  [[145,86],[179,77],[213,68]].forEach(([x,y],i)=>{
    const lit = s.phase==='answer'? i>=3-visible : i<visible;
    r(x-5,y-14,12,13,ink);r(x-7,y-15,16,3,ink);r(x-4,y-17,10,2,ink);r(x-1,y-19,4,2,brass);
    r(x-3,y-12,8,9,lit?brass:'#412f3e');
    if(lit){r(x-2,y-11,5,7,light); r(x-1,y-10,2,4,'#fffdea');}
  });
  const dx=hit ? Math.round(Math.sin(hit*11)*hit*3) : 0;
  const x=72+dx;
  // Bell body with bronze glints, rolled lip and dark patina.
  for(let j=0;j<55;j++){
    const w=j<9 ? 10+j*2 : j<42?28+Math.floor((j-9)/8):32+Math.floor((j-42)*0.7);
    const y=42+j;
    r(x-w,y,w*2,1,ink);r(x-w+2,y,w*2-4,1,'#703331');r(x-w+3,y,round(w*1.49),1,'#af5e37');
    r(x-w+6,y,round(w*.48),1,'#efab4b');r(x-w+9,y,3,1,j%19<16?light:brass);
    r(x+w-8,y,2,1,'#96513a');
  }
  for(const [y,w] of [[53,29],[58,30],[83,34],[92,41],[97,43]]){
    r(x-w,y,2*w,4,ink); r(x-w+2,y,2*w-4,2,brass); r(x-w+9,y,12,2,light);
  }
  mark(x-7,66,light,2);
  const offset = s.phase==='tune' ? (s.tune-50)*.55 : s.phase==='supplies'? -18:0;
  const a=x+offset+hit*12;
  line(x-2,101,a-2,117,ink,5);line(x-1,101,a-1,117,silver,2);
  r(a-7,114,14,10,ink);r(a-5,113,10,12,ink);r(a-5,115,10,7,red);r(a-3,115,6,3,light);
  r(x-4,130,9,2,cyan);r(x-2,127,5,3,cyan);
  if(hit)for(const side of [-1,1]) for(let i=0;i<3;i++) {
    const h=16*(1-hit)+i*3;line(x+side*(39+h),73-i*6,x+side*(45+h),73-i*10,light,1);
  }
  if(s.selected?.includes('brace')){line(20,127,44,138,ink,6);line(20,127,44,138,slate,3);}
}

function ravine(p) {
  const {r,line,bolt}=p;
  mountains(p,true);
  line(12,40,223,10,ink,3);line(12,40,223,10,silver);
  line(12,44,223,14,ink,2);
  beam(p,10,11,22,124);beam(p,218,11,3,132);
  for(const [x,y] of [[16,42],[223,13]]){ r(x-6,y-6,13,12,ink);bolt(x,y); }
  r(0,127,166,30,ink);r(169,133,27,23,ink);r(198,140,36,16,ink);
  r(13,125,149,3,'#905251'); r(26,130,48,2,'#603548');
  // Cooler stand, heat fins, cap and cast-iron body.
  r(49,68,44,56,ink);r(51,70,40,52,slate);r(58,73,7,49,'#719197');
  for(let i=0;i<6;i++) { r(44,73+i*8,54,5,ink);r(47,73+i*8,48,2,brass); }
  r(60,45,21,24,ink);r(62,48,17,18,red);r(64,50,4,15,brass);
  r(37,119,67,9,ink);r(39,120,63,4,slate);
  r(96,91,70,13,ink);r(96,93,70,8,'#853b38');r(98,94,66,2,brass);
  r(159,91,14,33,ink);r(161,93,10,31,red);
  for(const x of [114,146]){r(x,89,7,17,ink);r(x+1,91,4,13,slate);}
}

function pump(p,s,t,hit) {
  const {r,line,bolt,mark}=p;
  const a=s.handle;
  const bx=123+Math.cos((a-.5)*1.3)*4, by=54+a*39;
  line(68,47,bx,by,ink,7);line(69,48,bx,by,brass,3);
  r(bx,by-1,16,10,ink);r(bx+2,by+1,12,6,red);r(bx+2,by+1,12,2,light);bolt(71,51);
  r(28,76,11,40,ink);r(30,78,7,36,'#914232');
  const flow= Math.min(s.strokes/4,1);
  r(30,114-flow*36,7,flow*36,cyan);
  if(flow>0){
    r(96,93,69*flow,6,cyan);
    for(let j=0;j<4;j++)r(96+(t*42+j*17)%(65*flow),94,2,2,'#eef6d7');
  }
  if(flow===1) r(161,93,10,31,cyan);
  for(let i=0;i<8;i++) {
    const y=(t*18+hash(i)*31)%31;
    r(159+Math.sin(i*12+y*.09)*7,90-y,2,2,flow===1?silver:brass);
  }
  const ride=s.phase==='ride' ? Math.min(1,(t-s.started)/1.6):s.phase==='win'?1:0;
  const x=194-145*ride, y=round(40-(x-12)*30/211);
  if(s.phase==='pin'){
    r(212,90,4,31,ink);r(206,102,16,7,brass);r(198,105,8,2,light);
    bolt(214,105);
  }
  if(ride>0) line(21,54,218,21,cyan,2);
  r(x-6,y-2,14,7,ink);bolt(x,y+1);
  for(const side of [-1,1])line(x,y+4,x+side*14,y+17,ink,2);
  r(x-17,y+16,35,24,ink);r(x-15,y+18,31,20,red);
  for(const j of [0,14]) r(x-16,y+18+j,33,3,brass);
  mark(x-3,y+24,light);
}

function forge({r,line,bolt}) {
  r(0,0,240,156,'#351f2d');
  for(let j=0;j<9;j++)for(let i=0;i<10;i++) {
    const x=i*30-(j%2?14:0), y=j*12;
    r(x,y,29,11,j%3===0?'#4d2930':'#573037');
    r(x+2,y,24,1,'#69393b');r(x+3,y+8,15,1,'#412334');
  }
  for (const x of [10,210]) beam({r,bolt},x,18,0,134);
  r(42,39,156,72,ink);r(47,43,146,66,'#7c3530');r(56,49,128,62,'#cc4b27');
  for(let i=0;i<4;i++) {
    r(37+i*6,35-i*6,166-i*12,8,ink);
    r(39+i*6,36-i*6,162-i*12,5,'#643439');
    r(39+i*6,36-i*6,162-i*12,1,'#97463a');
  }
  r(113,12,15,26,ink);r(115,14,11,22,'#9d5140');bolt(120,21);
  r(0,101,240,55,'#21182a');
  for(let i=0;i<5;i++) { r(0,103+i*11,240,9,'#603539');r(0,104+i*11,240,1,'#9a5035'); }
}

function sample(p,s,t,hit) {
  const {r,bolt,mark,line,g}=p;
  for(let i=0;i<40;i++) {
    const x=54+i*3.3,h=round(13+hash(i)*15+9*Math.sin(i*6+t*4));
    r(x,99-h,4,h,'#ed7b31');r(x,108-h*.91,4,h,brass);r(x,111-h*.7,4,h,light);
  }
  for(let i=0;i<21;i++){
    const z=(t*(23+i%7)+hash(i)*61)%61;
    r(51+((hash(i+1)*120+z*.26)%136),95-z,1,2,i%2?light:brass);
  }
  r(53,111,128,33,ink);r(56,115,122,23,slate);r(61,139,113,2,'#384159');
  r(27,94,183,25,ink);r(31,96,176,20,ash);r(31,97,176,3,silver);r(31,104,176,2,ink);
  const stamped = s.phase==='win' || s.phase==='signed';
  if(['stamp','signed','win'].includes(s.phase)){
    r(47,92,146,24,ink);r(49,94,142,19,red);r(51,94,138,4,brass);
    mark(75,99,light,2);
    if(stamped){
      g.fillStyle=light;
      g.font='12px PX, sans-serif';
      g.textAlign='center';
      g.fillText(s.name || '七号铺',142,110,80);
    }
    else { r(132,92,24,6,ink);r(137,59,14,33,ink);r(140,60,8,31,brass); }
    if(hit)for(let j=0;j<13;j++) {
      const d=(1-hit)*60,a=hash(j)*3;
      r(144+Math.cos(a)*d,92-Math.sin(a)*d,2,2,light);
    }
  }else{
    for(let i=0;i<6;i++){
      const x=43+i*26, color=[slate,silver,'#d95336'][s.mix[i]];
      r(x,87,23,14,ink);
      if(color){r(x+2,88,19,10,color);r(x+3,88,17,2,light);r(x+10,91,3,4,ink);}
    }
    const y=108;
    r(61,y,115,19,ink);r(64,y+2,109,14,brass);r(64,y+10,109,6,red);
    r(53,104,22,26,ink);r(56,106,16,22,brass);bolt(64,117);
    if(s.joint===1){r(109,109,17,18,slate);r(110,109,14,4,silver);}
    if(s.joint===2){r(108,108,6,19,slate);r(121,108,6,19,slate);bolt(117,117);}
    if(s.failed){line(120,110,115,117,ink,2);line(115,118,120,125,ink,2);}
    else if(s.phase==='letters')mark(144,112,light);
  }
  if(s.phase==='stamp'||s.phase==='signed'){
    const h=s.phase==='stamp'? .32-.28*s.charge : 1;
    const x=143, y=round(20+31*h);
    r(x-17,y-8,35,16,ink);r(x-15,y-6,31,12,slate);r(x-14,y-6,26,3,silver);r(x-2,y-9,7,17,ink);r(x-1,y-8,4,15,red);
    r(x+16,y-3,40,8,ink);r(x+18,y-1,36,4,brass);
  }
}

export function makePainting(canvas,step){
  const bg=document.createElement('canvas');
  bg.width=canvas.width; bg.height=canvas.height;
  const g=canvas.getContext('2d'), p=pen(g);
  ({signal:outpost,pump:ravine,cast:forge})[step](pen(bg.getContext('2d')));
  return (s,clock,calm) => {
    g.drawImage(bg,0,0);
    const hit=calm?0:Math.max(0,1-(clock-s.hit)/.35);
    const t=calm && !['ride','answer'].includes(s.phase)?0:clock;
    ({signal,pump,cast:sample})[step](p,s,t,hit);
  };
}
