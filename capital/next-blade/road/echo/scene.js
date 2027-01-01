import { drawReins } from './reins.js';
import { guardReady } from '../../second-scenes/guard.js';
import { breadViews } from './bread.js';
import { pen,mountains } from '../../bell/paint.js';
import { img, close, prop } from '../../show.js';
import { swordRig } from '../../../pixel/pixel-sword.js';
import { figure, peopleReady } from '../../../forge/people.js';
import { river, sack, wheel, timber, serial, lamp, mine } from '../rescue-art.js';
import { toolbox } from '../../arrival.js';
import cast from '../../art/cast.json';
import crew from '../../../halls/play/art/people.json';
import hallURL from '../../../halls/play/art/royal-hall.png?inline';
import streetURL from '../../../royal/play/art/front0.png?inline';
import shopURL from '../../../pixel/art/shop.png?inline';

const image=src=>Object.assign(new Image(),{src});
const hall=image(hallURL),shop=image(shopURL),street=image(streetURL);
export const imagesReady=()=>Promise.all([peopleReady(),guardReady(),
  ...[hall,shop,street,...Object.values(img)].map(i=>i.decode())]);
const ink='#1c1527',slate='#475275',iron='#8ba8bc',ice='#d6fbff',shade='#402433',oak='#974e36',rust='#c56a3e',
  wheat='#e5a85f',cream='#ffebac',skin='#ffce93',rose='#ca7954',blue='#248cca',aqua='#62eee0';
const round=Math.round;
const ramp=(t,a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)));
function ease(t,a,b){const x=ramp(t,a,b);return x*x*(3-2*x);}
const pulse=(t,a,b)=>Math.sin(Math.PI*ramp(t,a,b));
const noise=n=>Math.abs(Math.sin(n*51.3)*3749)%1;
function layer(g,x,y,scale,paint,flip=false){
  g.save();g.translate(round(x),round(y));g.scale(flip?-scale:scale,scale);
  paint();g.restore();
}
function clip(g,x,y,w,h,paint) {
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();paint();g.restore();
}
function actor(g,name,x,y,flip=false){
  const f=crew[name]||cast[name];
  layer(g,x,y,1,()=>g.drawImage(crew[name]?img.crew:img.cast,f.x,f.y,f.w,f.h,-f.ax,-f.ay,f.w,f.h),flip);
}
function oval({r},x,y,w,h,c){
  for(let j=-h;j<=h;j++){
    const a=round(Math.sqrt(1-(j/h)**2)*w);r(x-a,y+j,2*a+1,1,c);
  }
}
function light(p,x,y,n,c){
  for(let i=4;i>0;i--)oval(p,x,y,round(i*n/4),round(i*n/4),c+'13');
}
function dot(p,x,y,n,c){oval(p,x,y,n,n,c);}
function lines({line},x,y,x1,y1,w,a,b){
  line(x,y,x1,y1,ink,w+2);line(x+1,y+1,x1+1,y1+1,a,w);
  line(x+2,y+1,x1+2,y1+1,b,Math.max(1,round(w/3)));
}
function motes(p,t,tint='#ffdf9b'){
  for(let i=0;i<28;i++) {
    const x=(i*137+t*(1+noise(i)*3))%242,y=(i*43-t*(3+i%3)+164)%146;
    p.r(x,y,1,1,tint+((i%3)?'77':'c4'));
  }
}
function weather(p,t) {
  for(let i=0;i<62;i++) {
    const y=(i*83+t*(102+noise(i)*74))%156;
    p.line((i*19-y*.18+241)%253,y-6,(i*19-y*.18+241)%253-1,y,'#dbf4ff5e');
  }
}
function smith(g,d,x,y,t,flip,face='calm',arm=null,motion=0) {
  const frame=d.hero+'_side'+(motion?Math.floor(motion*12)%12:'');
  figure.draw(g,frame,x,y,{flip,face,arm,t:t+.7,walking:!!motion,
    head:motion?null:[0,face.eyes==='down'?2:0],chest:motion?0:Math.sin(2.5*t)*.56});
}

