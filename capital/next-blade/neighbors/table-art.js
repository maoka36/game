// 240 × 90 paper inserts. Draw only while the dialog is present.
import { mealView,breadView } from './meal.js';
import { pen } from '../bell/paint.js';
const ink='#27172a', honey='#edac54', light='#fff1b7', red='#ad4935';
function desk({r,line},dawn) {
  r(0,0,240,90,ink);
  for(let j=0;j<8;j++){
    const y=j*12;
    r(0,y,240,11,dawn?'#99523d':'#694040');r(0,y,240,1,dawn?'#cb7950':'#9a5850');
    for(let i=0;i<10;i++)r((i*67+31*j)%230,y+3+(i*j%6),9+i,1,dawn?'#b05e41':'#7d4343');
  }
  for(let x=0;x<238;x+=83)line(x,0,x+23,90,'#4b2935');
}
function oval(p,x,y,a,b,fill){
  for(let i=-b;i<=b;i++){
    const d=Math.round(a*Math.sqrt(1-(i/b)**2));
    p.r(x-d,y+i,d*2+1,1,fill);
  }
}
function charter(p,count,t){
  const {r,line,mark}=p;
  desk(p,false);
  r(12,25,217,41,ink);r(13,27,215,37,'#27605b');
  for(const y of [28,61])r(14,y,213,1,honey);
  for(let i=0;i<3;i++){
    const x=28+i*65,y=i===1?6:10;
    r(x+1,y+3,53,68,ink);r(x,y,52,68,'#a95c39');
    r(x+2,y+1,48,64,'#f6d18b');r(x+4,y+3,44,60,'#ffe4a7');
    for(const u of [5,46])r(x+u,y+4,1,58,'#b97348');
    for(const v of [4,61])r(x+6,y+v,40,1,'#b97348');
    r(x+10,y+9,32,9,'#65403c');r(x+11,y+10,30,7,'#94533d');
    mark(x+21,y+9,light);
    for(let j=0;j<4;j++){
      r(x+10,y+22+5*j,29-(i*j+7*j)%11,2,'#bf8354');
      r(x+36,y+22+5*j,6,2,'#996044');
    }
    if(i<count) {
      for(const side of [-1,1])for(let k=0;k<20;k++)r(x+22+side*(k/3),y+49+k,9,1,'#9e2935');
      const u=x+26,v=y+51;
      oval(p,u,v+1,12,11,ink);oval(p,u,v,11,10,red);
      oval(p,u,v,9,8,'#e0733e');oval(p,u,v+1,8,7,'#922e35');
      line(u-4,v,u-1,v+3,light,2);line(u-1,v+3,u+5,v-4,light,2);
      const w=Math.abs(Math.sin(t*1.3+i))*2;
      r(u-6-w,v-7,1+2*w,1,light);r(u-6,v-7-w,1,1+2*w,light);
    } else {
      r(x+12,y+53,29,1,'#bc895b');
      for(let k=0;k<5;k++)r(x+19+k*3,y+48,2,2,'#cf9152');
    }
  }
}
export function townInsert(scene,detail,settings){
  const still=settings?.reduceFlash||settings?.skipAnim||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return canvas=>{
    const meal=scene==='home'||scene==='bread';
    canvas.width=meal?216:240;canvas.height=meal?102:90;
    if(meal){
      canvas.style.imageRendering='pixelated';
      canvas.style.objectFit='contain';
      canvas.style.height='auto';
      canvas.style.maxHeight='min(30dvh, 158px)';
      canvas.style.background='#27172a';
    }
    canvas.classList.add('town-cut');
    const p=pen(canvas.getContext('2d'));
    const draw=scene==='bread'?breadView:meal?mealView:charter;
    const start=performance.now();
    let timer,last=-200;
    function tick(now){
      if(!canvas.isConnected)return;
      if(now-last>=65){draw(p,detail,(now-start)/1000,still);last=now;}
      if(!still)timer=requestAnimationFrame(tick);
    }
    tick(performance.now());
    return ()=>cancelAnimationFrame(timer);
  };
}
