import {createEileen,createGuard} from '../a09/kit/eileen.js';
import url from '../a09/cast/eileen/art.png?inline';
import data from '../a09/cast/eileen/art.json';
import {moods} from '../faces/patches.js';
import {swordCanvas} from '../pixel/pixel-sword.js';

let actor;
export async function patrolReady() {
  const img = new Image();
  img.src = url;
  await img.decode();
  actor = createEileen(img,data);
}

// Use the actual sold item. A reload or a turn does not create a new handover.
function sword(g,a,weapon) {
  g.save();
  g.translate(a.x,a.y);
  g.rotate(a.kind==='hip' ? 1.06+0.04*(a.sway-1) : -1.98);
  const art = swordCanvas({...weapon,swallow:weapon.patternId==='swallow_return'});
  g.drawImage(art,-12,-10,art.width/2,20);
  g.restore();
}

export function createPatrolActor() {
  const walker = createGuard(data.stride);
  let last, nextCheck=0;
  return {
    step(point,dt,weapon) {
      const dx=point.x-(last?.x ?? point.x), dy=(point.y-(last?.y ?? point.y))*1.5;
      last=point;
      walker.tick(dt);
      const distance=Math.hypot(dx,dy);
      if (!point.paused && point.moving && distance>0 && distance<12) {
        walker.move(dx,dy);
      } else {
        walker.rest(dt);
        if (point.paused || walker.settled) walker.look('down');
        if (weapon && !point.paused && walker.settled && moods.stage.clock>=nextCheck) {
          moods.stage.trigger('eileen.hilt');
          nextCheck=moods.stage.clock+16;
        }
      }
    },
    draw(g,x,y,t,calm,weapon) {
      const gait=walker.gait;
      const pose=moods.stage.pose('eileen',{walking:gait.phase!=null || gait.view!=='down'});
      actor.draw(g,x,y,{gait,pose,t,calm,armed:!!weapon,shield:true,
        sword:weapon ? (ctx,a)=>sword(ctx,a,weapon) : null});
    }
  };
}
