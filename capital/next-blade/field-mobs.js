// Local pixel coordinates. The ground is y=0 and the default pose looks right.
// Each small sprite is painted once per pose. A hit never filters the world canvas.
const ink='#271929', shade='#50303a', wood='#88452e', hide='#c77b43', honey='#ffbe5c', sun='#fff1b6';
const dark='#384054', iron='#64728a', steel='#a7b7c6', edge='#e1f6fa', white='#fffdee';
const ruby='#bc3731', ember='#f2623e', blood='#722131';
const cache = new Map();
const size=104, ax=52, ay=76;
const minerals={
  vein_iron:['#495269','#798fa6','#b2c4d0','#efffff'],
  vein_mithril:['#235785','#268db1','#4ddbd6','#cafffb'],
  vein_obsidian:['#302045','#54357a','#a46ad3','#dbbdff'],
  vein_gold:['#94402f','#d77829','#ffc449','#fffaaf'],
};

function pixelTools(g) {
  const box=(c,x,y,w=1,h=1)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
  const line=(c,x,y,x2,y2,w=1)=>{
    const n=Math.max(1,Math.ceil(Math.hypot(x2-x,y2-y)));
    for(let i=0;i<=n;i++)box(c,x+(x2-x)*i/n,y+(y2-y)*i/n,w,w);
  };
  function oval(c,x,y,rx,ry){
    for(let i=-ry;i<=ry;i++){
      const d=Math.round(rx*Math.sqrt(1-i*i/((ry+.35)**2)));
      box(c,x-d,y+i,d*2+1);
    }
  }
  // Scan horizontal runs, with a single, sharp pixel at every diagonal step.
  function poly(c,...p){
    let lo=Infinity,hi=-Infinity;
    for(let i=1;i<p.length;i+=2){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i]);}
    for(let y=Math.floor(lo);y<hi;y++){
      const row=[];
      for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
        const a=p[i+1],b=p[j+1];
        if((a>y)!==(b>y))row.push(Math.round(p[i]+(y-a)*(p[j]-p[i])/(b-a)));
      }
      row.sort((a,b)=>a-b);
      for(let i=0;i<row.length;i+=2)box(c,row[i],y,row[i+1]-row[i]+1);
    }
  }
  const spark=(x,y,c)=>{box(c,x-2,y,5);box(c,x,y-3,1,7);box(white,x,y);};
  return { box,line,oval,poly,spark };
}

function shard({poly,line},x,y,h,w,lean,palette) {
  const [low,mid,high,bright]=palette, a=x+lean,b=y-h;
  poly(ink,x-w,y+1,a-w,b+6,a,b-1,a+w,b+5,x+w,y+1);
  poly(low,x-w+1,y,a-w+1,b+6,a,b+1,a+w-1,b+5,x+w-1,y);
  poly(mid,x-w+1,y,a-w+1,b+6,a+2,b+8,x+2,y-2);
  poly(high,a-w+1,b+6,a,b+1,a+w-1,b+5,a+1,b+9);
  line(bright,a-w+1,b+6,a,b+1);
  line(high,a-w+1,b+7,x-w+1,y-3);
  line(bright,a+1,b+9,a+1-lean*.45,b+Math.floor(h*.68));
  line(mid,a+w-1,b+6,x+w-1,y-5);
}

function seam(p,art,hit) {
  const {box,poly,line,oval}=p, colors=minerals[art];
  oval(ink,0,0,22,7);oval('#544451',0,0,20,5);
  shard(p,-8,-2,23,6,-7,colors);
  shard(p,9,-2,26,6,7,colors);
  shard(p,-1,0,38,8,-1,colors);
  shard(p,5,2,19,5,2,colors);
  for(const [x,y,w] of [[-18,0,5],[17,-1,6],[-10,2,7],[11,3,6],[0,5,6]]){
    poly(ink,x-w,y,x-3,y-6,x+2,y-7,x+w,y-2,x+w-1,y+3,x-w+1,y+3);
    poly('#705953',x-w+1,y,x-3,y-5,x+2,y-6,x+w-1,y-2,x+w-2,y+2,x-w+2,y+1);
    poly('#ad8d72',x-w+1,y,x-3,y-5,x+2,y-6,x+2,y-4,x-2,y-1);
    line('#49333a',x-2,y,x+w-2,y-2); box(colors[2],x+1,y,2,2);
  }
  if(hit){box(colors[2],-13,-32,3,3);box(colors[3],-19,-29,2,2);box(colors[2],20,-33,2,3);}
}

