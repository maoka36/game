// The foot of every prop is (0,0). Cache the masonry, timbers and tile work
// on one transparent canvas per kind. Only lights, flags and sparks move.
import { inkText } from '../pixel/pixel-text.js';

const edge='#241725', black='#171527', iron='#3c334a', brass='#eba951', light='#ffe3a0';
const timber='#562c31', oak='#93503c', pine='#c27948', clay='#df9864', cream='#fae3b4';
const slate=['#222139','#2d3852','#425073','#54678c','#7388ab'];
const red=['#401f2f','#642e39','#923d3a','#b85440','#e48956'];
const caches=new Map();
const hash=i=>Math.abs(Math.sin(i*1.273+3.92)*1234.17)%1;
const round=Math.round;
function tools(g) {
  const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(round(x),round(y),w,h);};
  function line(x,y,u,v,c,w=1){
    const n=Math.max(1,Math.abs(x-u),Math.abs(y-v));
    for(let i=0;i<=n;i++)r(x+(u-x)*i/n,y+(v-y)*i/n,w,w,c);
  }
  function oval(x,y,rx,ry,c){
    for(let j=-ry;j<=ry;j++){
      const a=round(rx*Math.sqrt(1-j*j/(ry*ry)));
      r(x-a,y+j,2*a+1,1,c);
    }
  }
  function post(x,y,w,h){
    r(x,y,w,h,edge);r(x+1,y+1,w-2,h-2,timber);
    r(x+1,y+1,w-3,h-3,oak);
    if(h>w){
      r(x+1,y+1,1,h-3,pine);
      for(let i=4;i<h-3;i+=10)r(x+2,y+i,1,3,timber);
    }else{
      r(x+1,y+1,w-3,1,pine);
      for(let i=4;i<w-4;i+=13)r(x+i,y+2,3,1,timber);
    }
  }
  function masonry(x,y,w,h){
    const colors=['#736075','#937879','#89717a','#685770','#786783'];
    r(x,y,w,h,'#3b3048');
    for(let k=0;k<h-3;k+=5){
      for(let j=k%10?-5:0;j<w;j+=10){
        const l=Math.max(j,0),len=Math.min(j+9,w)-l;
        if(len<=0)continue;
        const a=hash(x+y+k*17+j);
        r(x+l,y+k,len,4,colors[Math.floor(a*5)]);
        r(x+l,y+k,len,1,a>.55?'#bd9c90':'#a58a90');
        if(len>4)r(x+l+2,y+k+2,2,1,a>.4?'#57485d':'#9f8684');
      }
    }
    r(x+w-4,y,4,h,'#21173355');r(x,y+h-2,w,2,edge);
  }
  function roof(x,y,w,rows,palette,step){
    for(let j=0;j<rows;j++){
      const l=x+(rows-1-j)*step,n=w-2*(l-x),top=y+j*4;
      if(n<=2)continue;
      r(l-2,top-1,n+4,7,palette[0]);
      for(let i=j%2?-3:0;i<n;i+=6){
        const a=Math.max(i,0),b=Math.min(i+5,n)-a;
        if(b<=0)continue;
        const shade=hash(x+j*53+i);
        r(l+a,top,b,4,palette[1]);
        r(l+a,top,b,3,palette[shade>.68?2:3]);
        r(l+a,top,Math.min(3,b),1,palette[4]);
      }
      r(l-1,top+2,2,2,palette[4]);
    }
    r(x-2,y+rows*4,w+4,3,edge);r(x,y+rows*4,w,1,palette[1]);
  }
  function windowAt(x,y,w=13,h=17){
    r(x-2,y-2,w+4,h+5,timber);r(x,y,w,h,edge);
    r(x+2,y+1,w-4,h-3,'#ef8133');r(x+2,y+3,w-4,h-6,brass);
    r(x+2,y+5,w-6,h-9,light);r(x+(w>>1),y,1,h,timber);r(x,y+6,w,1,timber);
    r(x-3,y+h,w+6,2,oak);r(x-2,y+h,w+4,1,clay);
  }
  function wheel(x,y,n,angle=0){
    oval(x,y,n,n,edge);oval(x,y,n-2,n-2,pine);oval(x,y,n-3,n-3,'#382337');
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4+angle;
      line(x,y,x+round((n-3)*Math.cos(a)),y+round((n-3)*Math.sin(a)),oak,2);
    }
    oval(x,y,4,4,edge);oval(x,y,3,3,brass);r(x-1,y-1,3,3,oak);r(x-1,y-2,2,1,light);
  }
  function crate(x,y){
    r(x,y,17,15,edge);r(x+1,y+1,15,13,timber);
    for(let i=0;i<4;i++)r(x+1+4*i,y+1,3,13,oak);
    for(const j of [1,12])r(x+1,y+j,15,2,pine);
    line(x+2,y+11,x+14,y+2,pine,2);
    r(x+1,y+1,2,1,light);
  }
  return {r,line,oval,post,masonry,roof,windowAt,wheel,crate};
}

