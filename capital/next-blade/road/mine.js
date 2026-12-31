// All solid silhouettes use the actual mine obstacle rectangles. Only the camera
// moves. The hoist, tracks and light pools on the floor are walkable.
import { inkText } from '../../pixel/pixel-text.js';
import { pen } from '../bell/paint.js';

const dark='#141426', beam='#422d36', copper='#b76640', amber='#ffbe60';
const cold='#42cce4', light='#e9fff1', steel='#7890a5';
function cavern(room) {
  const tile=document.createElement('canvas');
  tile.width=600;tile.height=752;
  const g=tile.getContext('2d');
  g.translate(160,276);
  const {r,line,bolt}=pen(g);
  let seed=9661;
  const roll=n=>Math.floor(((seed=seed*16807%2147483647)/2147483647)*n);
  function boulder(x,y,w,h,col,glint){
    const cut=Math.ceil(w/5);
    r(x-1,y+3,w+2,h-4,dark); r(x+cut,y-1,w-cut*2,h+2,dark);
    r(x,y+4,w,h-6,col);r(x+cut,y,w-cut*2,h-4,col);
    r(x+cut,y,w-cut*2-1,2,glint);r(x+2,y+3,cut,2,glint);
    r(x+w-5,y+5,4,h-7,'#18182866');r(x+3,y+h-4,w-3,3,'#15152977');
    r(x+cut+1,y+3,roll(cut)+1,1,glint);
  }
  function timber(x,y,w,h){
    r(x-1,y-1,w+2,h+3,dark);r(x,y,w,h,beam);r(x,y,w,h-2,'#7b4237');
    r(x,y,w,1,copper);r(x,y,1,h,amber);
    if(w>h)for(let i=0;i<Math.floor(w/4);i++)r(x+roll(w-4),y+roll(h-3)+2,4,1,beam);
    else for(let i=0;i<h/5;i++)r(x+roll(w-2),y+roll(h-4),1,4,beam);
  }
  r(-160,-276,600,752,'#101022');
  for(let j=-26;j<47;j++)for(let i=-7;i<19;i++){
    const x=i*23+roll(5),y=j*11+roll(5);
    boulder(x,y,24+roll(8),12+roll(6),'#1c1b31','#282944');
  }
  r(-155,-267,590,720,'#080916aa');
  for(let i=0;i<8;i++){
    const x=roll(280);
    line(x,-162,x,0,'#23203a',2);
    for(let k=-129;k<0;k+=6)r(x-1,k,4,3,'#34304d');
  }
  for(let y=-108;y<318;y+=18){
    for(const x of [-31,289])boulder(x+roll(7),y,23,23,'#252540','#384065');
  }
  for(let i=0;i<6;i++) {
    const y=-92+16*i;
    for(let x=-14;x<280;x+=23)boulder(x+roll(6),y,30,16+roll(9),'#202440','#354263');
  }
  r(0,8,280,186,'#31304a');
  for(let y=15;y<=196;y+=8)for(let x=3;x<277;x+=14) {
    const u=x+roll(5), w=9+roll(6);
    r(u,y,w,6,['#3d3c53','#3b3850','#3e3d57','#434258'][roll(4)]);
    r(u+1,y,w-2,1,'#4a4c61');r(u-1,y+2,2,4,'#3c3a52');
    if(!roll(4))r(u+roll(6),y+2,roll(6)+2,1,'#2a2a42');
  }
  for(let k=0;k<120;k++){
    const x=roll(267)+5,y=roll(163)+25;
    r(x,y,3,2,'#28283d');r(x,y,2,1,'#65617a');
  }
  for(const x of [0,272]){
    for(let y=0;y<185;y+=14)boulder(x-6,y,18+roll(4),19,'#2c2b46','#414560');
  }
  for(let x=-5;x<280;x+=19){
    boulder(x,1,24,26,'#292944','#485476');
    if(x<108||x>151)boulder(x,188,28,21,'#2f2a40','#52516b');
  }
  // Twin lines of sleepers bend around the central pillar.
  for(const dir of [-1,1]){
    const xAt=y=>140+dir*(y<104?82:Math.round(82*Math.cos(Math.min(1,(y-104)/77)*Math.PI/2)));
    for(let y=32;y<181;y+=6)timber(xAt(y)-9,y,19,3);
    for(const h of [-6,6])for(let y=32;y<181;y++){
      const x=xAt(y)+h;
      r(x-1,y,5,2,dark);r(x,y,3,2,steel);r(x,y,1,1,'#bcb4a4');
    }
    const ax=140+dir*83;
    r(ax-32,-5,64,33,'#101023');
    for(const x of [ax-33,ax+26]){
      timber(x,-6,7,36); r(x-1,19,9,4,dark);r(x,20,7,1,steel);
      line(x+3,12,ax,-13,beam,4);line(x+3,12,ax,-13,copper);
    }
    timber(ax-39,-11,79,8);bolt(ax-30,-7);bolt(ax+29,-7);
    for(let i=0;i<4;i++)boulder(ax-23+i*12,16+roll(4),15,12,'#34344c','#545875');
    for(let i=0;i<4;i++)line(ax-14,-2,ax-14,10,'#593a3e',2);
  }
  for(const ob of room.obstacles){
    const [x,y,w,h]=[ob.x,ob.y,ob.w,ob.h].map(z=>z/2);
    r(x-2,y+h-4,w+5,9,'#14162899');
    if(ob.id==='rock-right'){
      for(let j=0;j<3;j++)timber(x,y-5+j*10,w,9);
      for(const k of [3,w-6]){timber(x+k,y-5,4,h+6);bolt(x+k+1,y+1);}
    }else{
      r(x+1,y-2,w-1,h,dark);
      for(let j=-6;j<h-8;j+=11)for(let i=0;i<w-5;i+=15)
        boulder(x+i-1,y+j,Math.min(17,w-i+3),15,'#343450','#535974');
      if(w>35){
        timber(x-1,y-13,w+2,8);
        for(const k of [3,w-10]){timber(x+k,y-11,6,h+10);bolt(x+k+3,y-9);}
        // Winch, frayed rope and the old bell shaft.
        for(let j=0;j<3;j++)r(x+19+j*6,y+23,2,29,'#b07949');
        r(x+4,y+21,w-8,9,beam);r(x+5,y+22,w-10,4,steel);
        for(let k=0;k<9;k++){r(x+13+k*3,y+17,3,15,'#623832');r(x+13+k*3,y+17,2,11,copper);r(x+13+k*3,y+19,1,3,amber);}
        timber(x+2,y+45,w-4,7);r(x+20,y+33,15,7,dark);r(x+21,y+34,12,2,steel);
      }
    }
  }
  for(let i=0;i<17;i++)timber(119,181+i*6,42,5);
  for(const x of [119,157])timber(x,179,4,104);
  for(let j=0;j<2;j++){
    const x=j?163:108;
    timber(x,168,9,33);bolt(x+4,173);bolt(x+4,195);
  }
  return tile;
}

