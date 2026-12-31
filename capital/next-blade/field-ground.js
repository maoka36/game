// One texel per 2 world units. Keep the collision boundaries in world.js and
// the map's real bridge spans, including the full width of the timber deck.
import { WORLD } from '../../src/sim/data.ts';

export const trails = [
  [[1100,3060],[1100,2740]],
  [[1100,2740],[1490,2690],[1635,2220],[1680,1980],[1690,1440]],
  [[1100,2740],[720,2560],[550,2220],[455,1980],[520,1450]],
  [[520,1450],[820,1240],[1100,1150],[1100,420]],
  [[1690,1440],[1380,1240],[1100,1150]]
];
const ash = ['#483036','#54363b','#5d3e41','#644340','#754844'];
const scree = ['#434254','#545468','#606176','#666c80','#777888'];
const autumn = ['#635047','#745e42','#877446','#98864e','#b29459'];
const meadow = ['#466242','#567542','#678b49','#799b51','#91a956'];
const soil = ['#734f42','#996848','#af8259','#c4986b','#dcaf78','#ecc585'];

export function bakeValley(){
  const cv=document.createElement('canvas');
  const w=cv.width=WORLD.width/2,h=cv.height=WORLD.height/2;
  const g=cv.getContext('2d',{alpha:false});
  const box=(x,y,a,b,c)=>{
    g.fillStyle=c;
    g.fillRect(Math.floor(x),Math.floor(y),a,b);
  };
  let seed=341;
  const rand=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(seed*n/4294967296);};
  const zone=(x,y)=>y<590+Math.sin(x*.02)*18?ash:y>=1090?meadow:x<550?autumn:scree;
  // Broken patches of grass and cooler rock. The same seed survives reloads.
  for(let y=0;y<h;y+=5)for(let x=0;x<w;x+=7)box(x,y,7,5,zone(x,y)[2]);
  for(let i=0;i<10500;i++){
    const x=rand(w),y=rand(h),a=rand(27)+8,p=zone(x,y),k=rand(9);
    const c=p[k<2?1:k<6?2:3];
    for(let j=0;j<5;j++){
      const r=a-Math.abs(j-2)*3+rand(4);
      box(x-r,y+j*3,2*r,3,c);
    }
  }
  for(let i=0;i<30000;i++){
    const x=rand(w),y=rand(h),p=zone(x,y);
    box(x,y,rand(7)+2,1,p[1]);box(x+1,y-1,3,1,p[3]);
    if(rand(4))continue;
    if(p===scree||p===ash){
      const size=rand(6)+3;
      box(x,y,size,2,p[0]);box(x+1,y-2,size-1,3,p[1]);box(x+1,y-2,size-2,1,p[4]);
      if(p===ash&&rand(6)===0){box(x+1,y-3,2,1,'#e97647');box(x+2,y-5,1,1,'#ffcd7a');}
    }else{
      for(let j=0;j<4;j++){
        const l=rand(4)+1;
        box(x+j*2,y-l,1,l,p[0]);box(x+j*2-1,y-l-1,1,2,p[4]);
      }
      if(!rand(6)){
        const petals=['#f0d373','#ffdfc2','#df8676'][rand(3)];
        box(x+2,y-5,2,2,petals);box(x+6,y-3,2,1,petals);
      }
    }
  }
  function trace(run){
    trails.forEach((path,i)=>{
      for(let j=1;j<path.length;j++){
        const [x,y]=path[j-1],dx=path[j][0]-x,dy=path[j][1]-y;
        const steps=Math.ceil(Math.hypot(dx,dy)/4);
        for(let q=0;q<steps;q++)run((x+dx*q/steps)/2,(y+dy*q/steps)/2,i?18:24);
      }
    });
  }
  for(const [edge,col] of [[3,0],[2,1],[0,2],[-2,3],[-6,4]]){
    trace((x,y,rad)=>{
      const r=rad+edge+rand(3);
      for(let v=-r;v<=r;v+=2){
        const span=Math.round(Math.sqrt(r*r-v*v));
        box(x-span,y+v,span*2+1,2,soil[col]);
      }
    });
  }
  trace((x,y,r)=>{
    for(let k=0;k<10;k++){
      const dx=rand(2*r+12)-r-6,dy=rand(2*r+12)-r-6;
      if(dx*dx+dy*dy>(r+6)**2)continue;
      const l=rand(4)+1;
      box(x+dx,y+dy,l,1,soil[2+rand(3)]);
      if(l===4)box(x+dx,y+dy-1,3,1,soil[5]);
    }
  });
  // Sunlit lip and shadowed faces of the spine.
  for(let y=665;y<1087;y+=8){
    const x=528, b=rand(5);
    box(x-2,y,49,10,'#383040');
    for(let j=0;j<3;j++){
      const u=x+j*14+rand(3)-1;
      box(u,y,13,9,j===2?'#4b4253':'#645769');
      box(u,y,11,6,j===2?'#5b5062':'#85747a');
      box(u+1,y,9,2,j===2?'#786678':'#b39a8d');
      box(u+2,y+2,b,5,'#917f80');
      if(!rand(3))box(u+5,y+4,3,4,'#574c61');
    }
  }
  // The river and two distinct crossings.
  box(0,1088,w,43,'#4e3840');box(0,1091,w,36,'#296078');
  for(let i=0;i<1800;i++){
    const x=rand(w),y=1092+rand(34);
    const col=['#25556c','#397690','#4894a1','#6bb5b1','#b3e2c8'][rand(10)<9?rand(3):3+rand(2)];
    box(x,y,rand(14)+1,1,col);
  }
  for(let x=0;x<w;x+=5){
    const j=rand(3);
    box(x,1086+j,6,3,'#77644a');box(x,1086+j,6,1,'#a89662');
    box(x,1091+j,5,2,'#234a61');box(x,1125+j,6,1,'#7ec7b4');
    box(x,1127+j,6,2,'#806845');
  }
  for(const [x,end,wood] of [[215,335,false],[755,880,true]]){
    box(x-3,1082,end-x+6,56,'#3c3036');
    for(let y=1083;y<1136;y+=6){
      const shade=rand(2);
      for(let u=x;u<end;){
        const len=Math.min(end-u,wood?41+rand(50):8+rand(10));
        box(u,y,len-1,5,wood?['#985b39','#875037'][shade]:['#a98e76','#9b8272','#ab9179'][rand(3)]);
        box(u,y,Math.max(0,len-2),1,wood?'#d48e50':'#dab695');
        box(u+1,y+2,Math.max(0,len-4),1,wood?'#734434':'#927664');
        u+=len;
      }
    }
    for(const u of [x-4,end-2]){
      box(u,1078,6,60,'#392d36');
      for(let y=1078;y<=1134;y+=7){
        box(u+1,y,4,6,wood?'#774634':'#847071');
        box(u+1,y,4,2,wood?'#df9558':'#d2b7a2');
      }
      for(const y of [1075,1127]){
        box(u-2,y,10,12,'#322636');box(u-1,y+1,8,9,'#725452');
        box(u-1,y+1,8,4,'#bc9370');box(u+1,y+1,4,2,'#ffdf94');
      }
    }
  }
  for(let y=995;y<1299;y++){
    const x=Math.floor(817+(y<1090?(1090-y)*.25:y>1130?(1130-y)*.29:0));
    if(y%7<3)box(x-10,y,21,1,y%7===0?'#543d35':'#886140');
    for(const u of [x-7,x+7]){
      box(u-1,y,3,1,'#453a43');box(u,y,1,1,'#b6ada2');
    }
  }
  return cv;
}