function slime(p,k,hit) {
  const {box,oval,line}=p, y=-8+k, w=18+k, h=13-k;
  oval(ink,0,y,w+1,h+1);
  oval('#126365',0,y,w,h);
  oval('#189578',-1,y-2,w-1,h-2);
  oval('#46cf86',-2,y-4,w-3,h-4);
  oval('#9cf199',-4,y-6,w-7,h-6);
  oval('#b6f6ab',-4,y-7,w-9,3);
  box(white,-10,y-9,5,2);box(white,-12,y-7,3,2);box(white,-6,y-10,3);
  box('#98f0ae',-12,y+4,3,2); box('#98f0ae',13,y+2,2,2);
  box('#57dfab',-8,y+8,5);box('#86f4b3',0,y+8,7);
  for(const x of [-3,8]){
    if(hit){line(ink,x-1,y-3,x+2,y);line(ink,x+2,y,x-1,y+2);}
    else{oval(ink,x,y,2,3);box(white,x,y-2); box('#82eca4',x-1,y+4,3);}
  }
  box('#137367',1,y+3,4);box(ink,2,y+4,2);
  // A pale two-leaf sprout bends as the slime lands.
  const stem=y-h;
  line(ink,0,stem,1+k,stem-5,2);
  oval(ink,4+k,stem-5,4,2);oval('#a7d456',4+k,stem-5,3,1);
  oval(ink,-3+k,stem-4,3,2);oval('#699f46',-3+k,stem-4,2,1);
  box(sun,4+k,stem-6,2);
}

function cutlass(p,x,y,swing) {
  const {line,poly,box}=p, dx=swing?20:12, dy=swing?-4:-18;
  const end=x+dx, top=y+dy;
  poly(ink,x-3,y,x+dx-4,top+4,end,top-3,end-1,top+5,x+5,y+4);
  poly(iron,x-2,y,end-1,top,end-2,top+5,x+4,y+3);
  poly(steel,x,y,end-1,top,end-2,top+3,x+4,y+2);
  line(white,x,y-1,end,top-2);
  line(ink,x-6,y-4,x+5,y+4,3); line(honey,x-5,y-3,x+6,y+5);
  box(sun,x-5,y-3,2,2);
}