// The round knot and the two frayed ends are shared by the grain sack,
// the repairman's hand and the stretcher. Preserve them on either bank.
function knot(p,x,y) {
  for(const d of [-1,1]){
    lines(p,x,y,x+d*8,y+8,2,blue,aqua);
    lines(p,x,y,x+d*7,y-4,2,blue,aqua);
    lines(p,x+d*7,y-4,x+d*9,y,2,blue,aqua);
    lines(p,x+d*9,y,x,y+1,2,blue,aqua);
  }
  dot(p,x+2,y+1,4,ink);dot(p,x+2,y+1,3,blue);p.r(x,y,3,2,ice);
}
function cart(p,x,y,dist) {
  const {g,r,bolt}=p;
  layer(g,x,y,1,()=>{
    oval(p,0,-1,88,6,'#20152b70');
    for(const u of [-54,-22,12,44])sack(p,u,-57);
    for(const u of [-38,-4,27])sack(p,u,-81);
    for(let j=0;j<3;j++)timber(p,-78,-60+j*13,157,13);
    for(const u of [-72,-16,12,65]){
      r(u,-60,8,38,ink);r(u+1,-60,5,37,slate);r(u+1,-60,2,37,iron);
      bolt(u+3,-53);bolt(u+3,-30);
    }
    for(const u of [-48,46])wheel(p,u,-22,23,dist/23,false);
  });
}
// The close-up plays after the cut. A rail hides the original travel papers
// below the waist. Both hands use the sword's grip anchors, including when
// the owner lifts it to check the guard.
function inspector(p,d,t) {
  const {g,r,bolt}=p,heavy=d.role==='bran';
  const blade=swordRig(d.blade||{grip:heavy?'two':'one',handle:heavy?'wood':'leather'});
  const raised=ease(t,.14,.97)-.76*ease(t,1.86,2.78);
  const lean=round(4*pulse(t,.15,2.26)),cx=53+lean;
  const sleeve=heavy?'#63362c':'#177071',cuff=heavy?'#c07d44':'#439591';
  figure.draw(g,d.role+'_side',cx,149,{flip:true,t,head:[0,lean],face:raised>.55?'frown':'calm'});
  // The masonry of the bridge is still in the foreground on the return stroke.
  for(let i=0;i<3;i++)timber(p,0,99+i*16,240,17);
  for(const x of [5,99,189]){
    r(x,99,9,48,ink);r(x+2,100,5,46,slate);bolt(x+4,107);bolt(x+4,136);
  }
  const x=round(89+9*raised),y=round(102-24*raised),a=.12-.47*raised;
  const span=blade.tip.x-blade.main.x, scale=Math.min(.94,119/span);
  const dx=blade.off?blade.main.x-blade.off.x:0;
  const bx=round(x-dx*scale*Math.cos(a)),by=round(y-dx*scale*Math.sin(a));
  arm(p,cx-7,83,cx+2,104,bx+3,by,sleeve,cuff);
  if(blade.two)arm(p,cx+10,84,cx+24,96,x+3,y,sleeve,cuff);
  g.save();g.translate(x,y);g.rotate(a);g.scale(scale,scale);
  g.drawImage(blade.canvas,-blade.main.x,-blade.main.y);
  if(!heavy && t>.82 && t<1.67){
    const v=round(13+12*ease(t,.82,1.67));
    r(v,-6,2,8,ice);r(v-3,-3,8,1,cream);
  }
  g.restore();
  if(blade.two)glove(p,bx,by);
  glove(p,x,y);
}
function release(p,d,t) {
  const {g,r}=p;
  river(p);
  const dist=round(142*ease(t,.16,2.55));
  cart(p,63+dist,111,dist);
  const step=ease(t,1.52,2.26), x=42+step*25, y=140;
  oval(p,45+step*25,142,33,4,'#26192380');
  if(d.role==='smith')smith(g,d,x,y,t,true,{eyes:step<.3?'down':'right',mouth:t<1.6?'talk':'calm'},null,step>0&&step<1?step:0);
  else inspector(p,d,t);
  if(dist>25&&d.role==='smith'){
    const a=ramp(t,.57,1.7);
    for(let i=0;i<10;i++) {
      const u=(i*7.53)%24-11;
      r(54+dist+u,105-22*Math.sin(a*Math.PI)*noise(i),2,2,'#e8f5ff94');
    }
  }
  r(0,0,240,146,'#1b244127');weather(p,t);
}
function thread(p,t) {
  const {r,g,line}=p;
  for(let i=0;i<10;i++)timber(p,-4,i*16,249,16);
  // Opening at the inside seam. Both ends remain tied to the fabric.
  for(let y=0;y<119;y++){
    const left=18+round(6*Math.sin(y/32)),right=207-round(y*.27);
    r(left-2,y+13,right-left+4,1,ink);r(left,y+13,right-left,1,y%3?wheat:'#d89555');
    r(left+10,y+13,right-left-21,1,y%3?'#e8b66e':'#efc47a');
    for(let j=0;j<8;j++)r(left+11+noise(y*7+j)*(right-left-26),y+13,2,1,'#a650332f');
  }
  const k=ease(t,.42,1.72),x=136+round(k*38),y=84-round(k*31);
  r(24,78,137,11,shade);r(26,80,133,6,oak);
  for(let i=0;i<13;i++){
    const u=29+8*i,v=76+(i%3);
    if(i>9){r(u,v+4,3,4,shade);continue;}
    lines(p,u,v,u+3,v+10,2,blue,aqua);
  }
  lines(p,102,80,x-8,y+3,2,blue,aqua);knot(p,x-6,y);
  const f=ease(t,0,.44);
  close(g,'hero_pinch',x-2,y+2+(1-f)*114);
  for(let i=0;i<4;i++)r(52+16*i,39+i%2*7,8,2,'#c6884e');
}
// This is the carter in the green coat, not the bookkeeper at the inn.
function depart(p,d,t) {
  const {g,r}=p;
  river(p);
  const x=110+round(99*ease(t,0,2.8));
  layer(g,x,86,.58,()=>cart(p,0,0,(x-110)/.58));
  r(0,0,240,146,'#221e4433');
  const f=ease(t,.05,1.25);
  smith(g,d,42+27*f,145,t,true,{eyes:f<.8?'right':'down',brow:'knit',mouth:'press'},null,f>0&&f<1?f:0);
  driver(p,178,159,t,ease(t,.78,1.68));
  weather(p,t);
}

// Hand drawn joint chain, anchored at shoulder. The fist grips the cup,
// cloth or handle. Only the lower arm swings through the contact.
function glove(p,x,y,glow=false){
  const {r}=p;
  oval(p,x,y,7,6,ink);oval(p,x,y,6,5,glow?skin:rose);
  for(let i=0;i<3;i++){
    r(x-5+i*3,y-3,2,6,glow?cream:skin);
    r(x-4+i*3,y+3,2,1,oak);
  }
  r(x+1,y-5,5,3,skin);
}
function arm(p,sx,sy,ex,ey,hx,hy,c,hi) {
  lines(p,sx-7,sy-7,ex-7,ey-7,13,c,hi);
  dot(p,ex,ey,8,ink);dot(p,ex,ey,6,c);
  lines(p,ex-6,ey-6,hx-6,hy-6,11,c,hi);
  dot(p,hx,hy,7,ink);dot(p,hx,hy,6,'#673434');
  glove(p,hx-4,hy);
}
function driver(p,x,y,t,reach,speaking=true) {
  const {g,r}=p;
  layer(g,x,y,1,()=>{
    const offset=round(Math.sin(t*3)),h=round(2*pulse(t,.4,1.5));
    // The cap and facial silhouette belong to the carter. Cover the
    // merchant's folio with the carter's work vest and striped scarf.
    clip(g,-25,h-114,40,38,()=>actor(g,'old_side',0,h+3));
    if(t>.67 && t<.8){
      r(-15,h-92,6,4,'#fcdaba');r(-15,h-90,5,1,ink);
    }
    if(speaking && t<2.72 && Math.sin(t*19)>.14){
      r(-15,h-83,5,2,ink);r(-14,h-82,3,1,'#d07a63');
    }
    r(-16,-112+h,24,8,ink);r(-20,-109+h,35,9,ink);
    r(-14,-111+h,20,7,'#39645d');r(-19,-108+h,32,7,'#508876');
    r(-20,-102+h,37,3,'#27484c');r(-23,-101+h,24,2,wheat);
    r(-13,-111+h,11,1,aqua);r(-4,-107+h,2,5,'#39645d');
    p.bolt(8,-104+h);
    r(-16,-73,35,80,ink);r(-21,-66,44,65,ink);r(-18,-67,38,60,'#31434b');
    r(-6,-66,15,52,'#4c6662');r(-14,-52,7,35,'#698677');
    for(let j=0;j<36;j++){
      const u=j-19,v=h-78+round(3*Math.sin(j/10));
      r(u,v,1,10,ink);r(u,v+1,1,8,oak);r(u,v+1,1,5,'#c76c35');r(u,v+2,1,1,wheat);
    }
    r(10,h-74,5,9,shade);r(11,h-74,3,7,rust);
    r(-24,-24,44,10,ink);r(-23,-22,41,5,oak);r(-9,-23,8,8,wheat);
    for(let n=0;n<3;n++) p.bolt(-8,-58+n*13);
    if(reach==null)return;
    const hx=-24-round(22*reach),hy=-33-round(23*reach)+offset;
    arm(p,8,-59,-1,-32,hx,hy,'#35595b','#73907b');
    lines(p,hx-7,hy,hx-12,hy+14,1,blue,aqua);
    knot(p,hx-14,hy+14);
  });
}

