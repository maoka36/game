import { figure } from '../../forge/people.js';
import { img } from '../show.js';
import cast from '../art/cast.json';
import town from '../../market/play/art/town.json';
import { tableBeat } from './table-beats.js';

const ink='#281629',dark='#46242d',amber='#f0b45d',honey='#ffdf87',cream='#fff3cd',teal='#296568';
const round=Math.round;
function oval({r},x,y,a,b,c){
  for(let j=-b;j<=b;j++){
    const d=round(Math.sqrt(1-j*j/(b*b))*a);
    r(x-d,y+j,2*d+1,1,c);
  }
}
function shine(p,x,y,radius){
  for(const k of [radius, radius*.7, radius*.44]){
    p.g.globalAlpha=.105;
    oval(p,x,y,k,round(k),honey);
  }
  p.g.globalAlpha=1;
}
function lamp(p,x,y,t){
  const {r,line}=p;
  r(x-1,0,3,y,ink);r(x,0,1,y,amber);
  shine(p,x,y+7,22+round(Math.sin(5*t)));
  for(let i=0;i<6;i++)r(x-1-i,y+i,3+2*i,1,i%2?dark:ink);
  r(x-6,y+6,13,13,ink);r(x-4,y+6,9,11,amber);r(x-3,y+7,7,9,honey);
  r(x-1,y+9,3,7,cream);r(x,y+8,1,1,cream);
  for(const k of [-1,1])line(x+k*4,y+7,x-k*3,y+16,'#b45d39');
  r(x-7,y+5,15,2,ink);r(x-5,y+5,11,1,amber);r(x-4,y+18,9,1,amber);r(x-1,y+19,3,2,ink);
}
function windowView(p,dawn,t){
  const {r,line}=p;
  r(0,0,216,102,'#442735');
  const sky=dawn?['#ae7191','#dd8a79','#ffa65e','#ffbd74','#ffda84','#ffe6a8']:['#161b40','#242454','#373269','#554076','#7f4a75','#aa586b'];
  sky.forEach((c,j)=>r(18,j*8,180,8,c));
  const x=dawn?99:122;
  if(!dawn)for(let i=0;i<19;i++)r(26+i*67%161,3+(i*37)%28,1,1,i%3?'#9085bc':cream);
  shine(p,x,17,17);oval(p,x,17,7,7,dawn?'#fff1ae':'#ffd9ae');
  if(!dawn)oval(p,x+3,15,6,6,'#373269');
  for(let i=0;i<12;i++){
    const u=23+(47*i+round(t*1.7))%148,v=6+i*17%24;
    r(u,v,5+i%5,1,dawn?'#ffc993':'#7e577f');r(u+4,v-1,10+i%4,1,dawn?'#f9b07c':'#664879');
  }
  for(let i=0;i<13;i++){
    const u=15+i*16,v=27+(i*7)%13;
    const wall=dawn?'#b05649':'#352749';
    r(u,v,16,30,wall);r(u+13,v-6,3,8,wall);
    for(let j=0;j<6;j++)r(u+j-1,v-j,18-j*2,1,dawn?'#914445':'#231f3e');
    for(let j=0;j<3;j++)r(u+2+j*5,v+3,2,4,j%2?'#db8061':honey);
  }
  r(18,43,180,14,dawn?'#bc7273':'#4b426a');
  for(let i=0;i<22;i++)r(48+(i*31+2*Math.sin(t*1.4+i))%116,44+i%10,5+i%4,1,i%4?dawn?'#fa9c6f':'#8a6080':amber);
  for(const u of [0,72,136,198]){
    const w=u===0||u===198?18:7;
    r(u,0,w,60,ink); r(u+1,0,w-3,56,'#6a3936');r(u+2,0,1,57,'#b26243');
    for(let j=0;j<6;j++)r(u+3,j*13,1,9,'#4d2d36');
  }
  r(0,54,216,14,ink);r(0,55,216,3,'#98533a');r(0,55,216,1,'#d0844b');r(0,60,216,7,'#5e3034');
  for(const u of [0,185]) {
    r(u,0,31,55,'#79303b');
    for(let j=0;j<31;j++){
      const w=j<21?23-round(j*.5):18;
      r(u===0?w:215-w,j,2,2,'#ce6649');
    }
    for(let j=0;j<5;j++)r(u+j*6,0,2,51,'#54233a');
    r(u,41,31,5,ink);r(u,42,31,2,amber);
  }
  lamp(p,11,9,t);lamp(p,204,11,t+1.2);
}
function blit(g,s,f,u,v,w,h,x,y) {
  g.drawImage(s,f.x+u,f.y+v,w,h,x,y,w,h);
}
function smith(p,m,beat){
  const f=figure.cell(m.hero+'_side',beat.heroFace);
  const {g}=p;
  g.save();
  g.translate(52,3);g.scale(-1,1);
  g.drawImage(f.c,0,38,f.w,32,-32,38,f.w,32);
  g.drawImage(f.c,0,0,f.w,42,-32-beat.heroLean,beat.heroNod,f.w,42);
  g.restore();
}
// The street sprite carries a cup or a loose sheet. Here the grounded bowl,
// forearms and hand props replace them, leaving the original clothes and hair.
function partner(p,m,b){
  const {g,r,line}=p, clerk=m.who==='nora';
  const nod=b.guestNod, lean=b.guestLean;
  const left=clerk?135:140, top=clerk?11:6;
  g.save();
  if(clerk){
    const face=b.guestBlink?'blink':b.speak?'talk':b.smile?'shy':'calm';
    const f=cast['nora_'+face];
    g.translate(left,top);
    blit(g,img.cast,f,19,32,29,27,19,32);
    blit(g,img.cast,f,16,35,7,12,16,35);
    g.translate(-lean,nod);
    blit(g,img.cast,f,8,0,40,32,8,0);
    blit(g,img.cast,f,22,32,26,3,22,32);
    if(!b.guestBlink) {
      // Shift both pupils toward the smith or toward the open notebook.
      for(const a of [19,32]){
        r(a,19,5,4,'#fff6ed');r(a,19,5,1,'#dbcfdf');
        const u=a+Number(b.guestDown);
        r(u,19+Number(b.guestDown),3,3,'#66312a');
        r(u,21+Number(b.guestDown),3,1,'#ba631e');
        r(u,22+Number(b.guestDown),3,1,'#fecc53');r(u,19+Number(b.guestDown),1,1,'#fff');
      }
    }
  }else{
    const f=town.potter;
    g.translate(left+49,top);g.scale(-1,1);
    blit(g,img.town,f,6,39,29,16,6,39);
    r(18,40,11,3,'#c96242');
    r(12,54,20,9,'#a14422');r(21,50,15,12,'#797b81');r(20,50,1,12,ink);r(32,50,2,11,'#515163');
    g.translate(lean,nod);
    blit(g,img.town,f,0,0,49,41,0,0);
    if(b.guestBlink||b.guestDown){
      for(const [a,w] of [[23,7],[34,4]]){
        r(a,25,w,4,'#ffe1bd');
        if(b.guestBlink)line(a,27,a+w-1,28,ink);
        else {r(a,26,w,3,'#fff6ed');r(a+w-3,26,3,3,'#31233a');r(a+w-3,26,1,1,'#fff');}
      }
    }
    if(!b.smile||b.speak){
      r(26,32,9,4,'#ffdebc');r(27,35,4,1,'#ffedd0');
      if(b.speak){r(28,33,6,2,'#63303a');r(29,35,4,1,'#eb8572');}
      else r(29,34,5,1,'#99594c');
    }
  }
  g.restore();
}
function tablecloth(p){
  const {r,line}=p;
  r(0,65,216,37,ink);
  for(let j=0;j<4;j++){
    const y=66+j*10;
    r(0,y,216,9,'#814134');r(0,y,216,1,'#b86942');
    for(let i=0;i<7;i++)r((j*83+i*34)%211,y+3+i%4,6,1,'#995035');
  }
  r(19,69,178,31,'#352435');r(20,70,176,29,'#295852');
  for(const y of [71,97])r(20,y,176,1,'#c99858');
  for(let i=0;i<24;i++){
    const x=25+i*7;
    line(x,95,x+2,93,amber);line(x+2,93,x+4,95,amber);
  }
}
function bowl(p,x,y,t,blue){
  const {r,g}=p;
  oval(p,x+2,y+10,16,4,'#21323c');
  for(let j=0;j<11;j++){
    const w=14-round(j*j*.07);
    r(x-w,y+j,w*2,2,ink);
    r(x-w+1,y+j,w*2-2,1,blue?'#3e8385':'#c46239');
    r(x-w+4,y+j,3,1,blue?'#8dc2ae':'#f28e46');r(x+w-4,y+j,3,1,blue?'#255261':'#813d31');
  }
  oval(p,x,y,14,5,ink);oval(p,x,y,13,4,cream);oval(p,x,y,11,3,'#a24f34');
  oval(p,x,y+1,10,2,amber);r(x-4,y-1,5,2,'#ac4b26');r(x+3,y,4,2,'#577137');
  for(let j=0;j<2;j++)for(let i=0;i<12;i++){
    const z=(t*7+i+8*j)%19;
    g.globalAlpha=.56-z*.029;
    r(x-3+7*j+Math.sin(z*.55+1.7*t+j)*1.7,y-4-z,1,1,cream);
  }
  g.globalAlpha=1;
}
function roll(p,x,y){
  const {r,line}=p;
  oval(p,x,y,8,5,dark);oval(p,x,y-1,7,4,'#cf642e');oval(p,x-1,y-2,6,3,amber);
  for(const d of [-4,0,4])line(x+d-1,y-4,x+d+1,y-2,cream);
  r(x-4,y,9,1,'#ea9340');
}
function plate(p,quiet) {
  oval(p,109,82,19,6,'#243038');oval(p,109,80,19,6,ink);
  oval(p,109,79,18,6,'#eebd76');oval(p,109,79,16,4,cream);
  if(quiet){
    for(const [x,y] of [[101,78],[105,79],[104,76],[114,78],[117,80]])p.r(x,y,2,1,'#bc6534');
  }else{roll(p,101,77);roll(p,116,77);}
}
function sleeve(p,x,y,u,v,colors){
  const {line}=p;
  for(const [offset,thickness,color] of [[-6,13,ink],[-5,11,colors[0]],[-5,8,colors[1]],[-4,5,colors[2]]]){
    line(x+offset,y+offset,u+offset,v+offset,color,thickness);
  }
}
function hand(p,x,y,mitt){
  const {r}=p;
  oval(p,x,y,6,5,ink);
  oval(p,x,y,5,4,mitt?'#844421':'#e49977');
  r(x-2,y+4,5,1,mitt?'#663421':'#c9745e');
  r(x-1,y-3,5,5,mitt?'#a5663b':'#ffdbaf');
  r(x+1,y-3,3,1,mitt?'#cb8455':'#fff2c0');
  for(let i=0;i<2;i++)r(x+2,y+i*2,3,1,mitt?'#652e21':'#d48264');
}
function tools(p,x,y,mode,angle) {
  const {r,line}=p;
  if(mode==='book'){
    const opening=round(8*angle);
    r(x,y-2,11+opening,15,ink);r(x+1,y-1,9+opening,13,'#9a392e');
    r(x+2,y,7+opening,10,cream);r(x+9,y-1,1,11,'#bd854e');
    for(let i=0;i<3;i++)r(x+3,y+2+i*2,4,1,'#996349');
    if(opening<8)r(x+3+opening,y-1,7-opening,12,'#b65837');
    r(x+4,y+12,2,3,amber);
    return;
  }
  if(mode==='hammer'){
    const u=round(x+15-angle*10),v=round(y-4-angle*16);
    for(const j of [-1,1]){
      line(x-4+j,y+7,u+j,v,ink,3);line(x-3+j,y+7,u+j+1,v,'#eeaa51');
      r(u+j+1,v,1,2,cream);
    }
  }
}
function arm(p,guest,m,b){
  const {g,line,r}=p;
  g.save();
  if(guest){g.translate(216,0);g.scale(-1,1);}
  const clerk=guest&&m.who==='nora';
  const bite=guest?b.guestBite:b.heroBite, talk=guest?b.note+b.tap:b.gesture;
  const source=guest?44:45;
  const clothes=guest&&!clerk?['#923420','#c44108','#e6580f']:['#908199','#ddd4c9','#ffedda'];
  const ex=round(source+3+bite*2),ey=round(67-4*bite-2*talk);
  const reach=clerk?15:20;
  const hx=round(ex+reach+(clerk?1:3)*talk-(guest?9:7)*bite);
  const hy=round(68-bite*(guest?18:20)-talk*(guest?11:10));
  sleeve(p,source,53,ex,ey,clothes);sleeve(p,ex,ey,hx-5,hy,clothes);
  line(ex-4,ey-4,ex-6,ey-1,clothes[0]);
  line(ex-2,ey+2,ex+3,ey+3,clothes[1]);
  line(hx-8,hy-4,hx-6,hy+4,clothes[0]);line(hx-7,hy-4,hx-4,hy+4,clothes[1]);
  const mitt=!guest;
  if(guest&&m.choice==='talk')tools(p,hx,hy-(clerk?9:5),clerk?'book':'hammer',clerk?b.note:b.tap);
  if(m.choice==='quiet')roll(p,hx+(guest?1:4),hy-4);
  hand(p,hx,hy,mitt);
  if(!guest&&talk>.5){
    line(hx,hy-4,hx+6,hy-8,ink,4);
    line(hx+1,hy-4,hx+7,hy-7,'#b77345',2);
  }
  if(!guest){
    r(ex-2,ey-5,5,1,cream);
    line(ex-3,ey+1,ex,ey-2,'#b3aaba');
  }
  g.restore();
}
function keepsake(p,m,b){
  const {r,line,bolt}=p;
  const x=m.who==='nora'?195:194,y=82;
  if(m.who==='nora'){
    // Ink jar, feather, key and the ribbon around her maps.
    r(x-7,y-10,12,12,ink);r(x-5,y-9,8,9,'#39547a');r(x-4,y-7,2,4,'#8fbab9');
    r(x-6,y-13,10,5,dark);r(x-5,y-12,8,2,amber);
    for(const [dx,dy] of [[6,-24],[8,-24],[10,-21]])line(x+dx,y+dy,x+1,y-13,'#d5bda2',3);
    line(x+9,y-24,x,y-12,cream);
    r(x-11,y+2,19,5,ink);r(x-10,y+3,17,3,cream);r(x-3,y+2,3,5,'#a95232');
    const slide=m.count%3===0&&!m.choice?Math.min(b.time,1)*10:10;
    const u=x-11-round(slide);
    bolt(u,y+7);line(u+2,y+7,u+10,y+7,amber,2);r(u+9,y+7,3,4,honey);
  }else{
    // Glazed cat, with the same green glaze as the lantern at the well.
    oval(p,x,y,9,7,ink);oval(p,x,y,8,6,teal);
    for(const u of [-5,5])r(x+u-1,y-14,4,6,ink);
    oval(p,x,y-7,8,6,ink);oval(p,x,y-7,7,5,'#50b5a9');
    for(const u of [-3,3])r(x+u,y-8,2,2,ink);
    r(x,y-5,2,1,ink);r(x-4,y-11,4,1,'#afffd9');r(x-6,y,12,2,amber);
  }
}
export function mealView(p,m,seconds,still){
  const b=tableBeat(m,seconds,still);
  windowView(p,m.dawn,b.time);
  smith(p,m,b);
  partner(p,m,b);
  tablecloth(p);
  const offset=m.choice==='quiet'?3:0;
  bowl(p,78-offset,78,b.time,true);
  bowl(p,139+offset,78,b.time+1,false);
  plate(p,m.choice==='quiet');
  keepsake(p,m,b);
  arm(p,false,m,b);arm(p,true,m,b);
}