function rogue(p,art,step,swing,hit) {
  const {box,poly,oval,line}=p;
  const chief=art==='chief', plate=art==='shielder', scout=art==='scout';
  const low=scout?'#21414a':plate?dark:blood, mid=scout?'#247866':plate?iron:ruby, hi=scout?'#60b17a':plate?steel:ember;
  const lift=step?1:0, y=-35-lift;
  for(const sign of [-1,1]){
    const x=sign*(6+step*2), foot=Math.max(0,sign*step*2);
    box(ink,x-4,-14,9,17-foot);box('#624440',x-3,-13,7,8);
    box(wood,x-3,-7,8,8-foot);box(ink,x+3,-4-foot,5,7);box(wood,x+2,-3-foot,5,4);
    box(hide,x+1,-3-foot,5);box(hide,x-3,-7,6);box(ink,x-4,1-foot,12,2);
  }
  // Coat, two rows of leather scales and a brass buckle.
  poly(ink,-8,-26,7,-26,14,-10,3,-7,-3,-8,-14,-6);
  poly(chief?blood:'#623438',-7,-25,6,-25,12,-11,4,-9,-3,-10,-12,-8);
  poly(chief?ruby:wood,-9,-23,3,-23,5,-10,-11,-9);
  for(let i=0;i<3;i++)line(hide,-8+i,-22+i*3,-1+i,-19+i*3);
  box(ink,-10,-14,22,4);box(wood,-9,-13,18,2);box(honey,2,-14,6,4);box(ink,3,-13,4,2);
  oval(ink,-10,-19-lift,6,7);oval(plate?iron:hide,-10,-20-lift,5,5);
  box(plate?edge:honey,-13,-24-lift,6,2);box(shade,-14,-18-lift,8,3);
  oval(ink,-13,-12-lift,4,5);oval(wood,-13,-12-lift,3,4);box(hide,-14,-15-lift,4,2);
  const fist=12+(swing?5:0), fy=-16+step;
  line(ink,8,-22,fist-4,fy-4,7);cutlass(p,fist+2,fy-2,swing);
  oval(ink,fist,fy,4,4);oval(hide,fist,fy,3,3);box('#f6b574',fist-1,fy-2,3);
  if(!plate){
    poly(ink,-9,y-4,-24,y-1-step*2,-21,y+3,-24,y+9,-10,y+3);
    poly(mid,-11,y-3,-22,y-step*2,-19,y+3,-22,y+7,-10,y+1);
    line(hi,-11,y-2,-20,y+1-step);
  }
  oval(ink,0,y,14,14);oval('#683a33',0,y,13,13);oval('#c7744c',3,y+1,10,10);
  oval('#f7af73',5,y+2,8,8);oval('#fbd495',6,y+2,6,5);
  oval(ink,-6,y+2,4,4);oval('#ec995d',-6,y+2,3,3);box('#915141',-7,y+1,3,2);
  box(ink,-3,y-1,3,6);box('#5b2f2d',-2,y+3,2,3);
  box(ink,3,y+1,3,hit?1:4);box(ink,10,y+1,2,hit?1:3);
  if(!hit)box(white,5,y+1);
  line(ink,1,y-1,6,y+1);line(ink,9,y+1,12,y-1);
  box('#bc543e',7,y+4,3);box('#efb175',7,y+3,3);
  if(chief){
    line(ink,-6,y-7,12,y+4,2);oval(ink,4,y+2,4,3);box(iron,3,y+1,3);
    poly(ink,-3,y+5,6,y+8,13,y+5,11,y+12,3,y+15,-2,y+11);
    box('#a97756',5,y+9,7);box(white,7,y+8,3);box(honey,-7,y+6,2,4);
  }else{
    poly(ink,-6,y+3,8,y+5,14,y+4,12,y+12,6,y+15,-5,y+10);
    poly(low,-5,y+5,7,y+6,13,y+5,11,y+11,6,y+13,-4,y+9);
    line(mid,-4,y+6,7,y+9);line(hi,7,y+9,11,y+7);
  }
  poly(ink,-15,y+1,-14,y-10,-7,y-15,5,y-15,12,y-11,15,y-3,8,y-2,0,y-4,-8,y);
  poly(low,-14,y,-13,y-9,-7,y-14,5,y-14,11,y-10,14,y-4,6,y-4,-5,y-2);
  poly(mid,-12,y-4,-11,y-10,-6,y-13,4,y-13,10,y-10,12,y-6,3,y-8,-6,y-6);
  line(hi,-12,y-4,-3,y-7);line(hi,-8,y-11,1,y-12);
  if(plate){
    box(dark,-12,y-4,25,3);box(steel,-11,y-4,24);box(iron,6,y-12,3,13);box(edge,6,y-11,1,10);
    // Convex shield, held in front of the body.
    poly(ink,-3,-24,11,-29,21,-24,20,-12,12,-2,0,-8);
    poly(hide,-2,-23,11,-27,20,-23,19,-12,12,-4,1,-9);
    poly(dark,0,-22,11,-25,18,-22,17,-12,12,-6,3,-10);
    poly(iron,1,-21,9,-24,11,-8,4,-11);
    line(sun,-1,-23,11,-27); line(steel,3,-19,5,-12);
    oval(ink,10,-16,5,5);oval(hide,10,-16,4,4);oval(honey,9,-17,3,2);box(sun,8,-18,2);
  }else{
    box(ink,-15,y-4,7,5);box(mid,-14,y-3,5,3);
    box(honey,chief?-4:-8,y-6,chief?6:3,2);
    if(chief){line(honey,-5,y-5,-1,y-10);line(honey,-1,y-10,4,y-6);box(sun,-2,y-8,3,2);}
  }
}

