import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { movementAudio } from './movement-audio.js';
import { clips } from '../../docs/collab/gemini/audio/clips.js';
import { clips as actions } from './actions/clips.js';
import { snd } from './sound.js';
import { sfx } from '../../docs/collab/gemini/audio/sfx.js';

test('boots follow travel, not frames, teleportation, scripted movement or blocked input', () => {
  const log = [];
  const move = movementAudio({ guild: {} }, {
    door: () => log.push('door'),
    step: (_, indoor) => log.push(indoor ? 'room' : 'street'),
  });
  const go = (x, area = 'capital', paused = false) => move({ x, y: 12, area }, paused);
  for (const x of [0, 0, 0, 13, 26, 39, 39, 999]) go(x);
  for (let x = 1000; x <= 1090; x++) go(x, 'capital', true);
  for (const x of [0, 13, 26, 39]) go(x, 'shop');
  go(20); go(0, 'guild'); go(0, 'guild'); go(22, 'capital', true);
  assert.deepEqual(log, ['street', 'door', 'room', 'door', 'door']);
});

test('the audio sprite has separated clips and a valid local MP3', () => {
  const bytes = readFileSync(new URL('../../docs/collab/gemini/audio/workshop.mp3', import.meta.url));
  assert.equal(bytes.toString('ascii', 0, 3), 'ID3');
  let end = 0;
  for (const [start, size] of Object.values(clips)) {
    assert.ok(start - end >= 0.07 && size > 0);
    end = start + size;
  }
  assert.ok(end < bytes.length * 8 / 112000);
});

test('the bench and world share mute and work without Web Audio', () => {
  sfx.setMuted(true);
  assert.equal(snd.wake(), null);
  snd.clang(true, 0.9);
  assert.equal(sfx.toggleMute(), false);
  snd.quench(0.6);
  sfx.hammer();
  snd.grind(0.3, false);
});

test('all bench and world cues reference existing recordings and stop on mute', async () => {
  const played = [];
  const param = { setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} };
  const node = () => ({ connect: dest => dest, gain: param, threshold: {}, knee: {}, ratio: {} });
  const { vi } = await import('vitest');
  const stop = vi.fn();
  class AudioContext {
    currentTime = 0;
    state = 'running';
    createGain = node;
    createDynamicsCompressor = node;
    decodeAudioData = async bytes => ({ url: bytes.url });
    createBufferSource() {
      return { ...node(), playbackRate: param, stop, start(time, offset) {
        const catalog = this.buffer.url.endsWith('actions.mp3') ? actions : clips;
        played.push(Object.keys(catalog).find(id => catalog[id][0] === offset));
      } };
    }
  }
  vi.stubGlobal('window', { AudioContext });
  vi.stubGlobal('document', { addEventListener() {} });
  vi.stubGlobal('fetch', async url => ({ ok: true, arrayBuffer: async () => ({ url: String(url) }) }));
  try {
    snd.wake();
    await new Promise(resolve => setTimeout(resolve, 0));
    for (let i = 0; i < 4; i++) snd.clang(false, 0.7, 0.1);
    assert.deepEqual(played.filter(id => id.startsWith('tap')).sort(), ['tap0', 'tap1', 'tap2', 'tap3']);
    snd.clang(true, 0.88);
    snd.clang(true, 0.28);
    assert.ok(played.includes('hot') && played.includes('thick'));
    for (const api of [snd, sfx]) {
      for (const [name, cue] of Object.entries(api)) {
        if (!['toggleMute', 'setMuted', 'grind', 'hearth'].includes(name)) cue();
      }
    }
    for (let i = 0; i < 5; i++) { snd.hearth(0.1); snd.grind(1, false); }
    assert.equal(played.filter(id => id === 'wheel').length, 1);
    assert.equal(played.filter(id => id === 'hearth').length, 1);
    assert.ok(!played.includes(undefined));
    assert.ok(played.some(id => id.startsWith('cross')));
    const count = played.length;
    stop.mockClear();
    sfx.setMuted(true);
    assert.ok(stop.mock.calls.length > 0);
    snd.clang(true, 0.9); sfx.stamp(); snd.grind(1, true);
    assert.equal(played.length, count);
  } finally {
    sfx.setMuted(false);
    vi.unstubAllGlobals();
  }
});
