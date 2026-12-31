import { readFileSync } from 'node:fs';
import { beforeEach, expect, test, vi } from 'vitest';
import { movementAudio, surfaceAt } from '../movement-audio.js';
import { createGait } from '../../pixel/motion.js';
import { actionAudio } from './audio.js';
import { clips } from './clips.js';

const { play, playSample } = vi.hoisted(() => ({ play: vi.fn(), playSample: vi.fn() }));
vi.mock('../../../docs/collab/gemini/audio/foley.js', () => ({
  play, playSample, registerSampleBank() {}, hearth() {}, context() {}, strike() {},
  quench() {}, wheel() {}, setMuted() {}, isMuted() {}, currentAudio() {},
}));
vi.mock('../../../docs/collab/gemini/audio/sfx.js', () => ({ sfx: { stamp() {} } }));
const names = new Map(Object.entries(clips).map(([id, [at]]) => [at, id]));
beforeEach(() => {
  play.mockClear(); playSample.mockClear().mockReturnValue(true);
});
const takes = () => playSample.mock.calls.map(([, start]) => names.get(start));

test('each cue fits its own region of the local mono MP3', () => {
  const data = readFileSync(new URL('./actions.mp3', import.meta.url));
  expect(data.toString('ascii', 0, 3)).toBe('ID3');
  expect(Object.keys(clips)).toHaveLength(49);
  let tail = 0;
  for (const [start, duration] of Object.values(clips)) {
    expect(start - tail).toBeGreaterThan(.08);
    expect(duration).toBeGreaterThan(.1);
    tail = start + duration;
  }
  expect(tail).toBeLessThan(data.length * 8 / 96000);
});

test('roads follow the terrain. Timber and masonry bridges override the paths', () => {
  const outside = (x, y) => surfaceAt('overworld', x, y);
  expect(outside(1100, 2930)).toBe('road');
  expect(outside(960, 2930)).toBe('grass');
  expect(outside(1660, 1785)).toBe('road');
  expect(outside(1760, 1785)).toBe('grit');
  expect(outside(865, 980)).toBe('grit');
  expect(outside(1635, 2220)).toBe('wood');
  expect(outside(550, 2220)).toBe('boot');
  expect(surfaceAt('mine', 154, 109)).toBe('mine');
  expect(surfaceAt('royal-hall', 359, 535)).toBe('rug');
  expect(surfaceAt('royal-hall', 509, 455)).toBe('floor');
  expect(surfaceAt('lamp-backroom', 161, 267)).toBe('rug');
  expect(surfaceAt('lamp-backroom', 215, 213)).toBe('wood');
});

test('walking, sprinting, pausing and changing area never produce catch-up bursts', () => {
  let t = 0;
  const walk = dt => {
    const beats = [];
    const move = movementAudio({}, { step: (_, indoor, surface, speed) => beats.push({ t, surface, speed }) });
    const go = (x, y, area = 'overworld', paused = false) => {
      move({ x, y, area }, paused, dt);
      t += dt;
    };
    const n = Math.round(1.6 / dt);
    for (let i = 0; i <= n; i++) go(770 + Math.round(215 * dt * i), 2990);
    const steps = beats.length;
    expect(steps).toBeGreaterThan(5);
    expect(steps).toBeLessThanOrEqual(10);
    for (let i = 1; i < steps; i++) expect(beats[i].t - beats[i-1].t).toBeGreaterThanOrEqual(.139);
    for (let k = 0; k < 12; k++) go(1600, 2200);
    for (let k = 0; k < 8; k++) go(1600, 2200, 'overworld', true);
    go(250, 200, 'mine');
    expect(beats).toHaveLength(steps);
    for (let k = 1; k <= 6; k++) go(250, 200 - 5*k, 'mine');
    expect(beats.at(-1).surface).toBe('mine');
    return steps;
  };
  expect(Math.abs(walk(1/30) - walk(1/90))).toBeLessThanOrEqual(1);
});