// Training yard. Four concentric cut ends keep the straw and iron targets
// recognizable below the guild emblem and the player's own damage text.
function dummy({box,oval,line},art) {
  const ironclad=art==='irondummy';
  for(const y of [-30,0]){
    const w=y?23:15;
    box(ink,-w,y-2,w*2+1,7);box(wood,-w+1,y-1,w*2-1,5);box(hide,-w+2,y-1,w*2-2);
    for(let i=-w+2;i<w;i+=7)box(shade,i,y+1,4);
  }
  box(ink,-5,-43,11,48);box(wood,-4,-42,9,46);box(hide,-4,-41,3,44);
  line(honey,-3,-39,-3,-22);
  for(let i=-2;i<=3;i++)box(i&1?hide:honey,-6,-6+i,13);
  for(const [r,c] of [[17,ink],[16,ironclad?dark:wood],[14,ironclad?steel:honey],[12,ironclad?iron:hide],[10,blood],[8,ironclad?steel:sun],[5,ruby],[2,honey]])oval(c,0,-24,r,r);
  for(const x of [-10,10])for(const y of [-34,-14]){box(ink,x-1,y-1,3,3);box(edge,x-1,y-1,2);}
  if(ironclad){line(white,-5,-39,2,-39);line(edge,-15,-24,-13,-31);}
  else{line(honey,-16,-21,-18,-16);line(hide,14,-18,18,-15);}
}

function wolf(p,art,k,swing,hit) {
  const {box,poly,oval,line}=p, mounted=art==='wolfrider', dy=swing?3:k?1:0;
  // A counter-moving tail, two far legs, saddle, two near legs.
  poly(ink,-10,-22,-21,-19,-30,-23+k*2,-26,-12,-18,-8,-11,-13);
  poly(iron,-12,-21,-22,-17,-28,-20+k*2,-25,-13,-18,-10,-12,-15);
  line(steel,-26,-18+k*2,-20,-15);box(steel,-23,-14,4);
  for(const back of [true,false]){
    if(!back){
      oval(ink,-1,-15+dy,19,11);oval(iron,-1,-15+dy,18,10);
      poly(dark,-16,-18+dy,-5,-26+dy,9,-23+dy,13,-17+dy,4,-19+dy,1,-16+dy,-5,-19+dy);
      poly(steel,-10,-10+dy,-4,-13+dy,2,-10+dy,15,-16+dy,9,-6+dy,-4,-7+dy);
    }
    for(const side of [-1,1]){
      const x=side*11+(back?4:-2), foot=x+side*k*(back?-3:3)+(swing?4:0), y=back?-2:1;
      line(ink,x-2,-13,foot-2,y-4,5);line(back?dark:iron,x-1,-14,foot-1,y-4,3);
      box(ink,foot-2,y-2,8,4);box(back?iron:steel,foot-1,y-1,6,2);
      if(!back)box(edge,foot+2,y-1,2);
    }
  }
  const y=-23+dy;
  poly(ink,1,y+6,6,y-4,5,y-14,14,y-8,20,y-13,21,y,28,y+5,25,y+11,15,y+11,10,y+15);
  poly(iron,3,y+6,8,y-4,7,y-11,14,y-6,19,y-10,19,y,26,y+5,24,y+10,15,y+9,10,y+13);
  poly(shade,8,y-9,13,y-5,9,y-3);
  poly(steel,8,y+3,14,y+1,17,y+5,25,y+5,24,y+10,15,y+8,10,y+11);
  poly(edge,13,y+6,20,y+4,25,y+6,22,y+8,16,y+8);
  box(ink,23,y+4,5,3);box(iron,24,y+4,2);
  line(ink,11,y-2,17,y,2);box(ink,14,y+1,4,2);box(hit?ink:honey,15,y+1,2);
  line(ink,18,y+8,25,y+8);
  if(swing){box(ink,17,y+8,8,5);box(ruby,19,y+10,4,2);box(white,20,y+8,2,2);}
  if(mounted){
    box(ink,-12,y-4,17,12);box(blood,-11,y-3,15,10);
    line(honey,-10,y+5,3,y+5);
    oval(ink,-4,y-7,8,9);oval(wood,-4,y-7,7,8);
    line(ink,-6,y-4,-6,y+4,4);box(iron,-5,y+1,4,4);
    oval(ink,-4,y-19,10,10);oval('#f7ba77',-4,y-19,9,9);
    box(blood,-13,y-17,18,6);box(ruby,-11,y-16,14,2);
    oval(blood,-5,y-24,10,5);oval(ruby,-5,y-25,8,4);box(ember,-10,y-28,7,2);
    box('#f9c580',-8,y-21,12,5);
    line(ink,-7,y-21,-3,y-19);line(ink,1,y-19,4,y-21);
    box(ink,-5,y-19,2,3);box(ink,2,y-19,2,3);box(white,-4,y-19);
    line(honey,-11,y-9,1,y-3);box(ink,-9,y-4,6,3);box(honey,-7,y-4,2,2);
    line(ink,-14,y-23,-24,y-18+k,4);line(ruby,-14,y-22,-24,y-17+k,2);
    cutlass(p,5,y-10,swing);
    oval(ink,4,y-8,4,4);oval(hide,4,y-8,3,3);box(honey,3,y-9,3);
  }
}