function helmet(p,x,y,amber) {
  const {r,line}=p,hi=amber?wheat:aqua;
  layer(p.g,x,y,1,()=>{
    for(let j=0;j<14;j++){
      const w=round(Math.sqrt(17**2-(14-j)**2));
      r(-w,j,w*2,1,ink);r(-w+2,j+1,w*2-4,1,amber?'#b25932':'#28627d');
      r(-w+2,j+1,w,1,amber?'#eb9739':'#41aebd');
      r(-w+3,j+1,3,1,hi);
    }
    r(-20,12,40,5,ink);r(-19,13,37,2,hi);
    r(-4,0,5,13,amber?cream:'#97ebf4');
    line(-3,3,0,1,ice,2);
    r(2,4,12,11,ink);r(4,5,8,8,iron);r(5,6,6,6,hi);r(7,7,3,3,ice);
    light(p,9,9,13,hi);
  });
}
// The two helmets match the service window. Faces turn towards the cage.
function miner(p,x,y,amber,t,look,raise,smile=false,freeHands=false) {
  const {g,r,line}=p;
  layer(g,x,y,1,()=>{
    const b=round(Math.sin(t*2.4)) + round(look*3);
    r(-26,-42,50,51,ink);r(-30,-32,57,39,ink);r(-27,-33,52,38,amber?oak:slate);
    r(-21,-40,38,41,amber?rust:'#476789');
    for(const u of [-14,13]){
      r(u-3,-37,9,41,ink);r(u-1,-39,6,44,oak);r(u-1,-34,2,24,wheat);p.bolt(u+1,-20);
    }
    r(-14,-14,27,20,shade);r(-13,-12,25,18,'#83503f');r(-11,-10,20,2,wheat);
    layer(g,0,-83+b,1,()=>{
      if(!amber){
        r(-23,18,16,34,ink);r(-22,21,13,28,shade);r(-20,24,7,23,'#7b3943');
        for(let j=0;j<4;j++)r(-19+(j%2)*2,30+j*5,5,3,'#ab5250');
        r(-20,42,9,4,aqua);
      }
      oval(p,0,22,19,22,ink);oval(p,2,25,17,18,'#b5624a');oval(p,5,24,14,17,skin);
      r(0,34,16,6,skin);r(-14,24,6,10,rose);r(-14,24,4,5,skin);
      r(-12,15,11,9,shade);r(-11,19,6,10,ink);r(2,13,9,6,shade);
      r(4,14,3,6,'#773a38');r(18,29,3,3,rose);r(17,29,2,2,cream);
      if(amber){
        r(-5,31,6,8,'#643635');r(-2,36,7,6,shade);r(3,37,12,5,shade);
        r(4,39,8,4,ink);r(0,32,15,2,oak);
      }
      for(const u of [-2,10]){
        const v=22+round(look*2);
        line(u,v-2,u+6,v-(amber?2:3),shade,2);
        if(t>.76&&t<.88||smile&&t>1.56)line(u,v+4,u+5,v+4,ink,2);
        else {
          r(u,v+1,6,5,cream);r(u+2,v+1,4,5,ink);r(u+3,v+3,2,2,amber?rust:blue);r(u+2,v+1,1,1,ice);
          r(u-1,v,7,1,ink);
        }
        r(u,v+7,4,1,rose);
      }
      r(6,35,7,1,shade);r(12,34,2,smile?2:1,shade);
      if(!smile && Math.sin(t*13)>0)r(7,36,5,2,shade);
      if(amber){
        for(const u of [-3,10]){r(u-1,18,11,4,ink);r(u,18,8,2,iron);}
      }
      helmet(p,0,-3,amber);
    });
    r(-19,-43+b,35,8,ink);r(-17,-42+b,31,5,amber?wheat:blue);r(-16,-42+b,23,2,amber?cream:aqua);
    if(freeHands)return;
    const hx=25+round(17*raise),hy=-10-round(23*raise);
    arm(p,-16,-30,-4,-9,hx,hy,amber?oak:slate,amber?rust:iron);
    if(!amber)lamp(p,hx,hy+20,aqua);
  });
}
function bars(p,y) {
  const {r,bolt,line}=p;
  for(const x of [118,226]){
    line(171,y-25,x,y,iron,4);r(x,y,6,108,ink);r(x+1,y,3,108,iron);
  }
  timber(p,113,y-2,124,9);
  for(let j=0;j<2;j++)timber(p,114,y+84+j*10,122,11);
  for(const x of [118,221]){r(x,y+83,10,23,slate);bolt(x+5,y+89);}
}
function cup(p,x,y) {
  const {r}=p;
  layer(p.g,x,y,1,()=>{
    oval(p,0,0,16,11,ink);oval(p,0,0,14,9,slate);
    r(-11,0,16,6,iron);r(-10,1,9,3,ice);r(-6,10,12,2,ink);
    oval(p,0,-4,17,6,ink);oval(p,0,-5,15,4,iron);oval(p,0,-4,13,3,slate);
    r(-15,-4,6,1,ice);
  });
}
function gallery(p,d,t,land){
  const {g,r,line}=p;
  mine(p);
  r(132,0,108,146,'#131225');
  for(let j=0;j<6;j++)r(138,8+j*22,102,2,'#35304a');
  const lift=land?1:0;
  const y=land?24+round((1-ease(t,0,.46))*17):102-round(ease(t,0,2.6)*61);
  for(const x of [124,217]){
    r(x,0,3,148,iron);
    for(let i=0;i<14;i++)r(x-1,(i*11+y)%154,4,4,ink);
  }
  r(170,0,4,y,iron);
  r(117,y+2,112,93,'#322538');
  // The cup meets the steel rail on the third sound. Keep the cup with
  // its owner before, during and after the tap.
  const hit=land?pulse(t,.84,1.22):0,cx=151-round(10*hit),cy=y+65+round(4*hit);
  clip(g,120,y,111,101,()=>{
    driver(p,179,y+123,t,null,land);
    r(131,y+62,3,38,oak);r(131,y+64,3,12,wheat);
    lines(p,185,y+62,173,y+78,10,'#35595b','#73907b');
    lines(p,173,y+78,cx+3,cy+4,10,'#35595b','#73907b');
    glove(p,cx+5,cy+7);cup(p,cx,cy);
  });
  bars(p,y);
  if(land&&t>=1.03){
    const u=ramp(t,1.03,1.43);
    for(let j=-1;j<=1;j++)if(u<1)line(123-7*u,y+69+j*(8+u*3),119-16*u,y+69+j*(10+u*6),cream,2);
  }
  light(p,37,48,64,aqua);
  miner(p,48,139,false,t,(1-lift)*.6,land?1-ease(t,1.1,1.8)*.45:.33+.5*ease(t,.7,2),land&&t>1.04);
  if(!land){
    for(const beat of [.34,.76]){
      const u=ramp(t,beat,beat+.31);
      if(u>0&&u<1)for(let j=0;j<2;j++)line(142-6*u,136-j*5,132-14*u,136-j*8,aqua,1);
    }
  }
  motes(p,t,ice);
}
function litter(p,d,t) {
  const {g,r,line}=p;
  mine(p);
  const off=round(40*ease(t,.2,2.62));
  miner(p,38+off,115,true,t,.6,.25);
  miner(p,172+off,115,false,t,.3,.25,true);
  // Slack cloth hangs between the shafts, blue seam turned toward camera.
  const dip=round(Math.sin(t*5));
  layer(g,off-16,85+dip,1,()=>{
    timber(p,-6,1,226,7);
    for(let i=19;i<=182;i++){
      const y=4+round(17*Math.sin((i-19)/163*Math.PI));
      r(i,y,1,20,ink);r(i,y+1,1,16,i%4?wheat:rust);
      r(i,y+12,1,2,i%6?blue:aqua);
    }
    // Passenger tucked into a folded blanket.
    oval(p,120,7,52,15,shade);oval(p,118,6,49,13,'#6d655c');
    for(let i=0;i<4;i++)line(90+i*19,-2,86+i*19,10,'#939279',2);
    oval(p,65,0,19,13,ink);oval(p,67,0,16,11,skin);
    r(54,-8,10,16,shade);r(61,-11,11,6,shade);r(61,-4,4,2,shade);
    r(68,-2,2,6,shade);r(77,0,1,4,rose);
    timber(p,-6,9,226,8);knot(p,139,16);glove(p,39,12);glove(p,176,12);
  });
  motes(p,t,ice);
}
function manifest(p,t) {
  const {r,line,mark,g}=p;
  close(g,'bg_desk',-63,-50);
  r(0,0,240,146,'#17234280');
  r(11,6,117,136,ink);r(13,5,112,131,'#9a5638');r(19,8,103,125,'#f0cf91');
  r(24,11,91,20,shade);serial(p,'317',55,14,cream,3);
  const u=ease(t,.28,1.24);
  for(let i=0;i<8;i++){
    const y=37+12*i;
    if(i===4){r(23,y-3,94*u,12,'#b94d2b');serial(p,'24',25,y,u>.2?cream:shade,1);}
    for(let j=0;j<4;j++)r(40+j*18,y,11+noise(i*13+j)*6,2,oak);
    for(let j=0;j<4;j++)r(40+j*15,y+3,6+noise(i*9+j)*8,1,shade);
  }
  const cy=56+round(40*ease(t,.34,1.37));
  dot(p,182,cy,36,ink);dot(p,182,cy,33,rust);dot(p,182,cy,31,cream);
  dot(p,182,cy,28,wheat);mark(171,cy-20,shade,3);
  serial(p,'24·317',159,cy+5,shade,2);
  lines(p,198,cy-25,235,cy-66,2,blue,aqua);
  if(u>.86){line(123,88,142,88,cream,1);r(122,86,2,5,cream);}
}

