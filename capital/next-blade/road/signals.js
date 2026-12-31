// Small road encounters share the valley's one-pixel ink and foot anchor.
// Bake at most four wind/light frames per prop. Nothing here owns game state.
const ink='#251725', deep='#3e2940', timber='#612e2d', oak='#a65131', pine='#d27f41', sun='#ffc564';
const brass='#e09b43', ray='#fff2bb', slate='#43506d', steel='#8396ae', shine='#daeaf0';
const red='#bf3431', flame='#ff7149', ivy='#31543d', leaf='#699437', bud='#bfca50';
const cache=new Map();
const round=Math.round;
function pens(ctx) {
  const r=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(round(x),round(y),w,h);};
  function line(x,y,u,v,color,w=1) {
    const n=Math.max(1,Math.abs(x-u),Math.abs(y-v));
    for(let i=0;i<=n;i++)r(x+(u-x)*i/n,y+(v-y)*i/n,w,w,color);
  }
  function oval(x,y,width,height,color){
    for(let j=-height;j<=height;j++){
      const half=round(width*Math.sqrt(1-j*j/(height*height)));
      r(x-half,y+j,2*half+1,1,color);
    }
  }
  function glow(x,y,c,n) {
    for(const i of [n,n-2,n-4])if(i>0)oval(x,y,i,i,c+'22');
  }
  function glint(x,y,k,c){
    const n=[2,4,2,1][k];
    glow(x,y,c,n+1);
    r(x-n,y,2*n+1,1,c);r(x,y-n-1,1,2*n+3,c);r(x-1,y-1,3,3,'#fffbe1');
    r(x+4,y-3,1,1,c);
  }
  function turf(x,y) {
    line(x,y,x+1,y-4,ivy,2);line(x+2,y,x+5,y-2,ivy);
    line(x-1,y,x-3,y-3,leaf);line(x,y-1,x+1,y-4,bud);r(x+4,y-3,2,1,leaf);
  }
  function post(x,y,u,v){
    line(x-1,y-1,u-1,v-1,ink,5);
    line(x,y,u,v,timber,3);
    line(x,y,u,v,oak,2);
    line(x,y,u,v,pine);
  }
  function wheel(x,y,n){
    oval(x,y,n,n,ink);oval(x,y,n-1,n-1,pine);oval(x,y,n-2,n-2,timber);
    oval(x,y,n-3,n-3,deep);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      line(x,y,x+round(Math.cos(a)*(n-2)),y+round(Math.sin(a)*(n-2)),oak);
    }
    r(x-2,y-2,5,5,ink);r(x-1,y-1,3,3,brass);r(x-1,y-1,2,1,ray);
    r(x-4,y-n+2,2,1,sun);
  }
  function bell(x,y){
    r(x-2,y,5,6,ink);r(x-3,y+3,7,3,ink);r(x,y+6,1,1,ink);
    r(x-1,y+1,3,3,brass);r(x-2,y+4,5,1,sun);r(x-1,y+1,1,2,ray);
  }
  return {r,line,oval,glow,glint,turf,post,wheel,bell};
}

function cart({r,line,oval,turf,wheel},done,f){
  const lift=done?0:4;
  turf(-19,-4);
  wheel(-10,-9,7);
  line(5,-12+lift,20,-18+lift,ink,4);
  line(5,-11+lift,20,-17+lift,pine,2);
  for(const [x,y] of [[-11,-21],[-5,-26],[3,-21+lift]]){
    oval(x,y,7,8,ink);oval(x,y,6,7,'#b47948');
    oval(x-1,y-2,5,5,'#eebc70');oval(x-2,y-3,3,3,'#ffe0a0');
    r(x-3,y-10,6,4,timber);r(x-2,y-10,4,2,sun);
    r(x-2,y-8,5,1,red);
    line(x-2,y-1,x,y+1,pine);r(x+2,y-4,1,2,oak);
  }
  for(let i=0;i<30;i++){
    const x=i-19, y=-20+round(lift*i/29);
    r(x,y,1,12,ink);
    for(let k=0;k<2;k++){
      r(x,y+1+5*k,1,4,k?oak:pine);
      r(x,y+1+5*k,1,1,k?pine:sun);
    }
    if(i===3||i===22){r(x,y,3,12,deep);r(x,y+1,1,10,steel);r(x+1,y+1,1,1,shine);}
  }
  if(!done) {
    r(-5,-11,8,5,ink);r(-4,-10,7,3,slate);r(-2,-10,4,1,steel);
    for(let i=0;i<4;i++){
      const n=(i*4+f)%16;
      oval(10+round(2*Math.sin(n/2)),-14-n*2,2+(n>>2),3,n<8?'#54445db8':'#ffe5c388');
    }
  }
  wheel(done?-1:13,done?-8:-5,8);
  if(done){r(-2,-9,3,3,shine);r(-1,-8,2,2,slate);}
  turf(-13,2);
}

