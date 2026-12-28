import { inkText } from './pixel/pixel-text.js';

// In world units. The real opening in WorldSim.clampWalkable is [950,1250].
// Cache the skyline on the city side so a second, obsolete town is never
// visible underneath the walkable city. This is the foreground pass only.
const top = 3032;
let cache;
function draw() {
  const cv = document.createElement('canvas');
  cv.width = 1100;
  cv.height = 400;
  const g = cv.getContext('2d');
  let seed = 1487;
  const rnd = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
  function box(x,y,w,h,c) {
    g.fillStyle=c;
    g.fillRect(Math.round(x),Math.round(y),w,h);
  }
  const shade=['#615063','#81687a','#826c72','#927d7d','#735f6c'];
  function stone(x,y,w,h) {
    box(x,y,w,h,'#423449');
    for(let j=0;j<h-5;j+=6) for(let i=(j%12 ? -6 : 0);i<w;i+=12) {
      const start = Math.max(0,i), len = Math.min(w,i+11) - start;
      box(x+start,y+j,len,5,shade[Math.floor(rnd()*5)]);
      box(x+start,y+j,len,1,'#ab9389');
      box(x+start+Math.floor(rnd()*(len-2)),y+j+2,2,1,'#75616d');
    }
  }
  function roof(x,y,width,h,blue) {
    const palette = blue ? ['#223247','#354461','#475674','#51668a','#7183a1'] :
      ['#482433','#6b333e','#8f4344','#ad5948','#d27a55'];
    for(let i=0;i<h;i+=4) {
      const inset=Math.round((h-i)*0.6);
      const left=x+inset, len=width-inset*2;
      box(left,y+i,len,6,palette[0]);
      for(let j=1;j<len-4;j+=5) {
        box(left+j,y+i,5,3,palette[rnd()>.6?2:3]);
        box(left+j,y+i,1,4,palette[1]);
        box(left+j+1,y+i,2,1,palette[4]);
      }
    }
    box(x,y+h,width,2,palette[1]);
    box(x,y+h+2,width,3,'#261d30');
  }
  function house(x,y,width,h) {
    box(x+4,y,width-8,h+30,'#392939');
    box(x+6,y+h+5,width-12,23,'#82534b');
    for (let j=11;j<width-10;j+=15) {
      box(x+j,y+h+8,9,14,'#402c37');
      box(x+j+1,y+h+9,3,7,'#ecab54');
      box(x+j+5,y+h+9,3,7,'#ffc96d');
    }
    roof(x,y,width,h,rnd()<0.4);
  }
  box(0,18,1100,382,'#503444');
  for(let y=22;y<400;y+=29) {
    for(let x=-Math.round(rnd()*52);x<1100;) {
      const w=55+Math.round(rnd()*45);
      house(x,y+Math.floor(rnd()*11),w,20+Math.round(rnd()*3)*4);
      x+=w-2;
    }
  }
  for(const x of [0,625]) {
    stone(x,1,475,24);
    box(x,1,475,2,'#ceb59f');
    box(x,3,475,1,'#514556');
    for(let i=x+1;i<x+465;i+=15){
      box(i,0,9,7,'#4f3d50');
      box(i,0,8,5,'#9d8785');
      box(i,0,8,2,'#ebcfa4');
    }
  }
  // The tiled entrance continues the northern road. Two towers frame the usable opening.
  for(let i=0;i<20;i++) {
    const start=475+2*i, len=150-4*i;
    box(start,18+i*4,len,4,'#ad8a72');
    for(let j=1;j<len-5;j+=9) box(start+j,i*4+18,8,3,rnd()>.6?'#ccac86':'#bc9b7b');
  }
  stone(475,94,150,18);
  for(const x of [443,601]) {
    stone(x,24,56,90);
    box(x,25,56,4,'#332c42');
    for (const i of [x+8,x+39]) {
      box(i,43,8,21,'#34263a'); box(i+2,45,4,16,'#edad51');box(i+2,45,2,13,'#ffda7a');
    }
    roof(x-5,0,66,32,true);
    box(x+19,36,18,38,'#2a2440');
    box(x+20,36,16,35,'#d0a44e');
    box(x+21,36,14,33,'#193f5e');
    for(let j=0;j<6;j++)box(x+27-j,47+j*2,2+j*2,2,'#edc86e');
    box(x+27,55,2,9,'#edc86e');
  }
  const mist=g.createLinearGradient(0,30,0,235);
  mist.addColorStop(0,'rgba(37,28,46,0.05)');
  mist.addColorStop(1,'rgba(37,28,46,0.77)');
  g.fillStyle=mist;
  g.fillRect(0,30,1100,370);
  return cv;
}
export function drawGate(ctx, { bottom, time, calm }) {
  if (bottom<top) return;
  cache ??= draw();
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(cache,0,top,2200,800);
  const y=3102+(calm?0:Math.round(2*Math.sin(time*4)));
  inkText(ctx,'往南 · 回铁匠街',1100,y,'#ffeda7');
  ctx.fillStyle='#ffdc7f';
  for(let i=0;i<5;i++)ctx.fillRect(1091+2*i,y+6+2*i,18-4*i,2);
  ctx.restore();
}