function inn({r,line,oval,post,masonry,roof,windowAt,crate}){
  oval(5,0,76,10,'#321d355e');
  // The high river gable sits in front of a long tiled lodging wing.
  masonry(27,-115,16,39);masonry(25,-119,20,6);
  r(-59,-73,120,76,edge);r(-57,-70,115,64,'#d39868');
  r(-56,-66,103,60,'#f4c88a');
  masonry(-59,-11,120,13);
  for(const x of [-58,-39,-8,18,49,56])post(x,-67,5,60);
  for(let i=0;i<3;i++){
    const x=-35+i*28;
    line(x,-61,x+22,-41,timber,3);
    line(x+19,-63,x+1,-44,oak,2);
  }
  for(const x of [-51,-29,1,29])windowAt(x,-61,12,16);
  post(-62,-42,124,7);
  r(-59,-68,119,5,'#3c212392');
  roof(-68,-104,136,9,red,3);post(-46,-109,92,5);
  for(const x of [5,32]){
    r(x,-95,18,18,edge);r(x+1,-93,15,15,cream);
    windowAt(x+3,-92,11,13);roof(x-3,-104,24,3,slate,4);
  }
  for(let i=0;i<37;i++){
    r(-27-i,-106+i,1+2*i,1,edge);
    if(i>4)r(-23-i,-106+i,2*i-7,1,'#f5c988');
  }
  for(const dx of [-1,1]){
    line(-27,-109,-27+39*dx,-70,timber,5);
    line(-27,-109,-27+39*dx,-70,clay,2);
  }
  post(-29,-100,6,34);post(-58,-71,66,6);
  windowAt(-35,-87,16,18);
  for(const x of [-49,-43,-13,-7])post(x,-65,4,26);
  r(-39,-39,25,41,edge);r(-36,-35,19,34,timber);
  for(let x=-35;x<-18;x+=4)r(x,-34,3,31,oak);
  r(-36,-27,19,2,edge);r(-36,-7,19,2,edge);r(-22,-17,3,3,brass);
  for(const x of [-46,-13])post(x,-38,5,39);
  roof(-51,-46,50,3,red,3);
  for(let j=0;j<2;j++){
    r(-43-2*j,1+4*j,33+4*j,4,iron);
    r(-43-2*j,1+4*j,33+4*j,2,'#ae9080');
  }
  windowAt(4,-30,17,19);windowAt(29,-30,16,19);
  // Striped awning and small brass-rimmed cask sign.
  for(let i=0;i<8;i++){
    const x=-2+i*7;
    r(x,-37,8,10,edge);
    r(x,-36,7,8,i%2?'#1d676e':'#e6b471');
    r(x+1,-35,5,5,i%2?'#459693':cream);
  }
  post(48,-63,26,4);
  for(const x of [62,70])r(x,-60,1,11,edge);
  oval(66,-45,10,10,edge);oval(66,-45,8,8,brass);oval(66,-45,7,7,'#21404a');
  r(62,-48,7,7,cream);r(63,-47,5,5,oak);r(68,-47,3,4,cream);
  r(61,-49,8,2,light);
  crate(45,-12);crate(58,-15);crate(55,-28);
}