function herb({r,line,oval,turf,post,bell},done,f) {
  const twist=[0,1,0,-1][f];
  post(-10,-4,-7,-29);post(-7,-24,6,-33);post(-7,-26,-11,-38);
  line(-8,-9,-5,-16,timber);
  for(const [x,y] of [[-14,-36],[-8,-39],[8,-36],[3,-31]]){
    oval(x,y,5,3,ivy);oval(x-1,y-2,4,2,leaf);r(x-3,y-4,3,1,bud);
  }
  // The distress band blows loose until the bag is brought back.
  for(let i=0;i<(done?6:16);i++){
    const x=4+i,y=-33+(i>>2)+round(Math.sin(i/3)*2)+round(i*twist/6);
    r(x,y,1,6,ink);r(x,y+1,1,4,red);r(x,y+1,1,1,flame);
    if(i<8)r(3+(i>>2),-31+i,4,2,red);
  }
  r(0,-32,6,6,ink);r(1,-31,4,4,red);r(1,-31,3,1,flame);
  line(-1,-27,-1,-21,ink);
  bell(-1,-23);
  const x=done?4:10,y=done?-10:-7;
  oval(x,y-5,6,6,ink);oval(x,y-4,5,5,pine);oval(x,y-4,3,4,deep);
  r(x-10,y-6,20,14,ink);r(x-9,y-5,18,12,timber);r(x-8,y-4,14,10,oak);
  r(x-9,y-5,18,6,pine);r(x-9,y-5,15,2,sun);r(x-8,y+1,16,1,deep);
  r(x-3,y-3,7,8,ray);r(x,y-2,1,6,ivy);r(x-2,y,5,2,ivy);
  if(done)for(let i=0;i<2;i++){
    const j=14+i*4;
    r(j,-9+i,5,9,ink);r(j+1,-8+i,3,7,shine);r(j+1,-4+i,3,2,flame);
  }
  turf(-13,0);turf(1,1);
}

function spark({r,oval,turf,glint},done,f){
  turf(-17,-7);turf(14,-7);
  for(const [x,y,n] of [[2,-10,12],[-10,-7,9],[13,-5,8],[0,-4,9]]){
    oval(x,y,n,n-2,ink);oval(x,y,n-1,n-3,deep);oval(x-1,y-2,n-2,n-4,slate);
    r(x-n+4,y-n+4,n-2,2,steel);
    for(let i=0;i<3;i++)r(x-2+i*2,y+i,2,1,deep);
  }
  for(const [x,h,slope] of [[0,29,1],[-7,17,-2],[6,21,3],[-1,11,-1]]){
    const height=done?6:h;
    for(let j=0;j<height;j++){
      const u=x+round(slope*j/6),y=-7-j;
      const a=Math.min(5,height-j);
      r(u-a,y,a*2+1,1,ink);
      if(a>1){
        r(u-a+1,y,2*a-1,1,done?slate:'#176798');
        r(u-a+1,y,a,1,done?steel:'#5dc6d3');
        r(u-a+1,y,1,1,done?shine:'#e6ffff');
        if(j>height-8)r(u,y,a-1,1,done?steel:'#b3f5ff');
      }
    }
  }
  if(!done)glint(8,-35,f,'#a9f9ff');
  turf(-13,1);
}

function feather({r,line,post,turf,bell},done,f){
  post(-10,-3,-10,-43);
  r(-12,-46,7,6,ink);r(-11,-45,5,4,brass);r(-11,-45,4,1,ray);
  line(-9,-49,-12,-46,ink,2);line(-9,-49,-7,-46,ink,2);r(-9,-47,1,3,sun);
  for(let i=0;i<28;i++){
    const x=-7+i;
    const y=-41+round(1.5*Math.sin(i*.25+f*1.57))+round(i*(done?0:.23));
    const h=20-Math.max(0,i-19)*2;
    r(x,y,1,h,ink);r(x,y+1,1,h-2,'#2a3f71');
    r(x,y+1,1,1,brass);r(x,y+h-3,1,2,brass);
    if(i<5||i>14)r(x,y+2,1,h-5,'#456897');
    if(i>=3&&i<=16){
      const a=Math.min(3,i-3,16-i);
      const n=y+16-round((i-3)*.83);
      r(x,n-a,1,2*a+1,shine);r(x,n-a,1,a+1,'#ffffef');
      if(i===8||i===11)r(x,n+2,1,2,slate);
    }
  }
  bell(-4,-19);
  for(let i=0;i<26;i++){
    if(!done&&i>10&&i<17)continue;
    const y=done?-10+round(4*Math.sin(i/8)):(i<=10?-11+i:-2+round(1.4*Math.sin(i)));
    r(i-8,y,1,3,timber);r(i-8,y,1,1,i%3?sun:oak);
  }
  if(done){r(16,-14,4,15,ink);r(17,-12,2,12,pine);r(16,-11,4,2,ray);}
  turf(-15,1);turf(10,1);
}

