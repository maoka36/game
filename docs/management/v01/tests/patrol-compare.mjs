// Run from the parent of the two checkouts. Pass the V0.1 integration and Gemini worktrees.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const [app, gemini]=process.argv.slice(2);
const load=(root,path)=>import(pathToFileURL(resolve(root,path)));
const {patrolPoint}=await load(app,'capital/space.js');
const {onFloor}=await load(app,'capital/market/play/scene.js');
for(const [version,root] of [['9ab0700',app],['d088f5e',gemini]]){
  const {evaluatePatrolAt,CITY_PATROL_ROUTES}=await load(root,'docs/collab/gemini/world/src/city-patrol.js');
  const project=(guard)=>patrolPoint({cityPatrol:{getActor:()=>guard}});
  const points=Array.from({length:750},(_,i)=>project(evaluatePatrolAt('eileen',i/10)));
  const off=points.filter(p=>!onFloor('front',p.x,p.y));
  const summarize=p=>({x:p.x,y:p.y,passable:onFloor('front',p.x,p.y)});
  console.log(JSON.stringify({version,steps:points.length,offFloor:off.length,firstFailure:off[0] && summarize(off[0]),
    stops:CITY_PATROL_ROUTES.eileen.waypoints.map(w=>({id:w.id,...summarize(project(w))}))}));
}
