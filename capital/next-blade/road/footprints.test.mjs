import {describe, expect, test} from 'vitest';
import {SceneManager} from '../../../docs/collab/gemini/world/src/scene-registry.js';
import {footprints} from './footprints.js';

const scene=new SceneManager(footprints);
const stops={windmill:[1520,2660],tavern:[430,1960],minehead:[1690,1960],fort:[1100,1130]};
for(const {id,bounds:b} of footprints)describe(id,()=>{
  const x=b.x+b.w/2, y=b.y+b.h, [personX,personY]=stops[id.slice(7)];
  const clamp=(...pos)=>scene.clampAgainstSegmentObstacles(...pos,11);
  test('holds a moving player at the wall, slides at an angle, and releases on retreat',()=>{
    expect(clamp(x,y+13,x+4,y+4)).toEqual([x+4,y+11]);
    expect(clamp(x-20,y+11,x-18,y+20)).toEqual([x-18,y+20]);
    expect(clamp(b.x-11,y-5,b.x,y-8)).toEqual([b.x-11,y-8]);
  });
  test('blocks interaction through a wall and keeps the apron open',()=>{
    expect(scene.isSightBlocked(x,b.y-12,personX,personY)).toBe(true);
    expect(scene.isSightBlocked(personX,personY+22,personX,personY)).toBe(false);
    expect(clamp(personX,personY+6,personX,personY)).toEqual([personX,personY]);
  });
});
test('solid foundations do not add duplicate scene or ground artwork',()=>{
  scene.updateActiveWindow(0,0,2200,3800);
  expect(scene.activeIds.size).toBe(0);
  expect(scene.visibleIds.size).toBe(0);
});
