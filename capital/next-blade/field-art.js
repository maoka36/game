// Take village figures from the town atlas. Draw local work clothes once,
// keeping the same pixel size, foot anchor and palette as the street cast.
import town from '../market/play/art/town.png?inline';
import meta from '../market/play/art/town.json';
import { inkText } from '../pixel/pixel-text.js';

const ink='#271725', timber='#7c3f28', oak='#ba6738', sun='#f1aa53', sack='#ffedbd';
const rect=g=>(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
function make(w,h,paint){
  const c=document.createElement('canvas'); c.width=w;c.height=h;
  const g=c.getContext('2d');g.imageSmoothingEnabled=false;
  paint(g,rect(g));
  return c;
}
function resident(sheet,id,fixed){
  const mira=id==='mira';
  const f=mira?meta.shopper:meta.patron;
  return make(76,116,(g,r)=>{
    g.drawImage(sheet,f.x,f.y,f.w,f.h,0,110-f.ay,f.w,f.h);
    if(!mira){
      // Ochre trim on the cap, dispatch book in hand.
      r(10,16,29,3,ink);r(11,15,25,3,timber);r(14,15,14,1,sun);
      r(29,15,4,4,sun);r(30,16,2,2,sack);
      r(20,52,14,20,ink);r(21,53,13,17,timber);r(21,53,12,2,sack);
      r(22,56,1,13,sun);r(26,59,5,4,sun);r(26,60,3,2,ink);
      return;
    }
    // Folded check kerchief, wheat sprig, and a lid held in front of her basket.
    r(16,9,24,4,ink);r(20,6,15,5,ink);r(21,7,13,6,sun);
    for(let i=0;i<9;i++){
      r(14-(i>>1),11+i*2,13,3,ink);r(15-(i>>1),11+i*2,11,2,oak);
      r(16-(i>>1),11+i*2,3,2,i%3?sack:sun);
      r(23-(i>>1),11+i*2,1,2,sack);
    }
    r(15,11,27,3,timber);r(15,11,25,2,sun);r(18,12,13,1,sack);
    r(9,27,9,7,ink);r(10,28,7,5,oak);r(10,29,5,2,sun);
    for(let i=0;i<8;i++)r(9-i,33+i*2,7-(i>>1),3,i<4?oak:timber);
    r(15,27,5,5,ink);r(16,28,3,3,sun);
    r(37,59,23,13,ink);r(38,60,21,11,sack);r(48,57,9,3,sack);
    r(39,59,15,2,sun);r(42,63,13,1,oak);r(40,65,15,1,oak);
    for(let j=0;j<9;j++){
      r(37+j,62+j,2,2,timber);r(39+j,62+j,1,1,sun);
      r(49+j,70-j,2,2,timber);r(48+j,70-j,1,1,sun);
    }
    r(46,66,3,3,ink);r(47,66,1,2,sun);
    r(56,46,2,14,timber);
    for(let i=0;i<4;i++){r(53,47+i*3,3,2,sun);r(58,45+i*3,3,2,sun);}
    if(fixed){
      for(const [x,y] of [[39,28],[32,28],[31,30],[25,39],[21,46],[30,47],[20,61],[19,53]])r(x,y,2,2,'#fff6dc');
    }else{
      for(let i=-11;i<=11;i++){
        const h=Math.round(Math.sqrt(130-i*i));
        r(51-h,67+i,h*2+1,1,ink);
        r(53-h,67+i,Math.max(1,h*2-3),1,i<0?'#b3c4cc':'#717888');
      }
      r(44,61,11,2,sack);r(42,63,4,2,sack);
      r(48,64,7,7,ink);r(49,65,5,4,oak);r(49,65,4,1,sun);
    }
  });
}
function tower(g,r){
  for(let i=0;i<92;i++){
    const w=24+Math.floor(i/9), y=59+i;
    r(72-w,y,w*2,1,ink);r(75-w,y,w*2-6,1,'#b47747');
    r(75-w,y,w+4,1,'#dfb773');r(77-w,y,7,1,sack);
    if(i%12===0)r(81-w+(i*7)%27,y,6,2,'#a66944');
  }
  for(let i=0;i<38;i++){
    const w=Math.round(i*.95);
    r(70-w,24+i,2*w+4,2,ink);
    r(73-w,24+i,Math.max(1,2*w-2),1,timber);
    r(73-w,24+i,Math.max(1,w-1),1,i%7===0?timber:oak);
    r(74-w,24+i,3,1,sun);
  }
  r(38,63,68,5,ink);r(40,64,65,2,timber);
  r(70,11,3,19,ink);r(73,12,17,7,timber);r(73,12,15,2,oak);
  for(let j=0;j<5;j++){
    r(45+j*10,67,3,7,timber);r(45+j*10,67,2,4,oak);
    r(43+j*12,137,7,3,'#925730');r(45+j*12,139,6,1,sack);
  }
  r(40,143,65,8,ink);r(43,145,59,4,timber);
  r(57,109,24,41,ink);r(60,111,18,37,timber);r(60,111,17,2,oak);
  for(let i=0;i<4;i++)r(61+i*4,114,1,33,ink);
  r(58,117,24,4,ink);r(58,140,24,4,ink);r(73,128,4,5,sun);
  for(const x of [48,85]){
    r(x,86,10,17,ink);r(x+2,88,6,13,sun);r(x,94,10,2,timber);r(x+4,88,2,14,timber);
  }
  for(const x of [23,88,104]){
    const y=x===88?127:131;
    r(x,y,16,23,ink);r(x+1,y+2,13,19,'#ce9152');r(x+2,y+3,6,16,sack);
    r(x+3,y-3,9,4,timber);r(x+5,y-6,3,3,sack);r(x+8,y-7,4,4,'#ce9152');
    r(x+5,y+7,5,2,oak);r(x+7,y+6,2,9,oak);
  }
}
function sail(g,r){
  r(1,0,5,59,ink);r(2,1,2,57,oak);r(2,4,1,40,sun);
  r(5,0,14,42,ink);r(6,2,11,38,'#d09a55');
  for(let i=0;i<5;i++){
    r(6,2+i*8,11,6,sack);r(15,3+i*8,2,5,'#e6ba78');
    r(5,8+i*8,13,1,timber);
  }
}

export function attachFieldArt(Renderer,getWorldState){
  const sheet=Object.assign(new Image(),{src:town});
  const cache=new Map();
  let body,blade;
  Renderer.prototype.drawFieldVillager=function(g,id,x,y,label){
    const pos=this.engine.playerPos;
    if(Math.abs(pos.x-x)>this.viewW+76||Math.abs(pos.y-y)>this.viewH+110)return true;
    if(!sheet.naturalWidth)return false;
    const fixed=id==='mira'&&getWorldState().village.windmillFixed;
    const key=id+(fixed?'done':'');
    if(!cache.has(key))cache.set(key,resident(sheet,id,fixed));
    const dx=pos.x-x;
    g.save();g.translate(x,y);g.imageSmoothingEnabled=false;
    g.scale(dx>0?.74:-.74,.74);
    g.fillStyle='#29152d66';g.beginPath();g.ellipse(0,0,22,5,0,0,Math.PI*2);g.fill();
    const sprite=cache.get(key),ax=id==='mira'?34:24;
    // One pixel of breath above the belt. Keep the boots planted.
    const up=Math.sin(this.engine.time*2.3)>0&&!getWorldState().settings.skipAnim?1:0;
    g.drawImage(sprite,0,0,76,65,-ax,-110+up,76,65);
    g.drawImage(sprite,0,65,76,51,-ax,-45,76,51);
    g.restore();
    inkText(g,label,x,y-88,'#ffeab7');
    return true;
  };
  Renderer.prototype.drawFieldMill=function(g,p,fixed){
    body??=make(144,156,tower);blade??=make(20,60,sail);
    g.save();g.translate(p.x,p.y);g.imageSmoothingEnabled=false;
    g.fillStyle='#23132952';g.beginPath();g.ellipse(2,2,59,9,0,0,Math.PI*2);g.fill();
    g.drawImage(body,-72,-150);
    g.save();g.translate(0,-82);
    const quiet=getWorldState().settings.skipAnim;
    g.rotate(.43+(fixed&&!quiet?this.engine.time*1.25:0));
    for(let i=0;i<4;i++){
      g.drawImage(blade,-3,-59);
      g.rotate(Math.PI/2);
    }
    g.restore();
    const r=rect(g);
    r(-7,-89,14,14,ink);r(-5,-87,10,10,oak);r(-4,-86,7,3,sun);
    if(!fixed){r(-1,-84,2,6,ink);r(-3,-80,2,4,ink);}
    else{r(-2,-84,4,4,ink);r(-1,-84,2,3,sack);}
    r(-58,-177,116,26,ink);r(-56,-175,112,22,fixed?'#35664d':'#853f2f');
    inkText(g,fixed?'风车溪村 · 运转中':'风车溪村 · 待修',0,-160,sack);
    g.restore();
  };
}
