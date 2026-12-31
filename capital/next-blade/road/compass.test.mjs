import {test,expect} from 'vitest';
import {SceneManager} from '../../../docs/collab/gemini/world/src/scene-registry.js';
import {footprints} from './footprints.js';
import {jobs} from './errands.js';
import {waypoint} from './compass.js';
const scene=new SceneManager(footprints);
const locations=[[1100,3040],[550,2315],[1520,2660],[430,1960],[1690,1960],[1100,1130],...Object.values(jobs).map(j=>[j.x,j.y])];
test.each(locations.map(([x,y])=>[{x,y}]))('compass route to %j is walkable',target=>{
  for(const start of [...locations,...footprints.map(({bounds:b})=>[b.x+b.w/2,b.y-50])]){
    let [x,y]=start;
    for(let i=0;i<800&&Math.hypot(x-target.x,y-target.y)>12;i++){
      const q=waypoint(x,y,target);
      const d=Math.hypot(q.x-x,q.y-y);
      if(d<1)break;
      [x,y]=scene.clampAgainstSegmentObstacles(x,y,x+8*(q.x-x)/d,y+8*(q.y-y)/d);
      if(y>1330&&y<2180&&Math.abs(x-1100)<45)throw new Error('ridge '+[x,y,start]);
      if(y>2180&&y<2255&&Math.abs(x-550)>120&&Math.abs(x-1635)>125)throw new Error('river '+[x,y,start]);
    }
    expect(Math.hypot(x-target.x,y-target.y),String(start)+' at '+[x,y]).toBeLessThan(13);
  }
});
