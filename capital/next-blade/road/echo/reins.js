import { figure } from '../../../forge/people.js';
import { prop,close } from '../../show.js';
import { dressGuard } from '../../second-scenes/guard.js';
import { timber } from '../rescue-art.js';

const ink='#221625',edge='#572b2d',belt='#a45d3c',honey='#eab161',sun='#ffedab';
const round=Math.round;
function ease(t,a,b) {
  const s=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return s*s*(3-2*s);
}
function strap({line},pts,w=2) {
  for(const [n,c] of [[w+2,ink],[w,belt],[1,honey]])for(let i=2;i<pts.length;i+=2){
    const d=n===w+2?-1:0;
    line(pts[i-2]+d,pts[i-1]+d,pts[i]+d,pts[i+1]+d,c,n);
  }
}
// The original wagon horse bears the lion. Lea's saddle cloth has her
// company's white feather on it, visible when she steps past the door.
function feather({r,line}) {
  const blues=['#152545','#283d67','#36629b'];
  for(let j=0;j<3;j++){
    r(68+j,61+j,36-2*j,24,blues[j]);
    for(let i=0;i<8-j;i++)r(68+j+i,85+j+i,36-2*(i+j),1,blues[j]);
  }
  line(73,86,98,66,'#1d315a',3);
  for(let i=0;i<19;i++){
    const x=77+i,y=84-i,w=round(Math.sin(Math.PI*i/19)*5);
    r(x,y-w-1,1,w+2,'#fff1c7');
    if(i%5)r(x,y,1,w,'#b7ddeb');
  }
  line(75,86,94,67,'#f5feff',2);
  for(const x of [72,98])r(x,64,2,2,honey);
}
function glove({r},x,y) {
  r(x-5,y-4,10,8,ink);r(x-4,y-5,7,10,ink);r(x-4,y-3,8,6,edge);
  for(let j=-3;j<3;j+=2)r(x-3,y+j,4,1,belt);
  r(x-1,y-4,4,2,belt);r(x-1,y-4,2,1,honey);
}

// A fixed stance keeps the door handle in the right gauntlet. The horse
// stays outside. The nearer of Lea's two gloved hands is her left.
const guard=dressGuard({x:0,y:0,dy:0,gait:{pose:{dir:'down'}}},false);
// The turn is above the collar. Raising the arm never moves the feet or grip.
const glance=dressGuard({x:0,y:0,dy:0,gait:{pose:{dir:'side',face:-1}}},false);
glance.guard.look('side',false);glance.guard.halt();
const leftHand=[[19,-37],[16,-35],[12,-35],[3,-38],[-5,-41],[-9,-43],
  [-15,-48],[-12,-45],[-9,-42],[-1,-37],[10,-38],[17,-38]];
function door(p,t,shop,street) {
  const {r,line,g,bolt}=p;
  g.drawImage(shop,265,180,183,146,57,0,183,146);
  r(0,0,240,146,'#2812224d');
  g.drawImage(street,12,665,229,134,4,0,197,128);
  r(4,0,195,128,'#ffdf9154');
  r(53,107,72,6,'#53304554');
  g.save();g.translate(88,110);g.scale(.57,.57);
  prop(g,'horse0',0,0);g.restore();feather(p);
  r(4,0,195,128,'#ffe3bd2b');
  for(let i=0;i<12;i++)r((34+i*73+9*t)%147,(124+i*37-8*t)%117,1,1,sun);

  timber(p,0,124,240,22);
  timber(p,0,-8,23,140);timber(p,193,-8,16,140);
  const x=round(178-7*ease(t,0,.37));
  timber(p,x-22,-6,43,131);
  for(const y of [21,93]){
    r(x-21,y,41,7,ink);r(x-20,y+1,39,4,'#566079');
    bolt(x-13,y+3);
  }
  r(x-22,44,5,16,ink);r(x-21,45,3,14,honey);
  r(0,0,240,7,ink);r(0,0,240,4,edge);
  const bx=round(28+7*Math.sin(10*t)*Math.exp(-1.65*t));
  line(28,4,bx,15,ink,2);r(bx-4,13,10,8,ink);r(bx-6,19,14,4,ink);
  r(bx-3,14,8,7,honey);r(bx-5,20,12,2,honey);r(bx-2,15,2,4,sun);r(bx,23,2,2,honey);
  const step=ease(t,.47,1.82),u=round(113-step*49),v=round(129+step*10);
  const f=step===0||step===1?-1:(Math.floor(step*12)+3)%12;
  const [ax,ay]=leftHand[f]||[7,-37],hx=u+ax,hy=v+ay;
  for(const [a,b] of [[x,128],[u,v]]){r(a-20,b-2,40,5,'#210f2a87');r(a-15,b-4,30,9,'#210f2a48');}
  line(137,59,136,71,ink,2);line(136,71,119,87,ink,2);
  line(119,87,hx,hy,ink,2);line(119,87,hx,hy,honey,1);
  const nod=2*Math.sin(ease(t,1.1,1.6)*Math.PI);
  const mood={eyes:'left',brow:'soft',mouth:t<2.85&&Math.floor(t*7)%2?'breath':'corner'};
  guard.pose={arm:'hold',face:mood};
  glance.mood=mood;glance.fx={head:[0,nod]};
  g.save();g.beginPath();g.rect(x-34,46,80,100);g.clip();
  guard.draw(g,x,128,t);g.restore();
  g.save();g.beginPath();g.rect(x-34,4,80,42);g.clip();
  glance.draw(g,x,128,t);g.restore();
  figure.draw(g,f<0?'lea_side':'lea_side'+f,u,v,{t,walking:f>=0,face:t>2?'smile':'calm'});
  const sag=round(6*Math.sin(t*5)*step*(1-step));
  strap(p,[hx,hy,hx+3,hy+12,hx+9+sag,hy+18,hx+15+sag,hy+15,hx+13,hy+2,hx,hy-1]);
  glove(p,hx,hy);
}