export function dressMine({WorldRenderer, INTERIORS}) {
  const base=WorldRenderer.prototype.renderInterior;
  let bg;
  WorldRenderer.prototype.renderInterior=function(g,s,id,moving){
    if(id!=='mine')return base.call(this,g,s,id,moving);
    const w=this.viewW,h=this.viewH,{x,y}=s.location;
    const t=s.settings.reduceFlash?0:this.engine.time;
    const k=Math.min(1.7,Math.max(.82,w/470),Math.max(1,h/420));
    const shift=(span,full,focal)=>span>=full?(span-full)/2:Math.min(14,Math.max(span-full-14,span/2-focal));
    const ox=Math.round(shift(w/k,560,x)*k),oy=Math.round(shift(h/k,400,y-56)*k);
    bg??=cavern(INTERIORS.mine);
    g.save();g.imageSmoothingEnabled=false;
    g.fillStyle='#101022';g.fillRect(0,0,w,h);
    g.translate(ox,oy);g.scale(k,k);g.drawImage(bg,-320,-552,1200,1504);
    function pool(u,v,col,r){
      const glow=g.createRadialGradient(u,v,2,u,v,r);
      glow.addColorStop(0,col+'8c');glow.addColorStop(1,col+'00');
      g.fillStyle=glow;g.fillRect(u-r,v-r,r*2,r*2);
    }
    const {r,line}=pen(g);
    function lamp(u,v,col){
      r(u-2,v-28,4,16,dark);r(u-8,v-13,16,21,dark);r(u-6,v-10,12,15,col);
      r(u-3,v-7,5,10,light);r(u-9,v+6,18,3,copper);
      pool(u,v,col,78+Math.sin(t*2+u)*5);
    }
    for(const [side,u,col] of [['left',112,cold],['right',448,amber]]){
      const empty=s.mine.nodesMined.includes(side);
      lamp(u-29,20,col);
      if(!empty)for(let i=0;i<5;i++){
        const xx=u-33+i*15;
        const hh=10+((i+5)*17%21);
        line(xx,54,xx+4,54-hh,dark,10);line(xx+2,54,xx+6,54-hh,col,6);
        r(xx+7,56-hh,3,hh/2,light);
      }
      inkText(g,empty?'已采':side==='left'?'蓝灯巷':'险巷',u+17,18,col);
    }
    lamp(280,167,amber);lamp(224,346,cold);lamp(336,346,amber);
    inkText(g,'回井口',280,393,'#ffe2a6');
    for(let j=0;j<21;j++){
      const u=(j*89+11)%500+24,v=(j*31+t*6)%338;
      r(u,v,2,2,j%3?'#e8b97a88':'#92e8f6');
    }
    for(const drop of s.bag.groundDrops||[])if(drop.area===id)this.drawCustomGroundDrop(g,drop);
    const item=s.items[s.smith.equippedWeaponId],weapon=item?.owner==='equipped:smith'?item:null;
    if(weapon)this.lastRenderedWeapons.push({actor:'smith',itemId:item.itemId,patternId:item.patternId||'standard',customName:item.customName||null});
    this.renderSmith(g,{x,y,t:this.engine.time,facing:s.location.facing,gender:s.smith.gender,
      scale:.88,pose:moving?'walk':'sheathe',weapon,label:s.smith.name});
    g.restore();
  };
}
