import { onFloor, sideOf } from '../market/play/scene.js';

// Both directions share the same corners, including the steps and the
// narrow bend where the arch switches between the two planes of the city.
export const riverWalk = [[1122,480],[1180,475],[1194,462],[1217,356],[1213,334],[1226,294],[1440,258],[1700,218],[1782,208]];
const square = [960,532], fork=[430,483];
const west=[[160,374],fork,[565,608],[710,622],[870,602],square];
const north=[fork,[430,322]], hall=[square,[965,434],[949,340]];
const river=[square,...riverWalk,[1836,193]];
const fountain=[river[1],[1090,551]];
const market=[river.at(-1),[2094,193],[2118,217],[2412,247],[2568,241],[2592,223],[2634,163],[2640,157],[2676,133],[2700,127],[2712,115]];
// The lane behind the bakery ends in a hook. Return around the east
// side of the stall before walking west to the arch.
const lane=[market[2],[2370,201],[2376,156],[2355,153],[2350,130],[2307,130]];
const laneBend=[lane[3],[2320,153],[2318,140]];
export const streets = [west,north,hall,river,fountain,market,lane,laneBend];
const ends={shop:west[0],north:north.at(-1),'royal-hall':hall.at(-1),'lamp-backroom':river.at(-1),fountain:fountain.at(-1)};

// A small tree, not a path search per frame. Walk to the nearest stretch,
// then head along it towards the requested door. This never moves the hero.
function orient(point,from,next) {
  for (const line of streets) {
    const i=line.indexOf(point);
    if (i<0) continue;
    for (const p of [line[i-1],line[i+1]]) {
      if (p && p!==from) { next.set(p,point); orient(p,point,next); }
    }
  }
}
const routes=new Map(Object.values(ends).map(end=>{
  const next=new Map();
  orient(end,null,next);
  return [end,next];
}));

export function clearStreet(side,x,y,tx,ty) {
  const steps=Math.ceil(Math.hypot(tx-x,ty-y)/6);
  for(let i=1;i<=steps;i++) {
    const px=x+(tx-x)*i/steps, py=y+(ty-y)*i/steps;
    if(!onFloor(side,px,py))return false;
    const other=sideOf(side,px,py);
    if(other!==side && onFloor(other,px,py))side=other;
  }
  return true;
}

export function trailPoint({x,y,streetSide='front'},to) {
  const end=ends[to], route=routes.get(end);
  if (!route || Math.hypot(x-end[0],y-end[1])<24) return null;
  const candidates=[];
  for(const [a,b] of route) {
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const u=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));
    const px=a[0]+u*dx,py=a[1]+u*dy, d=Math.hypot(px-x,py-y);
    if(d<=200)candidates.push({d,px,py,b});
  }
  // When close to a corner look a few paces ahead to keep the marker
  // from spinning around the player. Never draw through a footprint.
  candidates.sort((a,b)=>a.d-b.d);
  const path=candidates.find(({px,py})=>clearStreet(streetSide,x,y,px,py));
  if (!path) return null;
  let {px:tx,py:ty,b:toward,d:best}=path;
  let left=Math.max(0,92-best);
  while(toward && left>0) {
    const dx=toward[0]-tx,dy=toward[1]-ty,dist=Math.hypot(dx,dy);
    const k=dist===0?1:Math.min(1,left/dist);
    if(!clearStreet(streetSide,x,y,tx+k*dx,ty+k*dy))break;
    tx+=k*dx;ty+=k*dy;left-=dist;
    toward=route.get(toward);
  }
  if(Math.hypot(tx-x,ty-y)<12 || !clearStreet(streetSide,x,y,tx,ty))return null;
  return [tx,ty];
}

// Draw on the cobbles below the actors. The dark edge and light tip keep
// the direction legible on both the shaded river walk and the sunlit square.
export function paintTrail(g,x,y,[tx,ty],time,still) {
  const dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy);
  const ux=dx/d,uy=dy/d;
  const first=Math.abs(uy)*18+31;
  for(let i=0;i<3;i++) {
    const distance=first+i*15;
    if(distance>d+3)break;
    const px=Math.round(x+ux*distance),py=Math.round(y+uy*distance);
    for(const size of [4,2]) {
      g.fillStyle=size===4?'#49352b':still||Math.floor(time*3)%4!==i?'#ffdb7d':'#fff6c2';
      for(let j=-4;j<=4;j++) {
        const r=Math.abs(j);
        g.fillRect(px-Math.round(ux*r+uy*j)-size/2,py+Math.round(ux*j-uy*r)-size/2,size,size);
      }
    }
  }
}