function thief({r,line,oval,turf,glow,glint},done,f){
  for(let i=0;i<6;i++){
    const x=-1+i*4+(i%2?3:0),y=2-6*i;
    r(x,y-3,4,3,'#45283cbb');r(x+1,y+1,3,2,'#3f2434cc');
  }
  turf(-18,-3);
  if(!done){
    glow(-6,-14,'#ffb52f',16);
    oval(-6,-11,13,10,ink);oval(-6,-11,12,9,'#59294a');oval(-7,-13,10,7,'#914264');
    oval(-10,-14,6,4,'#bf6863');r(-10,-17,6,1,'#fa9f6e');
    for(const s of [-1,1]){
      line(-7,-20,-7+s*5,-25,ink,5);line(-6,-19,-6+s*5,-24,'#a6505c',3);
      line(-6,-19,-7+s*9,-9,deep,2);line(-6,-19,-7+s*9,-9,sun);
    }
    r(-10,-21,9,4,ink);r(-9,-20,7,2,brass);r(-8,-20,4,1,ray);
    r(-10,-14,8,8,ink);r(-9,-13,6,6,brass);r(-9,-13,5,1,ray);
    r(-7,-11,2,3,ink);glint(-3,-17,f,sun);
  }else{
    oval(-6,-3,12,4,deep);oval(-6,-4,11,3,'#8a3d58');
    line(-13,-6,0,-4,pine);line(-12,-5,-7,-3,sun);
  }
  turf(-10,2);
}

function lamp({r,line,oval,glow,glint},done,f){
  for(let i=-21;i<=20;i+=8){
    r(i,-11,4,15,timber);r(i,-11,3,14,oak);r(i,-9,1,12,pine);
  }
  for(const y of [-10,-1]){r(-24,y,49,3,deep);r(-24,y,49,1,steel);}
  for(const x of [-10,10]){
    oval(x,-6,6,6,ink);oval(x,-6,5,5,slate);oval(x,-6,3,3,deep);
    r(x-1,-7,3,3,steel);r(x-1,-7,2,1,shine);
  }
  for(const [x,y] of [[-10,-23],[0,-27],[9,-23],[-3,-21]]){
    oval(x,y,6,6,ink);oval(x,y,5,5,slate);r(x-2,y-4,5,3,steel);r(x-2,y-4,3,1,shine);
  }
  for(let j=0;j<17;j++){
    const n=19-(j>>2);
    r(-n,-26+j,2*n+1,1,ink);r(2-n,-26+j,2*n-3,1,j%7?slate:deep);
    r(2-n,-26+j,7,1,steel);
  }
  for(const y of [-26,-12]){r(-19,y,39,4,ink);r(-18,y+1,37,2,slate);r(-17,y+1,25,1,steel);}
  line(-4,-19,4,-15,sun,2);line(-3,-15,4,-19,sun,2);
  for(const x of [-12,12]){
    r(x-3,-27,7,7,ink);r(x-2,-26,5,6,brass);r(x-1,-25,3,5,ink);
    if(x>0&&!done)continue;
    r(x-5,-22,11,11,ink);r(x-4,-21,9,9,oak);r(x-3,-20,7,7,flame);
    r(x-2,-20,5,6,sun);r(x-1,-19,3,4,ray);r(x-3,-12,7,1,brass);
    glow(x,-17,'#ffab32',f===2?10:8);
  }
  if(!done)glint(15,-4,f,'#ffa855');
}

const designs={cart,herb,spark,feather,thief,lamp};
export function paintSignal(ctx,kind,x,y,t,calm,done) {
  if(!Object.prototype.hasOwnProperty.call(designs,kind))return false;
  const still=calm || (done && kind!=='lamp' && kind!=='feather');
  const f=still ? 0 : Math.floor(t*4)&3;
  const key=kind+(done?'+':'-')+f;
  let sheet=cache.get(key);
  if(!sheet){
    sheet=document.createElement('canvas');
    sheet.width=56;sheet.height=64;
    const g=sheet.getContext('2d');g.translate(28,55);
    const pen=pens(g);
    pen.oval(0,-1,21,5,'#27172562');
    designs[kind](pen,done,f);
    cache.set(key,sheet);
  }
  ctx.drawImage(sheet,round(x)-28,round(y)-55);
  return true;
}
