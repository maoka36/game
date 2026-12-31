// The same fires emit sound and offer shelter. Coordinates match src/ui/anime.ts.
export const fires = [
  {id:'mill', name:'风车溪', x:1495,y:2685},
  {id:'ford', name:'河湾驿', x:455,y:1995},
  {id:'pit', name:'青石矿', x:1660,y:1995},
  {id:'keep', name:'灰烬前哨', x:1100,y:1165},
];

const clear = {rain:0,snow:0};
export function weatherAt(s) {
  if (s.nextBlade !== 'roam' || s.location.area !== 'overworld' || !s.village.windmillFixed) return clear;
  const y=s.location.y;
  // No reload rolls or real-time deadlines. On subsequent trips the shower
  // returns with the vein exposed on the southern bank.
  if(y<1390)return {rain:0,snow:Math.min(1,(1390-y)/215)*(s.road?.pump ? .46 : 1)};
  if(!s.westCart.cleared || s.road?.round?.ids?.includes('spark')){
    const river = Math.max(0,1-Math.abs(y-2220)/440);
    if(river)return {rain:Math.min(1,river*1.6),snow:0};
  }
  return clear;
}

const mod = (x,n)=>x-n*Math.floor(x/n);
// The clock belongs to the simulation. No particles, timers or work while offscreen.
export function drawWeather(view,s,t,reduceMotion) {
  const {rain,snow}=weatherAt(s);
  if(!rain && !snow)return;
  const {ctx:g,viewW:w,viewH:h,cv,camX,camY}=view;
  if(!w || !h)return;
  const still=s.settings.skipAnim || s.settings.reduceFlash || reduceMotion;
  if(still)t=0;
  g.save();
  g.setTransform(cv.width/w,0,0,cv.height/h,0,0);
  g.fillStyle=snow?'#dfedff':'#243963';
  g.globalAlpha=(snow || rain)*.09;
  g.fillRect(0,0,w,h);
  const count=Math.min(180,Math.ceil(w*h/(rain?1680:2240)));
  for(let i=0;i<count;i++){
    const near=i%3===0, z=near?1.15:.82;
    const x=Math.floor(mod((i*73.179+Math.sin(i*4)*75)-z*(camX+t*(rain?68:15))+(snow?Math.sin(t*1.6+i)*6:0),w+16))-8;
    const y=Math.floor(mod(i*113.41+Math.cos(i)*25+z*(t*(rain?266:29)-camY),h+16))-8;
    if(rain) {
      g.fillStyle='#c7e7f5';
      g.globalAlpha=rain*(near?.41:.22);
      if(i%5===0 && !still){
        const p=mod(i*.31+t*2,1);
        if(p<.45) {
          const xx=Math.floor(mod(i*31-camX,w)),yy=Math.floor(mod(i*73-camY,h));
          const r=1+Math.floor(p*10);
          g.fillRect(xx-r,yy,r*2,1);
          g.fillRect(xx-r-1,yy-1,1,1); g.fillRect(xx+r,yy-1,1,1);
        }
      } else {
        g.fillRect(x,y,1,3);
        if(near && !still){g.fillRect(x-1,y+3,1,4);g.fillRect(x-2,y+7,1,2);}
      }
    } else {
      g.fillStyle=near?'#fffde9':'#ddf8ff';
      g.globalAlpha=snow*(near?.85:.56);
      g.fillRect(x,y,near?2:1,near?2:1);
      if(i%12===0)g.fillRect(x-1,y,4,1);
    }
  }
  g.restore();
}
