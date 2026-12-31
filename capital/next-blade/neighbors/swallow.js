import { swordFlat, swordLook } from '../../forge/sword.js';
// Bent iron, worked hot to a hook or folded over into a spring clip.
import { pen } from '../bell/paint.js';
const rim='#221627',blue='#344258',iron='#839eaa',glint='#d6efe6',gold='#f4c472';
function bird(p,x,y,kind,amount) {
  const {r,line}=p;
  const d=kind==='clip'?-1:1;
  for(let j=0;j<2;j++){
    const w=17-j*6,c=j?iron:rim;
    line(x-39+j*3,y-27+j*3,x-7+j*3,y-4+j*3,c,w);
    line(x+26+j*3,y-28+j*3,x-6+j*3,y-4+j*3,c,w);
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const u=x+s*(15+i*8),v=y-i*6;
      line(u,v,u+s*5,v-7,blue,4);
      line(u,v,u+s*5,v-7,glint,1);
    }
  }
  const a=amount*2.12;
  const end=20-17*amount;
  for(let i=0;i<2;i++){
    const v=i*2,col=i?iron:rim;
    line(x-5+v,y+v,x-5+v,y+v+end,col,11-2*v);
    for(let k=1;k<=22;k++) {
      const angle=k*a/22;
      const dx=d*12*(1-Math.cos(angle)),dy=12*Math.sin(angle);
      r(x-5+dx+v,y+end+v+dy,11-v*2,11-v*2,col);
    }
  }
  line(x-36,y-25,x-5,y-3,glint,2);line(x+35,y-24,x+6,y-2,glint,2);
  r(x-6,y-7,13,15,blue);p.bolt(x,y-1);r(x-1,y-3,3,2,gold);
}
export const keepsakeArt=(kind,settings)=>canvas=>{
  const still=settings.reduceFlash||settings.skipAnim||matchMedia('(prefers-reduced-motion:reduce)').matches;
  canvas.width=240;canvas.height=90;canvas.classList.add('town-cut');
  const p=pen(canvas.getContext('2d')), {r}=p;
  const clock=performance.now();
  let frame;
  function draw(now){
    if(!canvas.isConnected)return;
    const t=still?1:Math.min(1,(now-clock)/1020);
    for(let i=0;i<6;i++){
      const y=i*16;
      r(0,y,240,16,'#341f2e');r(0,y,240,15,'#6d3934');r(0,y,240,1,'#a25e3b');
      for(let j=0;j<12;j++)r((i*31+j*67)%240,y+3+(i*j+7)%10,10,1,'#864431');
    }
    r(30,9,180,73,rim);r(32,11,176,69,'#394155');r(36,13,168,64,'#283042');
    for(const x of [41,198])for(const y of [18,71])p.bolt(x,y);
    bird(p,119,43,kind,kind?t*t*(3-2*t):0);
    const x=74+t*90;
    if(t>.08&&t<.96){r(x,20,1,8,glint);r(x-3,23,7,2,glint);}
    if(t<1)frame=requestAnimationFrame(draw);
  }
  draw(clock);
  return ()=>cancelAnimationFrame(frame);
};

// Reuse the original workpiece in the journal, even if the player is carrying another sword.
export const keepsakePage=({hook,item,page})=>canvas=>{
  canvas.width=240;canvas.height=86;canvas.classList.add('town-cut');
  const g=canvas.getContext('2d'), p=pen(g),{r,mark}=p;
  g.imageSmoothingEnabled=false;
  r(0,0,240,86,rim);
  for (let i=0;i<6;i++) {
    r(2,2+i*14,236,12,i%2?'#714233':'#5c3430');
    r(2,2+i*14,236,1,'#985b3c');
  }
  if(hook){
    r(27,22,186,58,rim);r(29,24,182,54,'#35405a');
    r(31,26,178,49,'#1e273d');r(33,27,174,1,iron);
    const blade=swordFlat(swordLook(item),item.handle,{half:true});
    g.drawImage(blade,(240-blade.width)>>1,50-(blade.height>>1));
    for(const x of [41,198])p.bolt(x,33);
  }else{
    r(35,16,170,64,rim);r(34,14,170,64,'#b27848');
    r(34,14,168,62,'#ffe3ac');r(40,20,156,50,'#e9bf83');
    r(41,21,154,48,'#ffe3ac');r(46,45,144,1,'#c99972');
    g.font='bold 15px monospace';g.fillStyle=rim;
    g.fillText(page.receiptNo,49,40,125);
    g.fillText('+'+page.paidGold,49,62,103);
    r(162,43,23,22,'#a84337');r(164,45,19,18,'#7e2925');mark(167,48,gold,2);
  }
  g.save();g.translate(120,14);g.scale(.36,.36);bird(p,0,0,hook?'hook':'clip',1);g.restore();
};

// Hook on the bare timber post. The clip rests on the ledger, clear of the coins.
export function shopBird(g,kind) {
  const {r,line,mark}=pen(g);
  if(kind==='hook'){
    r(238,112,3,15,rim);r(239,112,1,14,iron);
    line(239,125,244,128,rim,3);line(244,128,246,123,rim,3);
    line(240,126,245,129,glint);line(245,129,247,124,iron);
    r(230,130,21,27,rim);r(231,131,19,24,'#dbad79');r(232,132,17,22,'#ffe3ac');
    line(235,148,244,136,blue,2);line(235,144,240,148,rim,2);
    mark(233,106,rim,2);mark(236,107,gold);
  } else if(kind==='clip'){
    line(359,274,369,269,rim,3);line(360,274,370,269,iron,1);
    mark(358,266,rim,2);mark(361,268,gold);
  }
}