function mine({r,oval,line,post,masonry,roof,wheel,crate}){
  oval(4,0,74,10,'#221a3366');
  // A functioning winch above the drift, the blue lanterns of the left gallery.
  for(let i=0;i<17;i++){
    const x=-62+i*8,y=-12-round(hash(i+14)*25);
    oval(x,y+8,11,12,iron);oval(x,y+8,9,10,slate[2]);
    r(x-5,y,8,2,'#8798ad');
  }
  for(const x of [-22,17]){
    post(x,-113,7,82);r(x+1,-108,5,2,clay);
  }
  for(let j=0;j<2;j++){
    line(-17,-102+j*19,17,-84+j*19,timber,4);
    line(16,-101+j*19,-17,-84+j*19,oak,3);
  }
  post(-32,-107,65,6);post(-26,-81,53,5);
  wheel(0,-93,13);roof(-33,-121,66,3,slate,6);
  // The haul rope passes a second pulley and holds the hook.
  line(2,-106,62,-67,edge,2);line(6,-106,62,-73,timber,2);
  post(55,-68,11,5);oval(62,-69,5,5,edge);oval(62,-69,3,3,brass);r(61,-70,2,2,timber);
  r(62,-66,2,22,edge);r(61,-46,4,4,slate[2]);r(61,-45,3,1,cream);
  r(62,-42,2,5,edge);r(59,-38,4,2,edge);r(58,-41,2,4,edge);
  r(-52,-67,101,68,edge);
  masonry(-50,-59,97,61);r(-30,-50,61,51,black);
  for(let k=0;k<3;k++){
    const x=25-5*k,y=-45+5*k;
    r(-x,y,x*2,3,iron);r(-x,y,3,44-4*k,iron);r(x-3,y,3,44-4*k,iron);
  }
  for(const x of [-33,25])post(x,-56,9,58);
  for(const dx of [-1,1]){
    line(27*dx,-26,9*dx,-48,timber,5);
    line(27*dx,-26,9*dx,-48,pine,2);
  }
  post(-53,-57,107,9);roof(-59,-76,118,5,slate,5);
  for(const x of [-43,39]){r(x,-49,2,8,edge);r(x-4,-41,10,18,black);r(x-2,-39,6,12,'#478bac');r(x,-38,3,10,'#87fcff');}
  for(let i=0;i<6;i++)r(-10-i*2,-15+5*i,20+i*4,3,timber);
  for(const dx of [-1,1]){
    line(5*dx,-19,16*dx,13,black,4);
    line(5*dx,-19,16*dx,13,'#96adc2',2);
  }
  const ore=(x,y)=>{
    for(let i=0;i<8;i++){
      const j=x+i*3,k=y-round(hash(i+x)*12);
      line(j,k,j+2,y+6,black,6);line(j+1,k+1,j+3,y+5,'#31a1b9',4);line(j+1,k+2,j+2,y+2,'#95edff');
    }
  };
  ore(-60,-9);ore(36,-14);
  r(31,-15,32,13,black);r(33,-13,28,9,slate[3]);r(33,-13,28,2,'#aabcca');
  for(const x of [36,55]){oval(x,-1,5,5,edge);oval(x,-1,2,2,'#778598');}
  crate(-44,-12);
}