// Round, tapered sleeves drawn on the same grid as the standing sprites.
function cap({r},x,y,w,c) {
  for(let j=-w;j<=w;j++){
    const d=round(Math.sqrt(w*w-j*j));
    r(x-d,y+j,2*d+1,1,c);
  }
}
function sleeve(p,x,y,u,v,cloth,a,b) {
  const n=Math.max(1,round(Math.hypot(u-x,v-y)));
  for(let l=0;l<4;l++)for(let j=0;j<=n;j++){
    const k=j/n,w=round(a+(b-a)*k);
    cap(p,x+(u-x)*k,y+(v-y)*k-(l>1?l-1:0),[w+1,w,w-1,1][l],cloth[l]);
  }
}
const coat=[ink,'#133641','#186462','#46917b'];
const linen=[ink,'#a496a1','#e1dce5','#fff9e8'];
const shirt=[ink,'#ae7956','#edbe78','#ffe9ae'];
const palm=[ink,'#4a2525','#7f3f25','#b16c35'];
function write(p,x,y,flip=false) {
  const {g,r}=p;
  g.save();g.translate(round(x),round(y));if(flip)g.scale(-1,1);
  cap(p,1,1,6,ink);cap(p,1,1,5,edge);cap(p,0,1,4,'#7d402c');
  for(let j=-4;j<4;j+=3){r(-5,j,6,3,ink);r(-5,j,5,2,belt);r(-4,j,3,1,'#cc7b3d');}
  r(-3,-6,5,4,edge);r(-3,-5,3,2,'#c6824a');r(1,-4,3,2,belt);
  g.restore();
}
function charcoal({line},x,y){
  line(x-1,y-1,x+12,y-23,ink,3);line(x,y-2,x+12,y-22,'#716077');
}
function paper(p,d,t,shop) {
  const {r,g,line}=p;
  g.drawImage(shop,0,146,240,146,0,0,240,146);
  r(0,0,240,146,'#30132d68');
  const slip=ease(t,.91,1.32),reach=ease(t,.97,1.32),look=ease(t,1.48,1.92);
  const pass=ease(t,.08,.56),away=ease(t,.61,.98);
  figure.draw(g,'finn_down',111,109,{t:t+.5,face:{eyes:t<1?'right':'down',mouth:'calm'},head:[0,2*slip]});
  figure.draw(g,d.hero+'_side',56,121,{t:t+.35,flip:true,head:[2*reach,2*(1-look)],face:{eyes:look?'right':'down',mouth:'corner'}});
  figure.draw(g,'lea_side',170,121,{t,head:[-look,2-2*look],face:{mouth:look?(t<3&&Math.floor(t*7)%2?'talk':'corner'):'calm'}});
  for(let i=0;i<4;i++)timber(p,-5,80+18*i,250,18);
  const x=128-17*slip,y=86+7*slip;
  r(x-35,y+3,72,31,'#25102682');r(x-36,y-1,72,33,edge);r(x-35,y,70,29,'#fff0be');
  r(x-35,y+29,70,2,'#dc9956');r(x-33,y+2,6,5,'#26726b');r(x-31,y+3,2,3,'#ffecb4');
  line(x-11,y+7,x+19,y+7,edge,2);r(x+12,y+3,2,11,edge);r(x+17,y+5,4,5,belt);
  const written=round(12*ease(t,2.22,2.73));
  for(let i=0;i<written;i++)r(114+i,113+Math.sin(1.6*i)*2,2,2,edge);
  // Finn releases the pencil before the paper slides. Its tip doesn't
  // touch the paper again until the smith's hand has stopped the slide.
  const q=ease(t,.62,.92),lift=ease(t,1,1.25)-ease(t,1.83,2.23)+ease(t,2.75,3.18);
  const tx=116+6*pass-8*q+written,ty=87+9*pass+17*q-14*lift;
  const fx=117+6*pass-3*away,fy=76+9*pass-10*away;
  sleeve(p,127,68,fx,fy,shirt,5,4);write(p,fx,fy,true);
  const ex=152-4*q,ey=79+9*q;
  sleeve(p,155,67,ex,ey,coat,5,5);
  sleeve(p,ex,ey,tx+12,ty-12,coat,5,3);
  sleeve(p,tx+16,ty-12,tx+14,ty-12,[ink,edge,belt,honey],4,4);
  charcoal(p,tx,ty);write(p,tx+8,ty-12);
  const hx=176,hy=91+round(1.5*Math.sin(t*3));
  strap(p,[hx,hy,171,115,178,126,190,124,196,110,192,95,hx,hy]);
  strap(p,[hx,hy,190,91,226,82,241,86]);
  sleeve(p,179,66,184,78,coat,6,6);sleeve(p,184,78,hx+1,hy-4,coat,6,4);
  line(hx-2,hy-9,hx+7,hy-5,honey,2);write(p,hx,hy);
  const a=46+8*reach,b=82+8*reach,m=61+20*reach,v=87+12*reach;
  sleeve(p,49,66,a,b,linen,6,5);
  sleeve(p,a,b,m-8,v,linen,6,4);
  line(a-4,b-4,a+2,b-6,'#968593');line(a-4,b-1,a+4,b-3,'#aea0aa');
  sleeve(p,m-12,v-2,m-5,v,palm,4,4);
  if(reach>.1)r(m-4,v+5,17,3,'#3c1f2776');
  cap(p,m,v,6,ink);cap(p,m,v,5,edge);cap(p,m-1,v-1,4,belt);
  for(let j=-4;j<5;j+=3){
    const len=round(3+(7-Math.abs(j*.7))*reach);
    r(m+1,v+j,len,3,ink);r(m,v+j,len,2,belt);r(m+1,v+j,len-2,1,'#d68e57');
  }
  line(m-2,v-5,m+3,v-7,edge,3);line(m-2,v-5,m+3,v-7,'#cc7941',2);
}
function mark(p,d,t) {
  const {g,line,r}=p;
  close(g,'bg_table',-78,0);
  const y=round(76+82*(1-ease(t,0,.48)));
  if(d.notebook){
    close(g,'book_open',112,y);
    r(48,y-33,54,66,'#e7d1a6');r(122,y-33,52,66,'#ede1bf');
    for(let j=0;j<29;j++){
      const w=j<13?13:round(Math.sqrt((29-j)/16)*13);
      r(76-w,y-18+j,2*w+1,1,edge);r(77-w,y-18+j,2*w-1,1,honey);
      if(j>1&&j<27)r(78-w,y-18+j,2*w-3,1,'#334476');
    }
    r(72,y-11,9,13,sun);r(70,y,13,3,sun);
    for(let i=-1;i<=1;i++)r(75+4*i,y-13,3,4,sun);
    r(75,y-2,3,3,'#334476');
    for(let i=0;i<2;i++){
      r(56,y+18+i*5,35-i*11,1,'#9e7358');
      r(126,y+18+i*5,31+i*5,1,'#9e7358');
    }
  } else close(g,'order_one',126,y-42);
  const cx=d.notebook?144:110,cy=y+1;
  const loop=[[-10,-17],[-6,5],[-3,10],[2,12],[8,11],[11,7],[10,2],
    [7,-2],[-9,-15],[-10,-9],[5,2],[6,6],[3,7],[-1,6],[-4,-12],[3,-16],[9,-16]];
  const k=ease(t,1.12,2.83)*(loop.length-1);
  let x=cx+loop[0][0],v=cy+loop[0][1];
  for(let i=1;i<=Math.ceil(k);i++) {
    const f=Math.min(1,k-i+1),u=x+(cx+loop[i][0]-x)*f,w=v+(cy+loop[i][1]-v)*f;
    line(x,v,u,w,edge,2);x=u;v=w;
  }
  const away=1-ease(t,.55,1.12)+ease(t,2.85,3.62);
  x+=85*away;v+=157*away;
  line(x,v,x+30,v-42,ink,5);line(x+1,v,x+31,v-42,'#766477',2);
  close(g,'finn_pinch',x+19,v+2,true);
  line(x+20,v-26,x+31,v-43,ink,5);line(x+21,v-26,x+32,v-43,'#91808a',2);
  line(x,v,x+9,v-13,ink,4);line(x+2,v-3,x+10,v-14,'#756574',1);
}

export function drawReins(p,shot,data,t,shop,street) {
  if(shot==='reins-door')door(p,t,shop,street);
  if(shot==='reins-paper')paper(p,data,t,shop);
  if(shot==='reins-mark')mark(p,data,t);
}
