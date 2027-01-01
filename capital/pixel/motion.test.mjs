import {expect,test} from 'vitest';
import {createGait,walkTracks} from './motion.js';
import frames from './art/people.json';

test('vertical reversals keep the same cheek visible during horizontal stick jitter',()=>{
  const gait=createGait(), frame=walkTracks(frames);
  gait.move(-2,0);
  gait.move(0,-2);
  for(const dx of [.1,-.1,.2,-.2]){
    gait.move(dx,2);
    expect(gait.pose.face).toBe(-1);
    for(const who of ['ryan','ella']) expect(frame(who,gait.pose)).toContain('_side');
    gait.tick(1/60);
  }
  gait.tick(1/60);
  expect(frame('ella',gait.pose)).toContain('_down');
});

test('an interrupted left-right pivot yields to the new direction without changing the foot clock',()=>{
  const gait=createGait(), frame=walkTracks(frames);
  gait.move(-2,0);
  gait.move(2,0);
  expect(gait.pose.via).toBe('down');
  const phase=gait.pose.phase;
  gait.move(0,-3);
  expect(frame('ryan',gait.pose)).toContain('_up');
  expect(gait.pose.phase).toBeCloseTo(phase+3/64);
  gait.move(0,3);
  expect(gait.pose.via).toBe('side');
  gait.move(-1,0);
  expect(gait.pose.via).toBeNull();
  expect(gait.pose.face).toBe(-1);
});
