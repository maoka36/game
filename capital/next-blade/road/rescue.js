// Coordinates are in the same 240 × 156 space as the repair paintings.
// A reversible operation never touches the save. The calling route pays
// and changes the actual axle only after the player takes the work back.
export const gear={x:73,y:66,radius:39};
export const ropes={axle:[146,92],cargo:[185,51]};
export const wedge=66;
export function counterweight(sleeve){return sleeve==='mithril'?35:65;}
export function matched(target,value) {
  return Number.isFinite(value) && Math.abs(value-target)<=6;
}
export function distance(point,x,y){return Math.hypot(point[0]-x,point[1]-y);}
export function sector(x,y) {
  const radius=distance([gear.x,gear.y],x,y);
  if(radius<13 || radius>70)return null;
  return Math.atan2(y-gear.y,x-gear.x);
}
// Ignore jumps across the hub and counterclockwise movement. A ratchet
// keeps the load in place while the hand comes back to the handle.
export function advance(done,previous,next) {
  if(previous==null || next==null)return done;
  const delta=Math.atan2(Math.sin(next-previous),Math.cos(next-previous));
  return delta>0&&delta<1.65 ? Math.min(1,done+delta/(Math.PI*2)) : done;
}
export function rescueState() {
  return {angle:null,lift:0,visual:0,anchor:10,locked:false,position:16,cleared:false};
}

// The battle can start at a distance; a cut in the close-up cannot. Keep
// both tests, even if the escort is flagged atBridge in an older save.
export function axleCrew(s,present) {
  const c=s.westCart;
  const near=p=>Math.hypot(p.x-(c.cartX-24),p.y-(c.cartY+6))<=66;
  const lea=s.items[s.lea.deliveredItemId];
  if(present.leaPresent && lea && near(s.lea))
    return {role:'lea',name:'莉雅',blade:lea};
  if(present.branPresent && near(s.bran))
    return {role:'bran',name:'布兰',blade:s.items[s.bran.assignedWeaponId]||{grip:'two',weight:16}};
  return {role:'smith',name:s.smith.name,blade:s.items[s.smith.equippedWeaponId]||{grip:'one',weight:12}};
}
