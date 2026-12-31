import { test, expect } from 'vitest';
import { pumpStroke, sendBeat, testCasting, joints } from './rules.js';

test('the signal distinguishes short and sustained pressure, never player reading speed', () => {
  expect(sendBeat(0, 240, false).next).toBe(1);
  expect(sendBeat(1, 220, true).next).toBe(2);
  expect(sendBeat(2, 500, true).next).toBe(3);
  expect(sendBeat(2, 500, false).next).toBe(0);
  expect(sendBeat(2, 800, false).next).toBe(3);
  expect(sendBeat(0, 800, true).next).toBe(0);
});
test('only a full stroke displaces water', () => {
  const state = [0.4, 0.45, 1, 1, 0.54, 0.93, 0.54, 0.01, 0, 1, 0]
    .reduce(pumpStroke,{ handle:0, strokes:0 });
  expect(state).toEqual({handle:0, strokes:4});
});
test('a replaceable joint and three passing observations are required', () => {
  expect(testCasting([2,2,2],joints[0]).letters.map(x=>x.pass)).toEqual([false,true,true]);
  expect(testCasting([2,2,2],joints[1]).ok).toBe(true);
  expect(testCasting([2,3,1],joints[2]).ok).toBe(true);
  expect(testCasting([3,3,1],joints[2]).ok).toBe(false);
  expect(testCasting([6,0,0],joints[1]).letters.map(x=>x.pass)).toEqual([true,false,false]);
});