function crawler(p,art,k,swing,hit) {
  const {poly,line,oval,box}=p, fire=art==='lizard', worm=art==='wyrm';
  const shell=fire?blood:worm?'#305577':'#3f414f';
  const body=fire?ruby:worm?'#297e98':'#646475';
  const high=fire?ember:worm?'#56c2bf':'#a09e9c';
  const y=-16+Math.abs(k);
  if(fire||worm) {
    const h=y+(fire?-8:8)+k*2;
    poly(ink,-6,y,-17,y+1,-30,h,-22,y+9,-13,y+12,-6,y+9);
    poly(body,-8,y+2,-18,y+2,-27,h+3,-21,y+8,-11,y+10);
    line(high,-16,y+3,-24,h+3);
  }
  for(let i=0;i<3;i++) {
    const x=i*11-13, foot=x+(i-1)*5+(i%2?1:-1)*k*2;
    line(ink,x,y,foot,-6,5);line(ink,foot,-6,foot-3,0,4);line(high,x+2,y,foot+1,-6,2);
    line(body,foot+1,-5,foot-2,0,2);
  }
  for(let i=0;i<3;i++) {
    const x=i*9-13, r=fire?8:i+10, y1=y-(worm?3*i:0);
    oval(ink,x,y1,r-2,r);oval(shell,x,y1,r-3,r-1);
    oval(body,x-1,y1-2,r-4,r-3);oval(high,x-1,y1-4,r-5,r-5);
    box(fire?honey:edge,x-3,y1-r+2,3);
    if((i===1 && !fire) || worm)shard(p,x,y1-6,14,4,-2,minerals.vein_mithril);
    if(fire)poly(honey,x-5,y1-4,x-7,y1-13,x+1,y1-5);
  }
  const h=y+(worm?-7:1)+(swing?4:0);
  oval(ink,14,h,10,9);oval(shell,14,h,9,8);oval(body,13,h-2,8,6);
  if(!fire){line(ink,12,h-6,16,h-14,2);line(ink,16,h-14,22,h-15);box(honey,21,h-16,2,2);}
  box(ink,14,h-3,7,5);box(hit?ink:honey,15,h-2,5,2);box(sun,17,h-2);
  poly(ink,17,h+4,26,h+2,22,h+8,17,h+10);
  line(fire?ember:steel,19,h+5,23,h+4,2);
  if(fire)line(honey,19,h+2,25,h+1,2);
  else{line(ink,11,h+5,16,h+12,3);line(high,12,h+5,16,h+11);}
}

