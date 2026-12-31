// 240 × 90 paper inserts. Draw only while the dialog is present.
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
function bowl(p,x,y,t,blue) {
  const {line,r}=p;
  oval(p,x+5,y+14,25,7,'#40212b');
  oval(p,x,y+16,12,4,ink);
  for(let z=0;z<16;z++){
    const d=25-Math.round(z*z/19);
    r(x-d,y+z,d*2,2,ink);
    r(x-d+2,y+z,d*2-4,1,blue?'#41727a':'#b65c35');
    r(x-d+7,y+z,6,1,blue?'#6cc2ac':'#ef9c51');
    r(x+d-7,y+z,5,1,blue?'#294558':'#894337');
  }
  oval(p,x,y,25,10,ink);oval(p,x,y-1,23,9,light);
  oval(p,x,y-1,20,7,'#915038');oval(p,x,y+1,19,5,honey);
  for(let j=0;j<4;j++)r(x-13+7*j,y+j%3-1,5,2,j%2?'#4c8050':light);
  for(const d of [0,4]){
    line(x+16+d,y,x+23+d,y-25,ink,3);
    line(x+17+d,y,x+24+d,y-24,'#db8950');
  }
  for(let j=0;j<2;j++)for(let i=0;i<19;i++){
    const y0=(t*8+i+12*j)%23;
    p.g.globalAlpha=.68-y0*.027;
    r(x-6+11*j+Math.sin(y0*.4+t*2+j)*2,y-5-y0,2,1,'#fff2da');
  }
  p.g.globalAlpha=1;
}
function home(p,m,t){
  const {r,line}=p;
  desk(p,m.dawn);
  const sky=m.dawn?['#efaa68','#ffc677','#ffe9a7']:['#1f2145','#353461','#6e4567'];
  sky.forEach((c,i)=>r(0,i*11,240,11,c));
  for(let i=0;i<15;i++){
    const h=4+Math.floor(10*Math.abs(Math.sin(i*17)));
    r(16*i,34-h,15,h,m.dawn?'#c36b4c':'#302644');
    r(2+16*i,35-h,4,3,honey);
  }
  for(const x of [15,110,120,216]){
    r(x,0,10,35,ink);r(x+1,0,7,33,'#6c3834');r(x+2,0,2,33,honey);
  }
  r(0,33,240,7,ink);r(0,34,240,3,'#934732');r(0,35,240,1,honey);
  r(25,48,189,37,ink);r(27,49,185,34,'#42615b');
  for(let k=0;k<10;k++)line(31+k*18,80,40+k*18,80,honey,1);
  oval(p,121,68,23,7,'#2f3742');oval(p,121,66,22,6,'#f6d290');
  for(const x of [111,126]){
    oval(p,x,61,10,5,'#9b4831');oval(p,x,59,10,5,'#f9a54b');
    for(let i=0;i<3;i++)line(x-6+i*5,58,x-3+i*5,60,light,2);
  }
  bowl(p,64,54,t,true);bowl(p,174,57,t+1,false);
}
export function townInsert(scene,detail,settings){
  const still=settings?.reduceFlash||settings?.skipAnim||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return canvas=>{
    canvas.width=240;canvas.height=90;
    canvas.classList.add('town-cut');
    const p=pen(canvas.getContext('2d'));
    const draw=scene==='home'?home:charter;
    let timer,last=-200;
    function tick(now){
      if(!canvas.isConnected)return;
      if(now-last>=90){draw(p,detail,still?1:now/1000);last=now;}
      if(!still)timer=requestAnimationFrame(tick);
    }
    tick(performance.now());
    return ()=>cancelAnimationFrame(timer);
  };
}