function fort({r,oval,line,post,masonry,roof}){
  oval(1,0,82,12,'#21162a70');
  masonry(-72,-75,144,77);
  // The gate spans two slate towers. Gold banners echo the capital gate.
  r(-40,-83,80,13,edge);masonry(-40,-80,80,10);
  for(let x=-39;x<40;x+=13)masonry(x,-89,8,10);
  for(const x of [-77,42]){
    r(x,-93,36,97,edge);masonry(x+2,-89,32,91);
    masonry(x-3,-96,42,14);masonry(x-2,-15,40,19);
    roof(x-6,-117,48,6,slate,4);
    for(const dx of [6,24]){
      r(x+dx,-76,5,24,black);r(x+dx+1,-69,2,16,brass);
      r(x+dx+1,-61,1,7,light);
    }
    r(x+10,-80,16,49,edge);r(x+11,-80,14,46,'#7d2c36');r(x+12,-78,2,45,'#d7553e');
    r(x+22,-78,1,45,brass);r(x+10,-35,16,2,brass);
    for(let j=0;j<6;j++){r(x+12+j,-64+j,2,9,brass);r(x+22-j,-64+j,2,9,brass);}
    post(x+7,-82,22,4);
  }
  for(let i=0;i<4;i++){
    oval(0,-37,32-i*3,28-i*3,[iron,'#b29a8c','#675369',black][i]);
    r(-32+i*3,-37,65-6*i,40,[iron,'#b29a8c','#675369',black][i]);
  }
  for(let i=-19;i<20;i+=5){
    r(i,-41,4,43,timber);r(i,-40,1,41,oak);
    if(i%3===0)r(i,-33,1,8,pine);
    r(i,-47,2,11,iron);
  }
  r(-21,-30,42,4,iron);r(-21,-10,42,4,iron);r(0,-43,3,44,black);
  for(const x of [-8,9]){oval(x,-20,4,4,edge);oval(x,-20,3,3,brass);oval(x,-20,2,2,timber);}
  for(const dx of [-1,1]){
    line(23*dx,-44,29*dx,-46,iron,2);
    line(15*dx,-54,19*dx,-59,iron,2);
  }
  oval(0,-68,10,10,black);oval(0,-68,8,8,brass);oval(0,-68,6,6,slate[2]);
  r(-1,-72,3,9,'#8cf6ee');r(-4,-69,9,3,'#8cf6ee');
  for(let i=0;i<2;i++){r(-26-i*4,2+i*4,53+i*8,5,iron);r(-26-i*4,2+i*4,53+i*8,2,'#bea395');}
}

function wagon({r,line,oval,post,wheel},bare=false){
  oval(3,1,37,6,'#23182e66');
  r(-33,-30,62,21,edge);
  for(let j=0;j<4;j++)r(-31,-28+j*4,58,3,j%2?oak:pine);
  for(let k=0;k<3;k++){
    const x=6-k*7;
    oval(x,-31,21,21,edge);oval(x,-31,19,19,'#ad7958');
    oval(x-1,-32,17,18,k===2?'#654034':'#e9c58d');
    if(k===2){
      oval(x,-32,13,16,black);r(x-9,-39,18,10,oak);r(x-12,-36,14,9,pine);
      r(x-12,-37,14,1,clay);r(x-4,-41,11,2,pine);
      for(const i of [4,8])r(x+i,-39,2,10,timber);
    }
    else {r(x,-48,2,17,cream);r(x+7,-44,2,15,'#c18c63');}
  }
  r(-32,-29,62,16,edge);r(-30,-27,58,12,oak);
  for(let k=0;k<3;k++)r(-30,-27+k*4,58,2,pine);
  for(const x of [-27,-4,21]){r(x,-30,4,17,iron);r(x+1,-27,1,3,cream);}
  line(25,-16,39,-9,edge,3);line(24,-16,38,-9,pine,2);
  post(-34,-17,65,5);
  if(!bare){wheel(-19,-8,11);wheel(16,-8,11);}
}

function firepit({r,oval,line}){
  oval(0,0,14,4,'#22162f66');
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,x=round(Math.cos(a)*10),y=round(Math.sin(a)*4);
    oval(x,y-2,3,3,edge);oval(x,y-2,2,2,'#776071');r(x-1,y-4,2,1,'#ca9572');
  }
  line(-6,-2,4,-9,timber,3);line(5,-2,-6,-9,timber,3);
  r(-6,-3,3,2,pine);r(5,-3,2,2,pine);
}
function flame(r,x,y,t){
  const f=Math.floor(t*8);
  for(let k=-5;k<=5;k++){
    const len=round(13-1.7*Math.abs(k)+2*Math.cos(k+f));
    r(x+k,y-len,1,len,'#ce4226');
    if(len>3)r(x+k,y-len+3,1,len-3,'#ff8d27');
    if(Math.abs(k)<3)r(x+k,y-len+6,1,len-6,'#ffea7c');
  }
  for(let i=0;i<3;i++)r(x+round(4*Math.sin(f*.3+i)),y-12-((f+i*7)%11),1,2,brass);
}
const props={
  tavern:[inn,'河湾商驿'], minehead:[mine,'萤火矿工营'], fort:[fort,'灰烬前哨堡'],
  wagon:[wagon], campfire:[firepit],
};

