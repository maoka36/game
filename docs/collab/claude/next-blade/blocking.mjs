// Optional floor rehearsal, never imported by the game. Run with Node from any directory.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {onRoom,metric} from '../../../../capital/halls/play/walk.js';
const hall = JSON.parse(readFileSync(new URL('../../../../capital/halls/rooms.json', import.meta.url))).rooms['royal-hall'];
// Feet in the real room. Use the existing trader once. Reserve a slot before walking into it.
export const blocking = {
  cast: {smith:[257,471], hero:[318,489], trader:[377,508]},
  actions: [
    ['老铁匠领走整批单', 'smith', [[202,469],[201,432]]],
    ['掌柜走到柜台', 'hero', [[257,471]]],
    ['粮商跟进一步', 'trader', [[318,489]]],
    ['会长拒绝，掌柜收印侧让', 'hero', [[232,517]]],
    ['位置腾空，粮商上前', 'trader', [[257,471]]]
  ]
};
export function check(plan=blocking){
  const pos=structuredClone(plan.cast);
  const extras=hall.people.filter(q=>!(q.key in pos));
  let min=Infinity, samples=0;
  const stats=[];
  for (const [cue,id,waypoints] of plan.actions){
    const start=[...pos[id]];
    for (const point of waypoints){
      const [x,y]=pos[id], dx=point[0]-x, dy=point[1]-y;
      const n=Math.ceil(metric(dx,dy)*4);
      assert(n>0);
      for(let j=0;j<=n;j++){
        pos[id]=[x+dx*j/n,y+dy*j/n];
        samples++;
        const cast=Object.entries(pos);
        for (const [k,[u,v]] of cast){
          assert(onRoom(hall,u,v),cue+' foot blocked '+k);
          for(const [b,[a,c]] of [...cast,...extras.map(o=>[o.key,o.at])]){
            if(b===k)continue;
            const d=Math.hypot(u-a,2*(v-c)); // same projection as sidestep, conservative pair spacing
            assert(d>=52,cue+' overlaps '+k+'/'+b);
            min=Math.min(d,min);
          }
        }
      }
    }
    stats.push({cue,id,start,end:pos[id]});
  }
  return {stats,samples,minProjectedDistance:min};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  console.log(check());
  const bad=structuredClone(blocking);
  bad.actions.splice(3,1); // trader tries to stand on the protagonist
  assert.throws(()=>check(bad),/overlaps/);
  console.log('PASS · floor, actor spacing, occupied-slot negative control');
}