function hallScene(p,d,t,ask) {
  const {g,r}=p;
  const x=217,y=283;
  g.drawImage(hall,x,y,240,146,0,0,240,146);
  r(0,0,240,146,'#17182928');
  const glance=ask?ease(t,.5,1.08):ease(t,.66,1.18);
  const pose=ask?(glance<.53?'press':'look'):(glance<.22?'write'+(Math.floor(t*8)%2):glance<.89?'look':'stow');
  const blink=(t>.75&&t<.87)||(t>2.71&&t<2.82);
  actor(g,'greven_'+pose+(blink&&!pose.startsWith('write')?'_blink':''),74,135-round(3*glance));
  // The physical desk masks only the coat below the working hands.
  g.save();g.beginPath();
  for(const [u,v] of [[241,383],[286,375],[285,372],[333,367],[348,392],[352,427],[244,449]])g.lineTo(u-x,v-y);
  g.closePath();g.clip();g.drawImage(hall,-x,-y);g.restore();
  const k=ask?1:ease(t,.4,1.18);
  const u=round(173-k*77),v=round(132-k*39);
  r(u-14,v-9,34,20,ink);r(u-13,v-8,32,17,cream);
  r(u-11,v-6,28,13,slate);p.mark(u-3,v-4,cream);
  const lean=ask?pulse(t,.47,1.73):ease(t,.08,.73)-ease(t,1.12,1.85);
  const px=174-round(7*lean),py=157+round(3*lean);
  smith(g,d,px,py,t,false,{eyes:lean>.4?'down':'left',brow:ask?'up':'worry',mouth:'press'});
  if(!ask){
    const a=ease(t,1.22,1.91);
    // Hand is the end of the same sleeve, in front of the apron.
    arm(p,px+3,py-57,px-6,py-37,round(u+23+a*36),round(v+5+a*17),cream,'#fff5db');
  }
  motes(p,t);
}
function proof(p,t,matched) {
  const {g,r,line,mark}=p;
  close(g,'bg_desk',-47,-34);
  r(0,0,240,146,'#2b153840');
  const align=matched?ease(t,.3,1.25):0;
  // Both plans use one engraving and centerline. A torn strip slides up
  // to complete the old elevation, right down to the lower fork of the mark.
  r(19,8,198,127,ink);r(22,7,192,124,'#c9894d');r(25,10,187,116,'#f1d698');
  r(31,17,174,102,'#7f3f35');r(32,18,172,100,'#efd398');
  for(let i=0;i<12;i++)r(38+14*i,22,1,91,'#d8b881');
  for(let i=0;i<7;i++)r(35,25+14*i,167,1,'#d8b881');
  for(let i=0;i<20;i++)r(39+8*i,58,i%3?3:6,1,oak);
  serial(p,'317',41,27,shade);
  r(40,43,34,2,oak);r(40,47,28,1,oak);
  for(let u=0;u<33;u++){
    const w=round(11+Math.pow(u/33,2)*18);
    r(118-w,19+u,w*2,1,shade);r(120-w,20+u,w*2-4,1,wheat);
  }
  r(81,50,75,4,shade);r(84,51,68,1,cream);
  r(113,25,12,77,shade);r(115,26,8,72,rust);
  dot(p,119,74,21,ink);dot(p,119,74,19,wheat);mark(105,62,shade,4);
  for(const u of [63,174]){line(u,59,u,103,oak);r(u-3,59,7,1,oak);r(u-3,103,7,1,oak);}
  const x=round(119-24*(1-align)),y=round(73+(1-align)*24+(matched?0:65*(1-ease(t,.04,.68))));
  layer(g,x,y,1,()=>{
    r(-64,0,128,40,ink);r(-62,1,124,36,cream);r(-60,2,120,33,'#283147');
    r(-58,5,116,4,iron);r(-58,13,116,1,slate);
    for(const u of [-47,42]){r(u,2,6,18,iron);r(u+1,3,2,16,ice);}
    clip(g,-21,0,42,21,()=>{
      dot(p,0,1,21,ink);dot(p,0,1,19,slate);mark(-14,-11,cream,4);
    });
    serial(p,'317',-11,22,wheat);
    for(let i=0;i<19;i++)r(i*6-52,32,2,1,iron);
  });
  if(!matched){
    const a=ease(t,.72,1.44);
    close(g,'hero_pinch',x-39-12*a,y+28+102*a);
  }else{
    const leave=ease(t,1.19,1.86);
    close(g,'greven_push',x+57+leave*9,y+6-140*leave);
    if(align===1){
      const z=ramp(t,1.26,1.82);
      if(z<1)r(96+42*z,57,2,32,'#fffbc5ab');
    }
  }
}
function count(p,t) {
  const {g,r,line,mark}=p;
  close(g,'bg_desk',-54,-50);
  r(0,0,240,146,'#2e102e33');
  r(11,13,212,118,ink);r(13,11,208,116,oak);r(17,10,200,113,cream);
  r(24,15,89,103,'#efd093');r(115,11,3,111,'#b0744c');r(119,11,3,111,wheat);
  for(let j=0;j<4;j++){
    const x=j%2?130:28,y=28+(j>>1)*45;
    for(let k=0;k<12;k++){
      if(j===3&&k===11)break;
      const a=x+(k%6)*13,b=y+Math.floor(k/6)*18;
      line(a,b+9,a+5,b,shade,2);r(a,b+13,9,1,'#be7847');
      if(j===1&&k===11){
        serial(p,'24',a-1,b+15,shade,1);
        if(t>.67)line(a-2,b+12,a+9,b+12,rust,2);
      }
    }
  }
  mark(24,12,oak,2);
  // His finger follows the old entry, then leaves the last five strokes visible.
  const k=ease(t,.22,.95),leave=ease(t,1.52,2.15);
  close(g,'greven_turn',197-round(13*k),round(-42+95*k-124*leave));
}
function waiting(p,d,t,answered) {
  const {g,r}=p;
  g.drawImage(shop,12,166,240,146,0,0,240,146);
  r(0,0,240,146,'#1e0f2445');
  light(p,74,69,44+round(3*Math.sin(t*5)),'#ff782d');
  // A smith arriving with a bundle of blanks. His outer hand carries
  // the handle up to the moment the case comes to rest on the flagstone.
  const turn=answered?ease(t,.33,1.42):0;
  prop(g,'stool',108,122);
  smith(g,d,50+round(turn*16),141,t,true,{eyes:turn>.33?'right':'down',brow:'soft',mouth:answered&&t<1.9?'talk':'calm'},null,turn>0&&turn<1?turn:0);
  const step=answered?1:ease(t,.03,.91), drop=answered?1:ease(t,.84,1.38);
  const bend=answered?0:drop-ease(t,1.41,2.15),release=answered?1:ease(t,1.42,2.1);
  const x=round(208-31*step),lift=round(3*Math.abs(Math.sin(step*Math.PI*2)));
  const palm=round(82+21*drop-9*release), cx=x+12, cy=round(88+21*drop);
  oval(p,x,130,29,5,'#1a0f2199');
  oval(p,cx,134,25,3,'#1a0f21b3');
  // Keep the feet down through two steps and a bend at the knees.
  const off=round(10*bend)-lift;
  clip(g,x-42,2,86,91+off,()=>actor(g,'carrier',x,128+off));
  for(const sign of [-1,1]) {
    const foot=round(5*Math.max(0,sign*Math.sin(step*2*Math.PI)));
    clip(g,x+(sign<0?-40:0),93+off,40,45,()=>actor(g,'carrier',x,128-foot));
  }
  layer(g,cx-23,cy,.41,()=>toolbox(g,0,0));
  if(release<1) {
    lines(p,x+8,66+off,x+10,palm-5,7,shade,slate);
    glove(p,cx,palm);
  }
  motes(p,t);
}
// The line the player repaired is the same one the basket rolls down.
// Keep the sky and steel palette from the playable pump bench.
function crossing(p,d,t,shore) {
  const {g,r,line,bolt,mark}=p;
  mountains(p,true);
  const run=shore?1:ease(t,0,1.96);
  const x=round(149-run*76),y=round(16+14*run);
  line(0,42,240,0,ink,4);line(0,42,240,0,iron,1);
  line(0,47,240,5,shade,2);
  for(const a of [5,227]) {
    timber(p,a,19,13,120);r(a-4,32,20,7,slate);bolt(a+4,36);
  }
  const swing=round((1-run)*Math.sin(t*5)*6);
  const dip=round(3*pulse(t,1.58,2.12));
  for(const a of [-34,34]){
    lines(p,x,y+4,x+a+swing,y+36+dip,2,slate,iron);
    lines(p,x+a+swing,y+36+dip,x+a+swing,y+81+dip,4,slate,iron);
  }
  dot(p,x,y,8,ink);dot(p,x,y,6,iron);bolt(x,y);
  layer(g,x+swing,y+dip,1,()=>{
    clip(g,-36,10,72,61,()=>actor(g,'old_side',0,133+round(Math.sin(t*2)),true));
    for(let i=0;i<3;i++)timber(p,-40,59+i*9,81,10);
    for(const u of [-36,29]){
      r(u,58,7,30,ink);r(u+1,58,4,28,slate);bolt(u+3,62);bolt(u+3,83);
    }
    mark(-7,67,cream,2);
    const lift=shore?ease(t,.26,1.14)-.25*ease(t,1.36,2.06):0;
    arm(p,-12,50,-11,62,13+round(11*lift),58-round(12*lift),'#274547','#597372');
    for(let j=0;j<3;j++)r(2+11*lift,54+j*3-12*lift,12,2,j===1?'#c49176':'#fae5cb');
  });
  for(let j=0;j<3;j++)timber(p,0,121+j*10,240,11);
  for(let i=0;i<15;i++)r(11+i*17,122,6,2,wheat);
  oval(p,169,138,28,4,'#150e1c88');
  const step=shore?ease(t,.56,1.23):0;
  smith(g,d,205-52*step,138,t,false,{eyes:'left',mouth:shore&&t<1.3?'part':'calm'},null,step>0&&step<1?step:0);
  motes(p,t);
}

