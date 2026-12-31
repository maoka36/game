import { test, expect, vi } from 'vitest';
import { movementAudio } from './movement-audio.js';
import { clips } from '../../docs/collab/gemini/audio/clips.js';
import { context, strike, quench, hearth, playDialogue, setMuted, play } from '../../docs/collab/gemini/audio/foley.js';

test('shop fire falls off with distance and stops renewing out of the room or behind a modal', () => {
  const levels = [];
  const move = movementAudio({}, { door() {}, step() {}, hearth(v) { levels.push(v); } });
  move({ area: 'shop', x: 128, y: 326 });
  move({ area: 'shop', x: 214, y: 516 });
  move({ area: 'shop', x: 214, y: 516 }, true);
  move({ area: 'capital', x: 128, y: 326 });
  expect(levels).toHaveLength(2);
  expect(levels[0]).toBeGreaterThan(levels[1]);
  expect(levels[0]).toBeLessThan(0.075);
});

test('physical transients, voice priority, continuous beds, interruptions and delayed cues', async () => {
  const notes = [], gains = [];
  const node = () => ({ connect: dest => dest });
  class AudioContext {
    currentTime = 0;
    state = 'running';
    createGain() {
      const gain = { setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime: vi.fn() };
      gains.push(gain);
      return { ...node(), gain };
    }
    createDynamicsCompressor() { return { ...node(), threshold: {}, knee: {}, ratio: {} }; }
    decodeAudioData() { return {}; }
    resume() { return Promise.resolve(); }
    createBufferSource() {
      return { ...node(), playbackRate: { setTargetAtTime() {} }, stop: vi.fn(),
        start(time, offset) { notes.push({ at: time, offset, source: this }); } };
    }
  }
  vi.stubGlobal('window', { AudioContext });
  vi.stubGlobal('document', { addEventListener() {} });
  vi.stubGlobal('fetch', async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }));
  try {
    const ac = context();
    await new Promise(r => setTimeout(r, 0));
    ac.state = 'suspended';
    strike(true, 1);
    expect(notes).toHaveLength(0);
    ac.state = 'running';
    strike(true, 0.8);
    expect(notes[0].offset).toBe(clips.hot[0]);
    expect(notes[1].at).toBeGreaterThan(notes[0].at);
    expect(notes[2].at).toBeGreaterThan(notes[1].at);
    quench();
    expect(notes.at(-1).offset).toBe(clips.steam[0]);
    expect(notes.at(-1).at).toBeGreaterThan(notes.at(-2).at);
    hearth(0.05);
    const loop = notes.at(-1).source;
    for (let i = 0; i < 24; i++) {
      ac.currentTime += 0.004;
      hearth(0.05);
      play('boot0', 0.1);
    }
    expect(loop.stop).toHaveBeenCalledTimes(1);
    const a = playDialogue({}, vi.fn());
    const b = playDialogue({}, vi.fn());
    a.onended();
    expect(gains[1].setTargetAtTime.mock.lastCall[0]).toBeLessThan(1);
    b.onended();
    expect(gains[1].setTargetAtTime.mock.lastCall[0]).toBe(1);
    play('paper', 0.2, 1, 0.4, 0.04);
    const delayed = notes.at(-1).source;
    setMuted(true);
    expect(delayed.stop).toHaveBeenCalledTimes(2);
    expect(loop.stop).toHaveBeenCalledTimes(2);
  } finally {
    setMuted(false);
    vi.unstubAllGlobals();
  }
});