function moth({oval,poly,line,box},art,k,swing,hit) {
  const y=-21+(swing?6:2*k);
  for(const side of [-1,1]){
    const x=side*(21-4*k);
    oval(ink,side*11,y+4,8,9);oval('#457959',side*11,y+4,7,8);
    oval('#b2cb53',side*11,y+4,5,5);oval(ink,side*11,y+4,3,3);box(honey,side*11,y+3,2,2);
    poly(ink,0,y-3,x,y-15,x+side,y-4,side*14,y+3,0,y+5);
    poly('#539958',0,y-2,x-side,y-13,x,y-5,side*14,y+2,0,y+3);
    poly('#bdda62',side*4,y-2,x-side*3,y-10,side*13,y-2,side*5,y+2);
    line(ink,side*2,y-5,side*6,y-12);box(honey,side*6,y-14,2,2);
    box(sun,x-side*4,y-8,2,2);
  }
  oval(ink,0,y,5,10);oval('#6c3e58',0,y+1,4,8);
  box(honey,-3,y+3,7);box('#ffec7e',-2,y+6,5,2);
  oval(ink,1,y-3,6,5);oval('#4a3150',1,y-4,5,3);
  for(const x of [0,4])box(hit?ink:honey,x,y-4,2,2);
}

function guardian(p,art,k,swing,hit) {
  const {box,poly,oval,line}=p, rock=art==='thrower', boss=art==='colossus';
  const low=rock?dark:'#432737',mid=rock?iron:'#71363a',high=rock?steel:'#b54932';
  const fire=rock?'#51cdcd':'#fc672f',hot=rock?'#b2ffff':'#ffdd54';
  const y=-25+(swing?3:Math.abs(k));
  const stone=(x,y,r)=>{
    poly(ink,x-r,y+3,x-r,y-r+3,x-2,y-r,x+r-2,y-r+2,x+r,y+1,x+r-4,y+r,x-r+4,y+r);
    poly(low,x-r+1,y+2,x-r+1,y-r+4,x-2,y-r+1,x+r-3,y-r+3,x+r-1,y+1,x+r-5,y+r-1,x-r+5,y+r-1);
    poly(mid,x-r+2,y-1,x-r+2,y-r+4,x-1,y-r+2,x+r-3,y-r+4,x+2,y+2,x-r+5,y+4);
    line(high,x-r+2,y-r+4,x-1,y-r+2);line(high,x-1,y-r+2,x+4,y-r+3);
    line(fire,x-4,y-3,x,y+2);line(fire,x,y+2,x-4,y+7);
    box(hot,x-2,y,2,2);
  };
  for(const d of [-1,1]){stone(d*10,-5,9);stone(d*9,-13,10);}
  stone(0,y,17);
  for(const d of [-1,1]){
    const reach=d>0&&swing?7:0;
    stone(d*18,y-1,11);stone(d*21+reach,y+12-(d>0?k:-k),10);
    if(rock || boss)shard(p,d*17,y-6,13,5,d*3,rock?minerals.vein_mithril:minerals.vein_gold);
  }
  stone(1,y-10,11);
  box(ink,-6,y-12,18,6);
  for(const x of [-4,6]){box(fire,x,y-11,5,3);box(hit?white:hot,x+1,y-10,4,2);}
  line(hot,-6,y+2,0,y+8,2);line(fire,0,y+8,8,y,2);
  oval(hot,0,y+7,3,2);box(white,-1,y+6,2);
}