function sample(p,t,join) {
  const {g,r,line}=p;
  for(let i=0;i<10;i++)timber(p,-6,16*i,252,16);
  r(18,19,204,107,shade);r(22,16,196,107,'#633746');r(26,21,188,95,'#853c3e');
  for(const a of [25,213])for(let y=25;y<114;y+=6)r(a,y,2,3,wheat);
  // A fracture pulls apart along matching, irregular facets. The sleeve
  // slips over the gap, with clearance either side of the metal.
  const gap=join?1:ease(t,.67,1.18),cap=join?ease(t,.45,1.61):0;
  for(const dir of [-1,1]) {
    const x=120+dir*round(11*gap);
    for(let j=-19;j<=19;j++){
      const k=round(Math.sin(j*.35)*5+Math.sin(j*.9)*2);
      const edge=x+dir*(59+Math.min(0,12-Math.abs(j)));
        r(Math.min(edge,x+k),66+j,Math.abs(edge-x-k),1,ink);
      if(Math.abs(j)>17)continue;
      const c=j<-14?ice:j<-10?iron:j<8?slate:j<10?iron:'#303153';
      r(Math.min(edge,x+k)+2,66+j,Math.abs(edge-x-k)-4,1,c);
      r(x+k+(dir>0?1:-3),66+j,2,1,j%4?rust:wheat);
    }
    for(let j=0;j<4;j++){
      const u=x+dir*(20+j*9);
      line(u,52,u-9,72,'#bdd2da54',2);
    }
    p.bolt(x+43*dir,66);
  }
  if(join){
    const y=round(45-83*(1-cap));
    r(94,y,52,45,ink);r(96,y+2,48,41,'#735449');
    for(const j of [98,134]){
      r(j,y+3,8,38,iron);r(j+1,y+3,2,25,ice);r(j,y+36,7,3,slate);
      p.bolt(j+4,y+21);
    }
    for(let j=0;j<5;j++)r(107+j*5,y+3,3,37,j%2?rust:wheat);
    close(g,'greven_turn',130,y-24-108*ease(t,1.46,2.2));
  } else {
    close(g,'hero_pinch',58-round(11*gap),98+round(96*ease(t,1.25,2.13)));
  }
}
function stamp(p,d,t) {
  const {g,r,line,mark}=p;
  for(let j=0;j<10;j++)timber(p,0,j*16,240,16);
  const second=d.joint==='轻铁衬套';
  oval(p,121,114,112,12,'#190e27b5');
  // A copper bead and iron band agree with the joint that passed the trial.
  r(3,42,240,62,ink);r(4,45,236,55,shade);r(6,46,234,46,slate);
  r(4,46,236,6,iron);r(4,48,236,2,ice);r(4,89,236,2,iron);
  for(const x of [22,187]) {
    r(x,32,31,81,ink);r(x+2,35,27,75,second?iron:oak);
    r(x+4,37,22,8,second?ice:wheat);r(x+3,99,25,8,second?slate:rust);
    for(const u of [x+8,x+20])p.bolt(u,70);
    if(!second)line(x+13,35,x+13,109,shade,3);
  }
  const u=ease(t,.21,1.18)-ease(t,1.45,2.18);
  for(const x of [88,150]) {
    dot(p,x,70,24,ink);dot(p,x,70,22,x===88?'#bd7747':wheat);
    dot(p,x,70,18,x===88?oak:rust);
    if(x===88||t>=1.18)mark(x-10,61,x===88?wheat:cream,3);
  }
  const y=round(-74+130*u);
  r(137,y-49,26,69,ink);r(141,y-46,18,64,slate);r(143,y-45,4,63,iron);
  r(128,y+5,45,21,ink);r(130,y+7,41,15,iron);r(130,y+9,41,3,ice);
  if(t>=1.18){
    const v=ramp(t,1.18,1.59);
    for(let j=0;j<14 && v<1;j++)r(150+Math.cos(j*2.3)*(23+v*36),73+Math.sin(j*2.3)*(22+v*31),2,2,cream);
    light(p,150,70,32,cream);
  }
}
function toll(p,t) {
  const {g,r,line,mark}=p;
  mountains(p,false);
  for(let i=0;i<14;i++){
    const x=18*i-8,y=104+round(noise(i)*22);
    r(x,y,23,146-y,ink);
    for(let j=0;j<10;j++)r(x+j-1,y-j,24-2*j,1,'#513044');
    for(let j=0;j<3;j++)r(x+3+j*6,y+2,3,6,noise(i*7+j)>.5?rust:wheat);
  }
  for(let i=0;i<2;i++)timber(p,0,9*i,240,10);
  for(const x of [27,202]) {
    timber(p,x,0,14,146);p.bolt(x+7,9);
  }
  lines(p,38,11,65,69,6,oak,rust);lines(p,202,11,166,69,6,oak,rust);
  const hit=Math.max(pulse(t,.3,1.06),pulse(t,1.81,2.57));
  const motion=round(hit*(t<1.45?-1:1)*32);
  const offset=round(motion*.14);
  layer(g,120+offset,0,1,()=>{
    r(-6,8,12,22,ink);r(-3,10,6,18,iron);p.bolt(0,16);
    for(let j=0;j<76;j++){
      const w=round(16+16*Math.sqrt(Math.min(j/17,1))+16*(j/76)**4);
      r(-w,25+j,w*2,1,ink);r(-w+2,25+j,w*2-4,1,oak);
      r(-w+4,25+j,w,1,rust);r(-w+10,25+j,7,1,wheat);r(w-7,25+j,4,1,'#6e3541');
      if(j%6===0)r(-w+20,25+j,7,1,'#d2814c');
    }
    for(const y of [42,80,89]){r(-35,y,70,5,shade);r(-34,y,68,2,wheat);}
    dot(p,0,63,16,shade);dot(p,0,63,14,wheat);mark(-10,55,shade,3);
    oval(p,0,101,54,11,ink);oval(p,0,103,50,8,shade);
    lines(p,-3,96,motion,117-Math.abs(motion)*.4,5,slate,iron);
    dot(p,motion+3,119-Math.abs(motion)*.4,10,ink);dot(p,motion+3,119-Math.abs(motion)*.4,8,wheat);
    r(motion,115-Math.abs(motion)*.4,6,4,cream);
    for(let j=-10;j<11;j++)r(j*5-2,95+round(j*j*.04),6,4,wheat);
  });
  for(const a of [.68,2.19]){
    const v=ramp(t,a,a+.84);
    if(v<=0||v>=1)continue;
    g.strokeStyle='#ffe49b';g.globalAlpha=.7*(1-v);g.lineWidth=1;
    g.beginPath();g.ellipse(120,96,48+114*v,5+33*v,0,0,2*Math.PI);g.stroke();g.globalAlpha=1;
  }
}
function reply(p,t) {
  const {r,line}=p;
  mine(p);
  for(const a of [150,201]){r(a,4,10,138,ink);r(a+2,4,6,140,iron);}
  wheel(p,178,63,43,t*.7,true);
  r(166,47,23,29,ink);r(168,49,19,25,slate);p.mark(171,56,cream,2);
  for(let i=0;i<8;i++)r(140,110+i*4,95,3,shade);
  timber(p,116,118,121,16);
  const k=Math.max(...[.6,1.07,1.78].map(at=>pulse(t,at-.16,at+.16)));
  miner(p,39,117,true,t,0,.75,true);
  const x=86+round(21*k),y=79-round(5*k);
  lines(p,72,93,x+5,y+5,4,oak,wheat);
  r(x-6,y-5,24,14,ink);r(x-5,y-4,22,11,slate);r(x-3,y-3,19,3,ice);
  if(k>.88)for(let j=0;j<3;j++)line(119,70+j*4,129,63+j*10,cream);
  motes(p,t,ice);
}
function fourth(p,t) {
  const {g,r,line}=p;
  close(g,'bg_desk',-41,-29);
  r(0,0,240,146,'#23193154');
  r(18,18,210,115,ink);r(20,15,205,113,oak);r(28,10,185,109,'#d5a574');r(29,11,182,104,cream);
  for(let i=0;i<4;i++){
    const x=38+i*42;
    r(x,21,38,81,'#955231');r(x+2,23,34,77,'#f3cf91');
    serial(p,String(i+1),x+15,28,shade);
    for(let j=0;j<4;j++)r(x+5,53+12*j,28,1,'#d79e68');
  }
  const w=ease(t,.94,1.87);
  r(169,47,28,45,'#eabe75');
  const strokes=[[175,52,173,79],[185,50,174,69],[177,67,188,80],[178,83,193,75],[171,86,192,87]];
  let u=177,v=50;
  for(let i=0;i<strokes.length;i++){
    const [x,y,a,b]=strokes[i],q=ramp(w*strokes.length,i,i+1);
    if(q>0){u=x+(a-x)*q;v=y+(b-y)*q;line(x,y,u,v,slate,2);}
  }
  const up=1-ease(t,.22,.94)+ease(t,1.91,2.65);
  line(u,v-142*up,u+24,v-34-142*up,ink,3);
  line(u+3,v-5-142*up,u+24,v-35-142*up,rust,2);
  close(g,'greven_turn',u+15,v-25-142*up);
  light(p,19,15,50,wheat);motes(p,t);
}

