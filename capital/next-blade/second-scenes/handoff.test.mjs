import { expect, test } from 'vitest';
import { RIG, elbow } from '../../a09/kit/arm.js';
import guard from '../../a09/cast/eileen/art.json';
import { walkable } from '../../pixel/shop-scene.js';
import { HARK, OFFER, OFFER_ANGLE, PALM, SMITH, STEP_BACK, WAIT, receiveAt } from './handoff.js';
import { RIM, along, slant, travel } from './rim.js';

test.each(['ryan', 'ella'])('%s 递剑和退剑时与哈克握同一点，剑尖方向一致', who => {
  const rig = RIG[who], target = [SMITH[0] - OFFER[0], OFFER[1] - SMITH[1]];
  const { h } = elbow(rig.side.at, target, rig.len, -1);
  expect([SMITH[0] - h[0], SMITH[1] + h[1]]).toEqual(OFFER);
  expect(Math.PI - OFFER_ANGLE).toBeCloseTo(PALM[2]);
});

test('艾琳站定后，手套和哈克的掌心对齐，两人进退都留出空位', () => {
  const [dx, dy] = guard.hand.hold, [x, y] = receiveAt(guard.hand.hold);
  expect(Math.abs(x + dx - (HARK[0] - PALM[0]))).toBeLessThan(0.51);
  expect(Math.abs(y + dy - (HARK[1] + PALM[1]))).toBeLessThan(0.51);
  for (const [start, end] of [[WAIT, [x, y]], [SMITH, STEP_BACK]]) {
    for (let i = 0; i <= 24; i++) {
      const [px, py] = start.map((v, k) => v + (end[k] - v) * i / 24);
      expect(walkable(px, py)).toBe(true);
      expect(Math.hypot(px - HARK[0], 2 * (py - HARK[1]))).toBeGreaterThan(52);
    }
  }
});

test.each([90, 150, 174, 180])('刃长 %i 时，盾沿让开，剑尖沿鞘口进出并完全离鞘', length => {
  const reach = travel(length);
  for (let i = 0; i <= 60; i++) {
    const [hx, hy] = along(RIM.short, i / 60);
    expect(Math.hypot(hx - RIM.edge[0], hy - RIM.edge[1])).toBeGreaterThan(30);
    const d = reach * i / 60, [x, y] = along(d, 1), a = slant(1);
    expect(x + d * Math.cos(a)).toBeCloseTo(RIM.hip[0]);
    expect(y + d * Math.sin(a)).toBeCloseTo(RIM.hip[1]);
    const [wristX, wristY] = along(d + RIM.hold, 1);
    expect(Math.min(wristX, wristY)).toBeGreaterThan(24);
  }
  expect(reach - length).toBeGreaterThan(4);
});