const species={slime,bandit:rogue,scout:rogue,shielder:rogue,chief:rogue,
  dummy,irondummy:dummy,wolf,wolfrider:wolf,beetle:crawler,lizard:crawler,wyrm:crawler,
  moth,magma:guardian,colossus:guardian,thrower:guardian};
const factors={chief:1.23,shielder:1.06,bandit:.97,scout:.97,wolfrider:1.16,colossus:1.28,wyrm:1.28};
const steps=[0,1,0,-1];
const motion=new WeakMap();

// Derive strides from the actual walk. No running in place when a chase stops.
function stride(e,t) {
  let m=motion.get(e);
  if(!m){m={x:e.x,y:e.y,walk:0,last:-1};motion.set(e,m);}
  const d=Math.hypot(e.x-m.x,e.y-m.y);
  m.x=e.x; m.y=e.y;
  if(d>0 && d<30){m.walk+=d;m.last=t;}
  return t>0 && t-m.last<.07 ? steps[Math.floor(m.walk/8)&3] : 0;
}

function frame(art,step,swing,hit) {
  const key=art+':'+step+':'+Number(swing)+Number(hit);
  if(cache.has(key))return cache.get(key);
  const sprite=document.createElement('canvas');
  sprite.width=size;sprite.height=size;
  const g=sprite.getContext('2d');
  g.translate(ax,ay);
  const p=pixelTools(g);
  if(minerals[art])seam(p,art,hit);
  else if(art==='slime')slime(p,hit?2:swing?-2:step,hit);
  else species[art](p,art,step,swing,hit);
  if(hit){
    g.globalCompositeOperation='source-atop';
    p.box('#ffe5a36b',-ax,-ay,size,size);
  }
  cache.set(key,sprite);
  return sprite;
}

export function drawPixelMob(ctx,e,t=0) {
  if(!e?.def || e.dead)return false;
  const {rank,radius:r,id}=e.def;
  const art=e.def.art==='bandit' && id==='scout_thief' ? 'scout' : e.def.art;
  const ore=Object.hasOwn(minerals,art);
  if(!ore && !Object.hasOwn(species,art))return false;
  const phase=Math.floor(t*7+(e.uid||0)*1.7), hit=e.hurtT>0, swing=e.swingT>.07 && !hit;
  const idleMotion=art==='moth'||art==='slime';
  const still=ore || rank==='dummy';
  const step=still || hit || swing || !t ? 0 : idleMotion ? steps[phase&3] : stride(e,t);
  const sprite=frame(art,step,swing,hit);
  ctx.save();ctx.translate(Math.round(e.x),Math.round(e.y));
  ctx.imageSmoothingEnabled=false;
  ctx.fillStyle='#2916315b';
  ctx.beginPath();ctx.ellipse(0,5,r*.95,r*.35,0,0,Math.PI*2);ctx.fill();
  if(rank==='boss' || rank==='elite'){
    ctx.lineWidth=2;ctx.strokeStyle=rank==='boss'?'#ff5535df':'#ffc349db';
    ctx.beginPath();ctx.ellipse(0,5,r*1.2,r*.5,0,0,Math.PI*2);ctx.stroke();
  }
  const factor=factors[art]||1;
  ctx.scale(e.facing<0?-factor:factor,factor);
  const move=hit? -2 : swing ? 4 : 0;
  if(!still && !idleMotion && t>0 && !hit && !swing && !step && (phase&7)<3) {
    // Breathe above the belt without lifting the boots off the ground.
    const belt=ay-12;
    ctx.drawImage(sprite,0,0,size,belt+1,-ax,-ay-1,size,belt+1);
    ctx.drawImage(sprite,0,belt,size,size-belt,-ax,-12,size,size-belt);
  } else ctx.drawImage(sprite,-ax+move,-ay-(hit?1:0));
  if(ore && t>0 && !hit && (phase%19===1 || phase%19===2)){
    pixelTools(ctx).spark(phase%19===1?-4:12,phase%19===1?-33:-20,sun);
  }
  ctx.restore();
  return true;
}
