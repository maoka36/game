// Native world pixels, anchored at the root (0,0). Bake only the varieties
// seen by the camera. All trees of the same variety reuse the same layers.
const woods = new Map();
const ink = '#291a29';
const bark = [ink,'#482935','#75402f','#a05833','#d08345','#f1b663'];
const ash = ['#1f1621','#39202b','#5c3230','#884633','#bd6941','#e99656'];
const leaves = {
  meadow:['#192433','#19383b','#215447','#337147','#589442','#8bb946','#bddc5d','#f0ef8d'],
  orchard:['#192438','#14383f','#155542','#26764f','#479346','#78b044','#b3d35a','#f8f09a'],
  gold:['#301e2a','#52232f','#803935','#a94b2d','#cb6826','#e49432','#ffc84a','#fff291'],
  fir:['#192036','#1a3341','#1f4d48','#276759','#3a8761','#6ba963','#9bc877','#d8e68c'],
  blue:['#151c32','#152b40','#1b414d','#235e65','#3d7880','#5c9b94','#8bc7ad','#d9e7bb'],
};
function sheet() {
  const c=document.createElement('canvas');
  c.width=112; c.height=128;
  const g=c.getContext('2d'); g.translate(56,100);
  return g;
}
function dot(g,x,y,w,h,c) {
  g.fillStyle=c;
  g.fillRect(Math.round(x),Math.round(y),w,h);
}
function oval(g,x,y,a,b,c) {
  const k=b+.3;
  for (let j=-b;j<=b;j++) {
    const dx=Math.round(a*Math.sqrt(1-j*j/(k*k)));
    dot(g,x-dx,y+j,2*dx+1,1,c);
  }
}
// Integer steps keep even the thinnest twigs attached.
function stroke(g,x,y,u,v,w,c) {
  const n=Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y),1));
  for(let i=0;i<=n;i++) dot(g,x+(u-x)*i/n,y+(v-y)*i/n,w,w,c);
}
function limb(g,p,wood) {
  for(let shade=0;shade<4;shade++) {
    for(let i=1;i<p.length;i++) {
      const [x,y,r]=p[i-1], [u,v,q]=p[i], n=Math.max(Math.abs(x-u),Math.abs(y-v));
      for(let j=0;j<=n;j++) {
        const a=j/n, w=Math.round(r+(q-r)*a), edge=shade ? 1 : 0;
        if (w<shade+1) continue;
        const size=shade===0?w:shade===1?w-2:Math.max(1, Math.floor(w*(shade===2 ? .55 : .2)));
        dot(g,x+(u-x)*a-(w>>1)+edge,y+(v-y)*a-(w>>1)+edge,size,size,wood[shade===3?4:shade]);
      }
    }
  }
}
function roots(g,dead,pine,R) {
  const b=dead?ash:bark;
  oval(g,5,7,dead?25:pine?32:42,dead?9:pine?12:16,'#1716303e');
  oval(g,3,4,dead?14:19,6,'#17122351');
  const w=dead?10:pine?13:17;
  limb(g,[[0,-3,w],[0,-10,w-3],[-3,-24,w-5],[-1,-44,w-6]],b);
  for(const d of [-1,1]) {
    limb(g,[[d*3,-13,7],[d*8,0,6],[d*15,2,4],[d*19,1,1]],b);
    limb(g,[[d*3,-5,6],[d*6,4,5],[d*11,8,1]],b);
  }
  limb(g,[[0,-9,6],[-2,1,6],[-3,7,3],[-6,9,1]],b);
  dot(g,-4,-7,4,4,b[2]); dot(g,-3,-6,1,7,b[3]);
  for(let i=0;i<9;i++) {
    const x=R(w-5)-((w-5)>>1), y=-3-R(16);
    stroke(g,x,y,x-1,y-3-R(4),1,i%3?b[1]:b[3]);
  }
  for(let i=0;i<10;i++) {
    const d=i%2?1:-1, x=d*(9+R(14)), y=1+R(7);
    oval(g,x,y,2,1,dead?'#311d27':'#2e3432');
    dot(g,x-2,y-1,3,1,dead?'#995334':'#869258');
    if (i%3===2) continue;
    const grass=dead?['#6e2f2b','#ce5832','#ff9a43']:['#1c493f','#578646','#bad45b'];
    for(let j=-1;j<=1;j++) {
      const h=3+R(5);
      stroke(g,x,y,x+j*4,y-h,2,grass[0]);
      stroke(g,x,y-1,x+j*4,y-h,1,grass[1]);
      dot(g,x+j*4,y-h,1,2,grass[2]);
    }
    if(i===0 || i===5) {
      dot(g,x-2,y-6,5,2,dead?'#db4d29':'#ffa645');
      dot(g,x-1,y-7,2,4,dead?'#ff9a3a':'#fff0a3');
      dot(g,x,y-6,1,1,'#e44e20');
    }
  }
}
function bare(g,d) {
  const branch=(...pts)=>limb(g,pts.map(([x,y,r])=>[x*d,y,r]),ash);
  branch([-1,-23,7],[-6,-39,6],[-15,-45,5],[-19,-56,2],[-18,-60,1]);
  branch([-14,-44,4],[-22,-47,3],[-25,-53,1]);
  branch([-5,-37,5],[1,-47,4],[-3,-55,2],[1,-61,1]);
  branch([0,-45,3],[6,-51,2],[6,-56,1]);
  branch([-1,-17,7],[6,-29,6],[16,-34,4],[18,-47,2],[22,-51,1]);
  branch([15,-33,4],[22,-37,2],[24,-41,1]);
  branch([6,-29,4],[8,-37,2],[6,-41,1]);
  for (const [x,y] of [[-11,-43],[10,-32],[14,-34],[17,-46],[-16,-53]]) {
    dot(g,d*x,y,2,3,'#bf4e2a'); dot(g,d*x,y,1,2,'#ff9342');
  }
}
// Overlapping sprays, a cool lower face and small broken edges towards the sun.
function oak(back,front,type,R) {
  const c=leaves[type];
  for (const d of [-1,1]) limb(back,[[-2,-19,10],[d*11,-29,7],[d*19,-45,4]],bark);
  function spray(g,x,y,r,z) {
    const h=Math.round(r*.78);
    oval(g,x,y,r,h,c[Math.max(0,z-2)]);
    oval(g,x,y-2,r-1,h-1,c[Math.max(1,z-1)]);
    for (let i=0;i<16;i++) {
      const a=i*.393, u=Math.cos(a), v=Math.sin(a), s=3+R(4);
      const xx=x+(r-2)*u, yy=y+(h-2)*v, k=Math.max(1,z-Math.round(v+.5*u));
      oval(g,xx,yy,s,s-1,c[Math.max(0,k-2)]);
      oval(g,xx-1,yy-1,s-1,s-2,c[k]);
    }
    for (let i=0;i<27;i++) {
      const dx=R(r*2)-r,dy=R(h*2)-h;
      if(dx*dx/(r*r)+dy*dy/(h*h)>1)continue;
      const v=Math.max(1,Math.min(6,z+1-Math.round(dx/r+dy/h)-R(2)));
      const xx=x+dx,yy=y+dy;
      dot(g,xx-3,yy,6,3,c[v-1]);
      dot(g,xx-2,yy-1,4,3,c[v]); dot(g,xx-1,yy-2,2,1,c[v+1]);
      dot(g,xx+3,yy-1,2,1,c[v]); dot(g,xx-4,yy+1,2,1,c[v]);
    }
  }
  for (const [x,y,r,z] of [[-24,-48,17,2],[23,-48,18,2],[-7,-60,23,2],[7,-37,11,2]]) {
    spray(back,x+R(4),y+R(4),r,z);
  }
  const layers=[[28,-47,14,3],[-29,-45,13,3],[2,-50,16,3],[18,-65,17,3],
    [-18,-66,17,4],[-21,-48,9,4],[7,-75,16,4],[-8,-74,13,5],[4,-59,10,4]];
  for(const [x,y,r,z] of layers) spray(front,x+R(5)-2,y+R(4)-2,r,z);
  if(type==='orchard') for(const [x,y] of [[-31,-50],[15,-47],[5,-67],[-16,-64],[27,-58]]) {
    const a=x+R(5),b=y+R(5);
    oval(front,a,b,3,4,'#412731'); oval(front,a,b,3,3,'#b7411c');
    oval(front,a-1,b-1,2,2,'#ff9233'); dot(front,a-2,b-2,2,1,'#fff584');
    dot(front,a,b-5,1,3,ink);dot(front,a+1,b-5,3,2,c[6]);
  }
}
function pine(back,front,type,R) {
  const c=leaves[type];
  limb(back,[[0,-20,8],[0,-61,5],[0,-86,2]],bark);
  for(let tier=0;tier<5;tier++) {
    const g=tier<2?back:front, width=[34, 25, 21, 13, 7][tier], y=-39-tier*12;
    for(let j=0;j<9;j++) {
      const i=8-j, d=i%2?1:-1, n=Math.ceil(i/2);
      const x=d*(Math.round(width*n/4)+R(3)-1), end=y+22-n*2+R(4)-tier;
      for(let m=0;m<18;m++) {
        const t=m/17, xx=x*t, yy=y+(end-y)*(1-(1-t)**1.35), w=1+Math.round(Math.sin(Math.PI*t)*6);
        const k=Math.min(5,2+(tier>1?1:0)+(x<0?1:0)+(i===0?1:0));
        dot(g,xx-w,yy-w+1,w*2+1,w*2+1,c[0]);
        dot(g,xx-w,yy-w,w*2,w*2,c[1]);
        dot(g,xx-w,yy-w,w*2-1,w+1,c[k]);
        if (m%2===0) {
          stroke(g,xx-w,yy-w,xx-w-2,yy-w+4,2,c[k-1]);
          dot(g,xx-w,yy-w,2,2,c[k+1]);dot(g,xx-w+3,yy-w,1,2,c[k+2]);
        }
      }
      if(i>0) {
        for(let j=0;j<3;j++) {
          const at=1-j*.16, u=x*at,v=y+(end-y)*at-1;
          const d=Math.sign(x), len=R(6)+3;
          stroke(g,u,v-2,u+d*5,v+len,2,c[0]);
          stroke(g,u-1,v-3,u+d*5,v+len,1,c[d<0?4:2]);
          dot(g,u-1,v-4,2,2,c[d<0?5:3]);
        }
      } else {
        for(let j=0;j<9;j++) {
          const u=R(9)-5, v=y+R(15)+1;
          stroke(g,u,v,u-4,v+5,2,c[2]);
          stroke(g,u,v-1,u-4,v+3,1,c[u<0?5:3]);
          dot(g,u-1,v-1,2,2,c[u<0?6:4]);
        }
      }
    }
  }
  for(let i=0;i<14;i++) {
    const w=Math.floor(i/3);
    dot(front,-w,i-95,w*2+1,1,c[1]); dot(front,-w,i-95,w+1,1,c[5]);
    if(i%3===1)dot(front,-w,i-95,2,1,c[7]);
    if(i%4===0 && i>0) {
      stroke(front,-w,i-95,-w-4,i-91,1,c[5]);
      stroke(front,w,i-95,w+4,i-90,2,c[2]);
    }
  }
}
function bake(kind,type,v) {
  let seed=491+343*v;
  const R=n=>{ seed=seed*16807%2147483647;return seed%n; };
  const base=sheet(),crown=kind==='deadtree'?null:sheet();
  roots(base,kind==='deadtree',kind==='pine',R);
  if(kind==='tree')oak(base,crown,type,R);
  else if(kind==='pine')pine(base,crown,type,R);
  else bare(base,v===1?-1:1);
  return [base.canvas,crown?.canvas];
}
export function drawPixelTree(ctx,p,t=0) {
  if(p?.kind!=='tree' && p?.kind!=='pine' && p?.kind!=='deadtree') return false;
  const {x,y,kind}=p;
  const type=kind==='pine' ? (x>1120 && y<2200?'blue':'fir')
    : kind==='tree' ? (y>3050?'orchard':x<1120&&y<2200?'gold':'meadow') : 'ash';
  const v=Math.abs(Math.round(x*31+y*17))%3, key=type+v;
  // Three deterministic silhouettes per palette. Maximum 33 small canvases.
  if(!woods.has(key)) woods.set(key,bake(kind,type,v));
  const [base,top]=woods.get(key),scale=p.scale??1;
  ctx.save(); ctx.translate(x,y); ctx.scale(scale,scale); ctx.imageSmoothingEnabled=false;
  ctx.drawImage(base,-56,-100);
  if(top) {
    const breeze=Math.sin(t*1.45+x*.013)+.45*Math.sin(t*2.7+y*.031);
    ctx.drawImage(top,-56+Math.round(breeze),-100);
  }
  ctx.restore();
  return true;
}
