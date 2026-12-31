import { footprints } from './footprints.js';
// Keep the map marker on the destination. The field arrow points to a bank
// or a mountain pass when the straight line to that marker is not walkable.
function bank(x,y,target) {
  const north=target.y<=2180, fort=target.y<1330;
  const left=x<1100, toLeft=target.x<1100;
  const localBridge=left?550:1635;
  const acrossRidge=north&&!fort&&left!==toLeft;
  if(y<1330 && !fort){
    if(acrossRidge || Math.abs(x-1100)<100)return {x:north&&toLeft?840:1360,y:1210};
  }
  if(y>=1330&&y<=2180&&(fort||acrossRidge)){
    if(fort || y<1700)return {x:left?960:1240,y:1210};
    if(Math.abs(x-localBridge)>72)return {x:localBridge,y:2100};
    return {x:localBridge,y:2350};
  }
  if(y>2180&&y<2255){
    return {x:localBridge,y:north&&!acrossRidge?2080:2350};
  }
  if(y>=2255&&north || y<=2180&&!north){
    const bridge=north&&!fort ? toLeft?550:1635 : localBridge;
    if(Math.abs(x-bridge)>72)return {x:bridge,y:north?2330:2100};
    return {x:bridge,y:north?2080:2350};
  }
  if(target.y>3032&&Math.abs(x-1100)>100)return {x:1100,y:2960};
  return target;
}

// Work in the direction of travel. Either side of a building can be
// the entry edge when guiding to a roadside stop rather than its door.
export function waypoint(x,y,target) {
  const next=bank(x,y,target);
  const sign=next.y<y?-1:1;
  const from=sign*y, to=sign*next.y;
  for(const {bounds:b} of footprints){
    const l=b.x-11,r=b.x+b.w+11;
    const near=(sign>0?b.y:-b.y-b.h)-11, far=near+b.h+22;
    if(to<=far || from>=far || Math.max(x,next.x)<=l || Math.min(x,next.x)>=r) continue;
    const line=at=>x+(Math.max(at,from)-from)*(next.x-x)/(to-from);
    const a=line(near),z=line(far);
    if(Math.max(a,z)<=l || Math.min(a,z)>=r) continue;
    const guide=x<=l?l-20:x>=r?r+20:x<(l+r)/2?l-20:r+20;
    return {x:guide,y:sign*(x>l&&x<r?near-8:far+16)};
  }
  return next;
}
