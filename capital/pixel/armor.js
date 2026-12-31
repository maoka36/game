// Every plate follows a physical camp receipt. Neither Eileen's demonstration
// bracer nor discovering the drawings is a suit for the player.
const MILL=1,FORD=2,PIT=4,KEEP=8;
const place={mill:MILL,ford:FORD,pit:PIT,keep:KEEP};
export const hasShoulders = mask => !!(mask & FORD);
export function armorMask(s){
  let bits=0;
  const items=s?.social?.armorItems;
  if(!Array.isArray(items))return bits;
  for(const item of items)if(item&&Object.hasOwn(place,item.camp))bits|=place[item.camp];
  return bits;
}

// Steel shadow, bevel, satin reflection, warm rolled brass, work leather.
const palette={
  k:'#221829', b:'#323248', d:'#454765', i:'#557392', s:'#849eb3',
  l:'#b4ced2', w:'#edf5e5', y:'#ffe799', a:'#eeb158', c:'#a36138',
  r:'#70332a', o:'#4e2726', t:'#328a94', u:'#8be8da', n:'#1b425e', f:'#da542a', m:'#941f22', h:'#ff9b3e'
};
// Reuse the small direction-specific pieces across walks, attacks and both
// smiths. No per-frame copies of the equipped actor are kept.
const tiles=new Map();
function tile(id,w,h,draw) {
  let c=tiles.get(id);
  if(!c){
    c=document.createElement('canvas'); c.width=w;c.height=h;
    const g=c.getContext('2d');
    const r=(x,y,w,h,key)=>{g.fillStyle=palette[key];g.fillRect(Math.round(x),Math.round(y),w,h);};
    const stamp=(x,y,rows)=>rows.forEach((row,j)=>{
      for(let i=0;i<row.length;i++)if(row[i]!=='.')r(x+i,y+j,1,1,row[i]);
    });
    draw(r,stamp);
    tiles.set(id,c);
  }
  return c;
}
const rivet=['.kk.','kyak','kack','.kk.'];

