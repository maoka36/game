import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { movementAudio } from './movement-audio.js';
import { clips } from '../../docs/collab/gemini/audio/clips.js';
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