export function drawPixelProp(ctx,p,t=0){
  if(!Object.hasOwn(props,p.kind))return false;
  const [paint,name]=props[p.kind];
  if(!caches.has(p.kind)){
    const cv=document.createElement('canvas');
    cv.width=184;cv.height=146;
    const g=cv.getContext('2d');
    g.translate(92,129);paint(tools(g));
    caches.set(p.kind,cv);
  }
  ctx.save();
  ctx.translate(round(p.x),round(p.y));
  ctx.imageSmoothingEnabled=false;
  if(p.scale)ctx.scale(p.scale,p.scale);
  ctx.drawImage(caches.get(p.kind),-92,-129);
  const {r}=tools(ctx);
  if(p.kind==='campfire')flame(r,0,-5,t);
  if(p.kind==='fort'){
    for(const x of [-35,35]){
      flame(r,x,-31,t+.02*(x+35));
      r(x-6,-32,13,4,edge);r(x-4,-31,9,1,brass);r(x-2,-29,5,5,iron);
    }
  }
  if(p.kind==='minehead'){
    for(let i=0;i<6;i++){
      const k=t*1.7+i*2;
      r(38*(i%2?1:-1)+8*Math.sin(k),-41+15*Math.cos(k*.85),2,2,'#93fff6');
    }
  }
  if(name){
    const w=94,y=-151;
    r(-w/2,y,w,22,edge);r(-w/2+2,y+2,w-4,18,'#57353a');
    for(const x of [-42,40])r(x,y+10,2,2,brass);
    inkText(ctx,p.label||name,0,y+15,cream);
  }
  ctx.restore();
  return true;
}

// The axle stays at the interaction point. The passing tradesman's cart has
// no rope and no separate interaction, and is deliberately a little smaller.
export function liveCart(ctx,x,y,angle,t,rope,passing) {
  if(!caches.has('bed')){
    const bed=document.createElement('canvas');
    bed.width=96;bed.height=76;
    const g=bed.getContext('2d');g.translate(46,61);
    wagon(tools(g),true); caches.set('bed',bed);
  }
  ctx.save();
  ctx.translate(round(x),round(y));
  if(passing)ctx.scale(.74,.74);
  ctx.imageSmoothingEnabled=false;
  const {r,wheel,line}=tools(ctx);
  r(18,-60,3,31,edge);r(19,-59,1,30,oak);
  for(let k=0;k<15;k++){
    const l=round(1.5*Math.sin(t*4+k*.22));
    r(21+k,-59+l,1,9,edge);r(21+k,-58+l,1,7,passing?'#5bb6a0':cream);
    if(k<14)r(21+k,-53+l,1,1,passing?iron:'#c89260');
  }
  ctx.drawImage(caches.get('bed'),-46,-51);
  r(-30,-12,59,4,'#245962');r(-29,-12,57,1,'#6fb49b');
  wheel(-24,3,11,angle);wheel(18,3,11,angle);
  if(rope){
    for(let k=0;k<3;k++){
      line(-46,9+k,-25,1+k,edge,3);
      line(-45,9+k,-25,1+k,k===1?brass:pine);
      line(-30+k,0,-26+k,8,light);
    }
    const dy=round(Math.sin(t*3)*2);
    for(let k=0;k<4;k++)r(-28+k,-23+k+dy,8-k*2,1,brass);
  }
  ctx.restore();
}