// A lamp at boot height. Re-use the original shaft and miners from "第三声".
// Keep the fastener from the actual job, including when replaying old saves.
function fastening(p,x,y,bracket){
  const {r,line,bolt}=p;
  if(bracket){
    lines(p,x-38,y+19,x-10,y-5,5,rust,wheat);
    r(x-44,y-11,9,36,ink);r(x-42,y-9,5,32,rust);
    for(const v of [-5,18])bolt(x-40,y+v);
    r(x-42,y-10,47,8,ink);r(x-38,y-9,41,4,rust);r(x-38,y-9,38,1,cream);
  }else{
    lines(p,x-38,y-20,x,y-15,3,oak,wheat);
    for(let i=0;i<4;i++)line(x-53,y-26+4*i,x-31,y-23+4*i,wheat,3);
    lines(p,x,y-14,x,y-4,3,oak,cream);
    line(x-4,y-9,x+4,y-7,cream,3);
    line(x-4,y-6,x+4,y-4,wheat,3);
  }
}
function tie(p,d,t){
  const {g,r,line}=p;
  mine(p);
  timber(p,48,-4,21,157);
  const x=100,y=round(39+8*ease(t,.05,.92));
  fastening(p,x,y-13,d.bracket);
  light(p,x,y,42,aqua);
  lamp(p,x,y,aqua);
  // Light reaches the knot as the hand lets go.
  for(let i=0;i<66;i++)r(x-3-i*.52,y+8+i,6+i*1.04,1,'#6adeff22');
  timber(p,0,121,240,24);
  oval(p,x,128,53,6,'#76eee94d');
  lines(p,-6,110,111,124,5,oak,wheat);
  for(let i=0;i<4;i++)lines(p,87+4*i,117,84+4*i,127,3,oak,y>44?ice:wheat);
  const back=ease(t,.95,1.85);
  layer(g,172,139,1,()=>{
    miner(p,0,0,false,t,back,0,false,true);
    arm(p,14,-29,42-3*back,-54+28*back,67-25*back,y-153+53*back,slate,iron);
  },true);
  line(97,y-13,103,y-13,cream,1);
  motes(p,t,ice);
}
function boot(p,x,y){
  layer(p.g,x,y,1,()=>{
    const {r,line}=p;
    r(-20,-147,40,136,ink);r(-16,-147,32,119,slate);r(9,-143,4,92,iron);
    r(-23,-71,48,54,ink);r(-20,-68,42,49,oak);
    r(-24,-67,49,10,shade);r(-21,-65,43,5,rust);
    r(-19,-48,40,9,shade);r(8,-49,10,10,wheat);r(10,-47,6,6,shade);
    for(let i=0;i<3;i++)line(-12,-36+i*5,21,-40+i*5,rust,2);
    oval(p,15,-15,38,16,ink);oval(p,15,-16,34,12,oak);
    r(-22,-26,38,15,oak);r(26,-25,19,4,rust);r(29,-25,10,2,cream);
    r(-23,-9,77,10,ink);r(-20,-8,71,4,'#72423d');
    r(-20,-4,18,2,aqua);r(18,-4,32,2,aqua);
  });
}
function stride(p,d,t){
  const {r}=p;
  mine(p);
  for(let i=0;i<4;i++)timber(p,-4,70+i*20,250,20);
  oval(p,115,107,110,24,'#5cedff35');light(p,113,99,80,aqua);
  lines(p,95,68,118,160,8,oak,wheat);
  for(let i=0;i<5;i++)lines(p,92+i,98+5*i,117+i,93+5*i,4,oak,ice);
  for(const [a,b,y,start,end] of [[.08,.90,91,31,187],[.84,1.74,128,-60,153],[1.75,2.6,91,187,321]]){
    if((a===.08&&t>=1.75)||(a===1.75&&t<1.75))continue;
    const x=round(start+(end-start)*ease(t,a,b)),lift=pulse(t,a,b);
    oval(p,x+14,y,44-round(13*lift),5,'#190f2780');
    boot(p,x,y-round(lift*42));
  }
}
function soup(p,d,t){
  const {r,g,line}=p;
  mine(p);
  const lower=ease(t,.35,1.13), letGo=ease(t,1.2,2.24);
  const y=round(101+20*lower),x=118;
  light(p,117,39,60,aqua);lamp(p,117,39,aqua);
  miner(p,48,144,true,t,1-lower,0,true,true);
  layer(g,184,144,1,()=>miner(p,0,0,false,t,lower,0,true,true),true);
  timber(p,-4,132,250,23);
  oval(p,x,138,43,6,shade);
  // The far hand braces the back rim until the pot is on the bench.
  arm(p,63,111,81-13*letGo,102,110-42*letGo,y-16+11*letGo,oak,rust);
  for(const u of [-41,29]){
    r(x+u,y-7,13,12,ink);r(x+u+2,y-5,9,7,rust);r(x+u+4,y-4,6,4,shade);
  }
  oval(p,x,y+4,32,15,ink);oval(p,x,y+3,29,13,rust);
  r(x-32,y-7,65,12,ink);r(x-30,y-7,60,12,oak);
  r(x-25,y+4,8,5,wheat);r(x-21,y+10,10,2,cream);
  oval(p,x,y-8,34,10,ink);oval(p,x,y-8,32,8,wheat);
  oval(p,x,y-8,29,6,shade);oval(p,x,y-6,27,5,'#f18c3a');
  for(let i=0;i<12;i++)r(x-20+i*3.3,y-7+Math.sin(i*4)*3,3,2,i%3?cream:'#799548');
  for(let j=0;j<3;j++)for(let i=0;i<11;i++){
    const h=(i*3+t*14)%33;
    r(x+13*(j-1)+Math.sin(h*.2+j+t)*3,y-10-h,3,4,h<20?'#fff4be72':'#fff8de35');
  }
  arm(p,32,114,44,129,85-18*letGo,y-3+7*letGo,oak,rust);
  const dip=ease(t,1.25,1.95),lift=ease(t,2,2.76);
  const bx=135-8*dip-10*lift, by=94+19*dip-22*lift;
  const handX=158-6*dip-5*lift, handY=by-9;
  line(bx,by,handX+5,handY-3,ink,5);line(bx,by,handX+5,handY-3,iron,2);
  oval(p,bx,by,9,5,ink);oval(p,bx,by,7,3,iron);
  oval(p,bx,by-2,7,2,lift>0?wheat:slate);
  arm(p,197,115,174,126,handX+4,handY,slate,iron);
  motes(p,t);
}
const shots={
  ...breadViews({street,driver,smith,arm,layer,oval,motes,ease}),
  tie,stride,soup,
  cable:(p,d,t)=>crossing(p,d,t,false),return:(p,d,t)=>crossing(p,d,t,true),
  sample:(p,d,t)=>sample(p,t,false),joint:(p,d,t)=>sample(p,t,true),
  stamp,ring:(p,d,t)=>toll(p,t),reply:(p,d,t)=>reply(p,t),fourth:(p,d,t)=>fourth(p,t),
  release,thread:(p,d,t)=>thread(p,t),depart,
  listen:(p,d,t)=>gallery(p,d,t,false),answer:(p,d,t)=>gallery(p,d,t,true),
  litter,list:(p,d,t)=>manifest(p,t),
  clerk:(p,d,t)=>hallScene(p,d,t,false),proof:(p,d,t)=>proof(p,t,false),
  match:(p,d,t)=>proof(p,t,true),count:(p,d,t)=>count(p,t),ask:(p,d,t)=>hallScene(p,d,t,true),
  wait:(p,d,t)=>waiting(p,d,t,false),bench:(p,d,t)=>waiting(p,d,t,true),
};
export function take(canvas,shot,d,t){
  const g=canvas.getContext('2d');
  g.save();g.imageSmoothingEnabled=false;g.fillStyle=ink;g.fillRect(0,0,240,146);
  try {
    if(shot.startsWith('reins-'))drawReins(pen(g),shot,d,t,shop,street);
    else shots[shot](pen(g),d,t);
  } finally { g.restore(); }
}