test('the first step, a reversal and a restart sound on planted frames only', () => {
  for (const [area, speed, scale] of [['capital',168,1], ['overworld',215,.75], ['mine',175,.82]]) {
    let x=0, y=0;
    const gait=createGait(), dt=1/60, hits=[];
    const move=movementAudio({}, {step:()=>hits.push(Math.floor(gait.pose.phase*12))});
    const frame=()=>move({area,x,y},false,dt,gait.pose);
    frame();
    for (const direction of [1,-1,1]) {
      const before=hits.length;
      for (let i=0;i<36;i++) {
        const d=direction*speed*dt;
        x+=d*.8; y+=d*.6;
        gait.tick(dt); gait.move(d*.8/scale,d*.6/scale);
        frame();
        if (direction===1 && before===0 && i+1===Math.ceil(16*scale/(speed*dt))) expect(hits.length).toBe(1);
      }
      expect(hits.length).toBeGreaterThan(before);
      if (direction===1 && before===0) continue;
      const after=hits.length;
      for (let i=0;i<28;i++) { gait.rest(dt); frame(); }
      expect(hits.length).toBe(after);
    }
    expect(hits.every(i=>i===0 || i===6)).toBe(true);
  }
});

test('surface layers share the steps bus. Footfall variants shuffle without an immediate repeat', () => {
  for (let i=0; i<20; i++) actionAudio.step(.16, false, 'grass', 190);
  const steps = takes().filter(k => k.startsWith('grass'));
  expect(new Set(steps).size).toBe(4);
  expect(steps.slice(1).some((k,i) => steps[i] === k)).toBe(false);
  for (const material of ['mine','grit','road','wood','rug']) actionAudio.step(.16, false, material);
  for (const [, start, duration, options] of playSample.mock.calls) {
    expect(clips[names.get(start)]).toEqual([start,duration]);
    expect(options.bus).toBe('steps');
    expect(options.level).toBeGreaterThan(0);
  }
});

test('the forge wagon slows to a stop and its wheels trail the hoofbeats', () => {
  actionAudio.wagon(8, 156);
  expect(takes()).toHaveLength(0);
  actionAudio.wagon(150, 0);
  actionAudio.wagon(150, 26);
  actionAudio.wagon(150, 234);
  expect(takes().map(id => id.slice(0,-1))).toEqual(['wood','plank','wagon','wood','plank','wood','plank','wagon']);
  const gains = playSample.mock.calls.map(c => c[3].level);
  expect(gains[0]).toBeGreaterThan(gains[5]);
  expect(gains[2]).toBeLessThan(gains[7]);
});

test('swing precedes impact. A critical adds the short metal deflection', () => {
  const now = vi.spyOn(performance,'now');
  try {
    now.mockReturnValue(100);
    actionAudio.hit(false, 9);
    expect(takes()).toMatchObject([expect.stringMatching(/^air/),expect.stringMatching(/^strike/)]);
    expect(playSample.mock.calls[1][3].delay).toBeGreaterThan(0);
    actionAudio.hit(false, 9);
    expect(takes()).toHaveLength(2);
    now.mockReturnValue(520);
    actionAudio.hit(true, 15);
    expect(takes()[2]).toMatch(/^swipe/);
    expect(takes()[4]).toMatch(/^steel/);
    expect(playSample.mock.calls[3][3].delay).toBeGreaterThan(playSample.mock.calls[1][3].delay);
  } finally { now.mockRestore(); }
});

test('rockfall is specific to the risky shaft, and missing supplemental samples fall back', () => {
  actionAudio.mine('surface');
  expect(takes()).not.toContain('seam');
  actionAudio.mine('left');
  expect(takes()).not.toContain('seam');
  actionAudio.mine('right');
  expect(takes()).toContain('seam');
  playSample.mockReturnValue(false);
  actionAudio.mine('left');
  actionAudio.step(.16, false, 'grit');
  actionAudio.draw();
  expect(play.mock.calls.map(c => c[0])).toEqual(expect.arrayContaining(['thick', 'draw', expect.stringMatching(/^boot/)]));
});

test('a soft body, timber and a shield each receive a different contact layer', () => {
  const now = vi.spyOn(performance,'now');
  try {
    now.mockReturnValue(1300);
    actionAudio.hit(false, 11, 'slime');
    expect(play.mock.calls[0][0]).toBe('splash');
    now.mockReturnValue(1900);
    actionAudio.hit(false, 12, 'dummy');
    expect(takes().at(-1)).toMatch(/^wood/);
    now.mockReturnValue(2500);
    actionAudio.hit(false, 14, 'shielder');
    expect(takes().at(-1)).toMatch(/^steel/);
    now.mockReturnValue(2900);
    actionAudio.pickup(false); actionAudio.pickup(false);
    expect(play.mock.calls.filter(c=>c[0]==='change')).toHaveLength(1);
  } finally { now.mockRestore(); }
});