// Shallow domed crown. The rolled gutter rises over the eyes. The original
// face, sidelocks and ponytail project from the open lower edge of the cap.
function helmet(dir,ella){
  const back=dir==='up',side=dir==='side';
  return tile('pit'+dir+ella,56,31,(r,stamp)=>{
    const half=[5,10,13,15,16,17,18,18,19,19,19,20,20,20,20,20,20,20,20,20,20,20];
    for(let y=0;y<22;y++){
      const w=half[y],x=26-w;
      r(x,y,w*2,1,'k');
      if(!y)continue;
      const v=Math.min(w-1,half[y-1]);
      r(26-v,y,2*v,1,'b');
      r(26-v+1,y,2*v-3,1,'d');
      r(26-v+1,y,Math.floor(v*1.55),1,y>17?'d':'i');
      r(26-v+2,y,Math.floor(v*1.05),1,y>13?'i':'s');
      r(26-v+2,y,Math.floor(v*.53),1,y>14?'s':'l');
      if(y<8)r(26-v+3,y,3,1,'w');
      if(y>9)r(26+v-3,y,1,1,'i');
      const u=side?24-Math.floor(v*.73):25;
      r(u-2,y,5,1,'b');r(u-1,y,3,1,'i');r(u-1,y,1,1,'l');
    }
    for(let x=2;x<50;x++){
      const bend=side?Math.floor((x-2)/11):back?3-Math.floor(Math.abs(x-25)/6):Math.floor(Math.abs(x-25)/7);
      const y=18+bend;
      const lit=x<25;
      r(x,y-2,1,8,'k');r(x,y-1,1,3,'o');r(x,y,1,1,lit?'a':'c');
      r(x,y+2,1,2,lit?'l':'i');r(x,y+2,1,1,lit?'w':'s');r(x,y+4,1,1,'b');
      if(x<5||x>46)r(x,y,1,5,'k');
    }
    // Hammer marks echo the rivets on the shoulder scales.
    r(38,5,2,1,'s');r(40,6,1,1,'l');r(17,11,1,1,'w');r(16,12,1,1,'w');
    r(36,8,1,2,'d');r(35,10,1,1,'d');
    if(ella&&!side){
      // Let the bound ponytail through an opening behind the right ear.
      stamp(40,8,[
        '.....kkkk.......','...kkfffmk......','..kfhhaafmk.....','..kffhhafmmk....',
        '..kmfffffffk....','..kmmffmfffmk...','..kmmmfmmfffk...','..kmmmffmmffk...',
        '...kmmffmmffmk..','...kmmmfmmffmk..','...kmmmfmmmffmk.',
        '....kmmfm.mmffmk','....kmmmm..kmmm.','....kmmmmm..kk..','.....kmmmk......','......kkk.......'
      ]);
      stamp(40,8,['..kkk....','.knutk...','kntuunk..','knttunk..','.knntk...','..kkk....']);
    }
    if(back){
      for(const x of [9,36])stamp(x,16,rivet);
      stamp(22,16,['kkkkkkkk','kyyaaack','kckkkack','kckaaack','kccrrrck','kkkkkkkk']);
    }else{
      // Brass-shrouded blue miner's lens.
      stamp(side?2:20,9,[
        '...kkkkkk...','..kyyyyaak..','.kaykkkkack.','kyknuuutkcok',
        'kakuwuutnkck','kakuuuttnkck','kckutttnnkrk','kcktttnnnkrk',
        '.kcknnnnkck.','..kaccaaok..','...kkkkkk...'
      ]);
      if(side)stamp(31,13,rivet);
      else for(const x of [9,39])stamp(x,14,rivet);
    }
  });
}
function chest(dir,armed){
  return tile('keep'+dir+(armed&&dir==='side'?'grip':''),26,23,(r,stamp)=>{
    if(dir==='side'){
      stamp(0,0,[
        '..........kkk','.......kkkssk','...kkkkwllsik','..kwlllsiidbk',
        '..klssiiddbk','..klsssiidbk','..kllssiidbk','.klllsiiidbk',
        '.kwlllssiidk','.klwlsssiidk','.klwlsssiddk','.klwllssiddk',
        '.kllsssiiddk','.klsiiddbbbk','.ksiibbbkkk','..kdbkkkaak',
        '..kkyakkrok','...kacrroo','....kkkkk'
      ]);
      if(armed){
        // Side-cut sprites expose the back half of the harness under the
        // empty sleeve. Follow the shirt up to its restored outer seam.
        stamp(12,1,[
          'kkkkkkkkkk...','kllsssiidkk..','llsssiiddbk..','lssiidddbbk..',
          'lssiiddibbk..','sssiiddibbk..','siiiddbbibk..','iidddbbbbbk..',
          'dkkkcccaakk..','kacrrrrccok..','krrooookrkk..','kkdddbbbibk..',
          'idddddbbibk..','iiddkbbbkbk..','ddkkkbbkkck..','kkaccaaack...',
          'kccrrookk...','kkkkkkkk.....'
        ]);
        stamp(17,7,rivet);
      }
      stamp(6,5,rivet);
      return;
    }
    if(dir==='up'){
      stamp(1,5,[
        'kk...................kk','kskk...............kkik','klsikk.....k.....kkidbk',
        'klsiddkk..kik..kkdssibk','klssiiiikkisikkdiissibk','klsssiikyaaaakidissiibk',
        'klssikckakkcakckdissibk','klskackdksdbkkcackisibk','kkackiiidkskiiddkackdbk',
        'kcksiilllkskiiiiiikackk','klssiiiiikskiiiidddbkck','kkdddddddbkbdddbbbbbkkk',
        '.kkkkkkkkkkkkkkkkkkkkk.'
      ]);
      return;
    }
    for(let i=-12;i<=12;i++){
      const x=12+i,y=1+Math.floor((12-Math.abs(i))*.5);
      const bottom=18-Math.floor(Math.abs(i)*.29);
      const v=i<-9?'s':i<-4?'l':i<0?'s':i<7?'i':'d';
      r(x,y,1,bottom-y+2,'k');r(x,y+1,1,bottom-y-1,v);
      r(x,y+1,1,1,i<0?'w':'s');
      r(x,bottom-3,1,2,'d');r(x,bottom-1,1,1,'b');
      r(x,bottom,1,1,i<0?'a':'c');
    }
    for(const x of [2,19])stamp(x,3,rivet);
    stamp(6,8,['kk.........kk','kyak.....kack','.kyak...kack.','..kyaakaack..','...kyyacak...','....kyack....','.....kck.....','......k......']);
    r(4,8,1,4,'w');r(5,8,1,2,'w');
    // Leather bands and the side buckle stay clear of the apron belt.
    for(const x of [0,22]){
      r(x,8,3,6,'o');r(x,9,3,2,'c');r(x,11,3,1,'r');
    }
    stamp(20,10,['kkkkk','kacck','kckak','kacck','kkkkk']);
  });
}
// Three separate scales, not a rigid cylinder pinned across the elbow.
function plate(level){
  return tile('ford'+level,18,12,(r,stamp)=>{
    if(level===2)stamp(0,0,[
      '..kkkkkkkkkkkk...','.kllssssssiiidkk.','klwwllllsssiidbbk','klsllssiiiidddbbk',
      'ksiiiddddbbbbckkk','.kyaaaacccckkk...','..kkkkkkkkk......'
    ]);
    else if(level) stamp(0,0,[
      '..kkkkkkkkkkkk...','.kllssssssiiidkk.','klwwllllsssiidbbk','klsllssiiiidddbbk',
      'ksssiiddddbbbbckk','.kbbbbbkkkkaaak..','..kyaaacccckkk...','...kkkkkkkk......'
    ]);
    else {
      stamp(0,0,[
        '.....kkkkkkk......','...kkllsssiikk....','..klwwwlllsiidk...','.kllwllsssiiddk...',
        '.klssllsiiidddbk..','kllsssiiddddbbbk..','klsiiidddbbbkkkck.','kiidbbbkkkkkacak..',
        'kbkkkkkyaaacckk...','kkyaaacckkkkk.....','..kkkkkk..........'
      ]);
      stamp(3,3,rivet);
    }
  });
}
function greave(dir,far){
  return tile('mill'+dir+far,15,14,(r,stamp)=>{
    if(dir==='side') stamp(0,0,[
      '....kkkkkkk....','..kkllsssidk...','.klwllsiiddk...','.kllssiiddbk...',
      '.klsiiddkbck...','.kssibkcackk...','.ksiikaaakc....','.kidkkkddbk....',
      '.kidlsiidbk....','..kssiidbbk....','..kddddkkck....','.kkyyaaaack....',
      '..kccccrrk.....','...kkkkkk......'
    ]);
    else if(dir==='up')stamp(0,0,[
      '..kkkkkkkkkk...', '.klsiiddddbbk..','.ksiddkkddbbk..','.kkkccaackkkk..',
      '.kcacccckccrk..','..kkddkkbbkk...','..ksidbiddbk...','..ksidbiddbk...',
      '..kidbbddbbk...','..kkbbbbbbkk...','.klyaacaacckk..','.kccaccccrrrk..','..kkkkkkkkkk...'
    ]);
    else stamp(0,0,[
      '...kkkkkkkk....','..kwllsssiik...','.klwllsssiidk..','.klwllsssiidk..',
      '.ksllsssiidbk..','.ksllssiidbbk..','..kslsiiddbk...','..kslsiiddbk...',
      '..ksiidddbbk...','..kssiddkbbk...','..kkbbkkkack...','.klyaacaacckk..',
      '.kccaccccrrrk..','..kkkkkkkkkk...'
    ]);
    if(far){r(3,4,7,2,'d');r(3,9,7,1,'b');}
  });
}