function sack(p,x,y,k){
  const {r,line}=p;
  for(let j=0;j<27;j++){
    const w=round(6+7*Math.sin(j/11.2));
    r(x-w,y+j,2*w,2,ink);r(x-w+1,y+j,2*w-2,1,'#b7764b');r(x-w+2,y+j,w+5,1,'#eab872');
    if(j%3===0)r(x-w+4,y+j,4,1,'#fbd793');
  }
  r(x-8,y-4,16,6,ink);r(x-7,y-3,14,4,'#e9bc7c');
  r(x-7,y+1,14,2,'#33659b');line(x+4,y+1,x+10,y+6,'#32659f',2);
  line(x+4,y+1,x+7,y+9,'#71b1d3');
  for(let i=0;i<3;i++){
    line(x-4+i*4,y+6,x-2+i*5,y+8,'#c5874e');
    r(x-7,y+12+i*4,2,2,k?'#a96d47':'#cf935d');
  }
}
function axle(p,x,y,turn){
  const {line,bolt}=p;
  oval(p,x,y,21,21,ink);oval(p,x,y,20,20,'#9c7355');
  oval(p,x,y,18,18,dark);oval(p,x,y,14,14,'#754133');oval(p,x,y,13,13,'#442939');
  for(let i=0;i<8;i++){
    const a=turn+i*Math.PI/4,u=round(Math.cos(a)*16),v=round(Math.sin(a)*16);
    line(x-1,y-1,x+u-1,y+v-1,'#b66c44',3);
    line(x,y-1,x+u,y+v-1,'#eca553');
  }
  oval(p,x,y,6,6,ink);oval(p,x,y,5,5,'#ca7f4b');bolt(x,y);
}
function straps(p,x,y,fixed){
  const {r,line,bolt}=p;
  r(x-5,y-2,11,24,ink);
  r(x-4,y-1,9,21,fixed?'#6f93ae':'#875143');
  r(x-3,y-1,2,21,fixed?'#c9ded9':'#b6754b');
  for(const z of [y+3,y+15]){
    if(fixed)bolt(x,z);
    else {
      oval(p,x,z,3,3,'#b97a4d');oval(p,x,z,2,2,ink);
      line(x+2,z+1,x+4,z+4,dark);
    }
  }
}
export function breadView(p,info,seconds,still){
  const {g,r,line,bolt}=p;
  const t=still?1:seconds, fixed=!!info.choice;
  r(0,0,216,102,'#663534');
  for(let j=0;j<10;j++)for(let i=0;i<14;i++){
    const x=17*i-8*(j%2),y=11*j;
    r(x,y,16,10,(j*4+i*5)%3?'#9e5443':'#8d4d3f');
    r(x,y,15,1,'#bc6951');r(x+2,y+6,9,2,'#914c44');
  }
  const x=50;
  for(let j=-27;j<=27;j++) {
    const v=37-round(Math.sqrt(729-j*j)*.72);
    r(x+j,v,1,44,ink);
    if(Math.abs(j)<24)r(x+j,v+3,1,40,'#422031');
    if(Math.abs(j)<21)r(x+j,v+6,1,39,'#b7481d');
    if(Math.abs(j)<18)r(x+j,v+11,1,40,'#ec802b');
  }
  for(let j=0;j<9;j++){
    const h=round(9+Math.sin(j*4+8*t)*6);
    r(32+j*4,44-h,4,h,amber);r(32+j*4,43-h*.65,3,h*.65,cream);
  }
  r(22,45,57,9,ink);r(19,44,63,5,dark);r(20,44,61,2,amber);
  shine(p,x,36,24);
  r(0,74,216,28,'#754031');
  for(let j=0;j<5;j++){
    const v=75+6*j;r(0,v,216,1,dark);
    for(let i=0;i<9;i++)r(i*28-j*3,v,1,6,dark);
  }
  lamp(p,10,7,t);
  const glide=fixed?Math.min(t,1.04)*9:0;
  g.save();
  g.translate(round(glide),0);
  r(-22,55,132,17,ink);r(-20,59,130,10,'#7b3e30');
  for(let i=0;i<4;i++)sack(p,7+26*i,36+(i%2)*2,i%2);
  r(-20,48,130,21,ink);
  for(const k of [49,59]){
    r(-20,k,129,9,'#974c30');r(-20,k,128,2,'#d58141');r(-19,k+2,122,1,'#aa5736');
    for(let j=0;j<4;j++)r(j*29,k+4,18,1,'#713833');
  }
  for(const i of [8,47,101])straps(p,i,49,i!==101||fixed);
  r(107,61,27,5,ink);r(109,62,24,2,amber);bolt(129,63);
  axle(p,23,74,glide/21);axle(p,79,74,glide/21);
  g.restore();
  // The street baker still carries his tray, with a blink and a nod toward the cart.
  const f=town.baker, bob=round(Math.sin(t*2.3)), nod=round(Math.max(0,Math.sin(t*3.2))*2);
  g.save();g.translate(211,1+bob);g.scale(-1,1);
  blit(g,img.town,f,0,38,67,61,0,38);
  blit(g,img.town,f,0,0,67,40,0,nod);
  if(!still&&t%3.6<.14 && t>.2)for(const u of [33,42]){
    r(u,21+nod,5,4,'#ffb889');r(u,23+nod,5,1,ink);
  }
  g.restore();
  r(126,82,90,20,ink);r(127,83,89,9,'#a45131');r(127,83,89,1,amber);
  for(let j=0;j<3;j++)roll(p,165+17*j,81);
  for(const x of [133,144]){
    const u=x+(fixed?2:0);
    line(u,88,u+6,82,ink,4);line(u+1,88,u+7,82,'#a1adb0',2);
    r(u-1,84,3,5,'#718496');r(u,85,1,3,cream);
  }
}
