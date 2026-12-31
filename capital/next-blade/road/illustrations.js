// Small, reusable inserts for the hand ledger. No ticking while cards are closed.
import { pen,makePainting } from '../bell/paint.js';
import { rescueInsert,token } from './rescue-art.js';
import { toolbox } from '../arrival.js';
import { play } from '../../../docs/collab/gemini/audio/foley.js';

const ink='#241725',gold='#e9af66',cream='#ffe9ab',red='#a9392d',slate='#35405a',cold='#88d8ec';
function oak({r}){
  r(0,0,240,90,ink);
  for(let i=0;i<6;i++){
    r(0,i*16,240,15,'#583333');r(0,i*16,240,1,'#8c5150');
    for(let j=1;j<9;j++)r((j*71+i*33)%240,i*16+3+(j*17)%11,9+j,2,'#6d3b39');
  }
}
function archive(p,t,contract){
  const {r,line,bolt,mark}=p;
  oak(p);
  const x=contract?9:34;
  r(x,10,154,77,ink);r(x+2,6,149,76,'#d39252');r(x+5,8,142,70,'#f3d691');
  r(x+10,13,129,1,'#ad6443');r(x+10,72,129,1,'#ad6443');
  if(contract){
    r(23,21,48,6,'#7e392d');r(23,30,45,1,'#bf824e');
    for(let j=0;j<47;j++){
      const a=24+(j%12)*5,b=38+Math.floor(j/12)*8;
      line(a,b,a-1,b+4,j===46?red:slate,2);
    }
    for(let j=0;j<2;j++){
      const u=93+j*26;
      r(u,25,16,34,'#b66e43');r(u+5,17,6,49,slate);r(u+6,21,2,35,cream);
      for(const y of [21,60])r(u+1,y,14,4,ink);
    }
  }else{
    // Frayed grain sack seam, found again in the stretcher lashings.
    for(let i=0;i<6;i++){
      const x=55+i*12;
      r(x,32,13,19,ink);r(x+1,33,11,15,'#c18652');
      r(x+1,34,11,2,cream);r(x+2,44,9,3,'#8b4433');
    }
    for(const x of [63,113]){r(x-9,43,19,14,ink);r(x-6,45,13,12,'#78472e');bolt(x,50);}
    r(55,61,65,3,red);r(60,66,37,1,red);
    for(let i=0;i<3;i++)line(33,22+i*3,178,19+i*3,i===1?cold:slate,2);
  }
  const u=contract?146:160,v=contract?44:50;
  for(let j=-13;j<=13;j++){
    const w=Math.round(Math.sqrt(178-j*j));
    r(u-w,v+j,w*2,1,red);
  }
  mark(u-7,v-6,cream,2);
  const y=Math.round(1.5*Math.sin(t*3));
  r(198,8,5,20,ink);r(186,21,29,6,ink);r(182,27,37,7,slate);
  r(184,34,33,35,ink);r(187,35,27,30,gold);r(197,38+y,8,23,cream);
  for(const x of [190,208])r(x,31,3,37,slate);
  r(182,68,37,6,ink);r(187,69,24,1,gold);
}
function morning(p,t){
  const {r,line,mark,g}=p;
  oak(p);
  r(0,0,240,44,ink);r(15,0,201,40,'#a95f4a');r(15,6,201,34,gold);r(15,16,201,24,cream);
  for(let i=0;i<19;i++){
    const x=i*11+15,h=i*17%16;
    r(x,25+h,11,16-h,i%2?slate:'#664045');
    r(x+2,30+h,2,2,gold);
  }
  for(const x of [20,82,207])r(x,0,6,45,ink);
  for(let i=0;i<5;i++){
    const x=22+Math.floor((t*8+i*39)%180),y=Math.round(14+i*2+Math.sin(t*.7+i)*3);
    line(x,y,x+3,y+2,slate);line(x+3,y+2,x+5,y,slate);
  }
  toolbox(g,108,26);mark(159,51,gold,2);
  r(24,56,66,26,ink);r(26,53,62,25,'#efd095');
  for(let i=0;i<4;i++)r(32,58+i*4,24+i*5,1,'#aa7251');
  mark(69,63,red);
}
export function illustrate(key,canvas,calm){
  canvas.width=240;canvas.height=90;
  const g=canvas.getContext('2d'),p=pen(g);
  const clock=performance.now();
  let draw;
  if(key==='token')draw=t=>token(p,t);
  else if(key==='axle'||key==='cage')draw=t=>rescueInsert(g,key,t,calm);
  else if(key==='bell'){
    const frame=document.createElement('canvas');frame.width=240;frame.height=156;
    const scene=makePainting(frame,'signal');
    draw=t=>{
      scene({phase:'win',beats:3,hit:0},t,calm);
      g.drawImage(frame,0,-33);
      for(let i=0;i<3;i++){
        const u=(t*.45+i/3)%1;
        g.globalAlpha=(1-u)*.8;
        g.strokeStyle=cream;g.lineWidth=1;
        g.beginPath();g.ellipse(72,64,44+120*u,8+25*u,0,0,Math.PI*2);g.stroke();
      }
      g.globalAlpha=1;
    };
    play('ring',.32,.76);
    play('ring',.12,.76,1.6,.32);
  }else draw=t=>key==='box'?morning(p,t):archive(p,t,key==='contract');
  let id,last=-100;
  function tick(ms){
    if(!canvas.isConnected)return;
    if(ms-last>=66){draw(calm?1:(ms-clock)*.001);last=ms;}
    if(!calm)id=requestAnimationFrame(tick);
  }
  tick(clock);
  return ()=>cancelAnimationFrame(id);
}