// Anchors are measured in the authored 12-step gait around the feet, not
// wall time. Stopping, reversing, mining and drawing share the same tracks.
const feet={
  down:[
    [-7,-10,10,-17],[-7,-11,10,-18],[-7,-13,10,-19],[-7,-15,10,-18],
    [-7,-16,9,-15],[-7,-17,9,-11],[-8,-17,9,-9],[-9,-18,9,-10],
    [-9,-19,9,-12],[-9,-18,9,-15],[-8,-15,9,-16],[-7,-12,9,-17],[-8,-14,11,-14]
  ],
  up:[
    [-8,-17,8,-10],[-8,-15,8,-9],[-8,-14,8,-12],[-8,-13,8,-14],
    [-8,-12,8,-17],[-8,-10,8,-18],[-8,-10,8,-17],[-8,-9,8,-15],
    [-8,-12,8,-14],[-8,-14,8,-12],[-8,-17,8,-12],[-8,-18,8,-10],[-9,-13,9,-13]
  ],
  // Profile faces left in the source atlas. Crossed legs must not draw
  // the rear shin over the planted one.
  side:[
    [7,-13,-14,-15],[8,-13,-12,-14],[6,-17,-9,-14],[-6,-16,0,-14],
    [-10,-16,0,-14],[-12,-16,1,-13],[-14,-16,7,-13],[-12,-15,9,-13],
    [-10,-14,6,-16],[-1,-15,-5,-16],[1,-14,-10,-14],[2,-14,-13,-15],[null,0,-4,-14]
  ]
};
export function armorFrame(name){
  const match=name.match(/(\d+)$/);
  return match?Number(match[1])%12:12;
}
export function paintLegs(g,mask,dir,index) {
  if(!(mask&MILL))return;
  const [ax,ay,bx,by]=feet[dir][index];
  if(ax!==null)g.drawImage(greave(dir,dir==='side'),ax-7,ay-6);
  g.drawImage(greave(dir,false),bx-7,by-6);
}
function shoulder(g,x,y,sign,sweep,lift){
  g.save();g.translate(x,y);g.scale(sign,1);
  for(let i=2;i>=0;i--){
    g.drawImage(plate(i),-8+Math.round(i*sweep),-6+i*4-Math.round(i*lift));
  }
  g.restore();
}
export function paintPauldrons(g,mask,dir,index,arms,only){
  if(!hasShoulders(mask))return;
  if(dir==='side'){
    const swing=index===12?0:Math.cos(index*Math.PI/6);
    // The atlas looks left, the unsheathed hand rig looks right.
    const shift=arms?Math.max(-2,Math.min(3,(arms[0]-7)/9)):2*swing;
    shoulder(g,7,-60,1,shift,Math.abs(shift)*.54);
  }else{
    const up=dir==='up';
    for(const sign of [-1,1]){
      if(only && sign!==only)continue;
      const lift=arms?Math.max(0,Math.min(2.3,(-arms[sign===1?1:2]-33)/10)):0;
      shoulder(g,sign*(up?15:16)+(sign>0&&!up?1:0),up?-61:-60,sign,1.4+.4*lift,lift);
    }
  }
}
export function paintChest(g,mask,dir,armed=false){
  if(!(mask&KEEP))return;
  g.drawImage(chest(dir,armed),dir==='side'?-14:-12,dir==='side'?-64:dir==='up'?-62:-61);
}
// A lamp throws its pool onto the floor, below the actor layer. Keep the
// beam clear of the sprite, other actors and any foreground occluders.
export function lightFloor(g,mask,model){
  if(!(mask&PIT)||!model.mine)return;
  const x=model.dir==='side'?45*model.side:0;
  const y=model.dir==='up'?-94:model.dir==='down'?23:-4;
  g.save();
  g.translate(x,y);g.scale(1,.58);
  const light=g.createRadialGradient(0,0,2,0,0,51);
  light.addColorStop(0,'#aafee459');light.addColorStop(.6,'#50e8ea25');light.addColorStop(1,'#55edff00');
  g.fillStyle=light;g.fillRect(-52,-52,104,104);g.restore();
}
export function paintHelm(g,mask,dir,who,m){
  if(!(mask&PIT))return;
  const side=dir==='side',x=(side?-3:0)-26,y=side?-112:-110;
  g.drawImage(helmet(dir,who==='ella'),x,y);
  if(m?.mine&&dir!=='up'){
    const u=side?x+8:x+26;
    g.fillStyle='#87e7ed50';g.fillRect(u-7,y+9,14,12);
    g.fillStyle='#cbffff';g.fillRect(u-3,y+13,6,3);g.fillRect(u-2,y+12,2,5);
  }
  if(!m?.rain||m.calm)return;
  // A single drop runs along the lip, then falls outside the cheek.
  for(const sign of [-1,1]){
    const u=(m.t*(.91+.45*m.rain)+(sign>0?.45:0))%1;
    if(u>.7)continue;
    const edge=Math.min(1,u/.42),fall=Math.max(0,u-.42);
    const tx=Math.round(x+26+sign*(6+16*edge+8*fall));
    const ty=Math.round(y+21+(dir==='up'?2-2*edge:side?(sign>0?4:0):3*edge)+232*fall*fall);
    g.fillStyle='#7dcfe7';g.fillRect(tx,ty,2,2+(fall>.12?2:0));
    g.fillStyle='#f4fdff';g.fillRect(tx,ty,1,1);
  }
}
// A narrow specular edge picks up the actual furnace, counter lamp or
// window. Stay on the metal pixels so this never paints over faces or hands.
// Use both sides separately to avoid a jump between neighbouring lights.
function rim(g,mask,dir,flip,{ lights,feet }) {
  if(!lights || !(mask & (PIT|FORD|KEEP)))return;
  const side=dir==='side';
  for(const [x,y,radius,rgb] of lights){
    const dx=(x-feet.x)*(flip?-1:1),dy=y-(feet.y-75);
    const falloff=1-(dx*dx+dy*dy)/(radius*radius*2.25);
    if(falloff<=0)continue;
    const sign=dx<0?-1:1;
    g.save();
    // Fade through the center instead of popping across the sprite.
    g.globalAlpha*=falloff*.78*Math.min(1,Math.abs(dx)/14);
    g.fillStyle='rgb('+rgb+')';
    if(mask&PIT){
      const edge=(side?-3:0)+sign*(dir==='up'?15:16);
      g.fillRect(edge-2,-103,4,2);
      g.fillRect(edge-2-sign*2,-105,3,2);
      g.fillRect(edge-1+sign,-101,2,4);
    }
    if(mask&FORD){
      const x=(side?7:sign*(dir==='up'?15:16))+sign*3;
      g.fillRect(x-2,dir==='up'?-65:-64,4,2);
      g.fillRect(x-2+sign*2,dir==='up'?-63:-62,3,1);
    }
    if(mask&KEEP && (!side || sign<0)){
      g.fillRect(side?-10:sign*6-1,dir==='up'?-54:-55,3,2);
    }
    g.restore();
  }
}
// Same anchor and delayed breathing as createFigures.draw. No clock is
// accumulated here, so animation stops with the actor on a paused frame.
export function dressWalk(g,mask,who,dir,index,flip,pose){
  if(!mask)return;
  const {t,calm,head,seed=0}=pose;
  const stride=index!==12;
  const breathe=d=>!stride&&!calm&&Math.sin((t-d)*2.1+seed)>.25?1:0;
  const dy=stride?[1,1,0,-1,0,1][index%6]:breathe(0);
  const headY=stride?dy:breathe(.16)+(head?.[1]||0);
  g.save();
  if(flip)g.scale(-1,1);
  paintLegs(g,mask,dir,index);
  g.translate(0,dy);
  paintChest(g,mask,dir);
  paintPauldrons(g,mask,dir,index);
  rim(g,mask & (FORD|KEEP),dir,flip,pose);
  g.translate(stride?0:head?.[0]||0,headY-dy);
  paintHelm(g,mask,dir,who,pose);
  rim(g,mask & PIT,dir,flip,pose);
  g.restore();
}
