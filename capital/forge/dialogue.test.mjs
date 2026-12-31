import { test } from 'vitest';
import assert from 'node:assert/strict';
import { dialogue } from './dialogue.js';

const bank = { bran: { a: 'data:,a', b: 'data:,b' } };
const ctx = { state: 'running', decodeAudioData: async () => ({ duration: 1 }) };

test('a skipped line cannot start late or silence its successor when it finishes', async () => {
  const log = [], ends = [];
  const speech = dialogue(bank, () => ctx, (_, end) => {
    ends.push(end);
    log.push('start');
    return { stop: () => log.push('stop') };
  });
  const slow = speech.say('bran', 'a');
  speech.stop();
  await slow;
  assert.deepEqual(log, []);
  await speech.say('bran', 'a');
  await speech.say('bran', 'b');
  ends[0]();
  assert.equal(speech.playing, true);
  await speech.say('other', 'b');
  assert.equal(speech.playing, false);
  assert.deepEqual(log, ['start', 'stop', 'start', 'stop']);
});

test('mute, unsupported audio, decode errors and normal completion release the text timer', async () => {
  const bad = { ...ctx, decodeAudioData: async () => { throw Error('broken clip'); } };
  for (const c of [null, { state: 'suspended' }, bad, ctx]) {
    let ended;
    const speech = dialogue(bank, () => c, (_, end) => { ended = end; return {}; });
    await speech.say('bran', 'b');
    assert.equal(speech.playing, c === ctx);
    ended?.();
    assert.equal(speech.playing, false);
  }
});

test('shared protagonist subtitles use the selected character and never fall back to the other voice', async () => {
  const line = '铁匠街七号，我来申请入会。';
  const both = { ryan: { [line]: 'data:,Ryan' }, ella: { [line]: 'data:,Ella' } };
  const heard = [];
  const decodeAudioData = async bytes => ({ name: new TextDecoder().decode(bytes), duration: 1 });
  const speech = dialogue(both, () => ({ ...ctx, decodeAudioData }), buffer => {
    heard.push(buffer.name);
    return { stop() {} };
  });
  await speech.say('ryan', line);
  await speech.say('ella', line);
  await speech.say('ella', '另一句话');
  await speech.say('finn', line);
  assert.deepEqual(heard, ['Ryan', 'Ella']);
  assert.equal(speech.playing, false);
});

test('alternate audition wording is scoped to the speaker and keyed by the original line', async () => {
  const script = '我刚给布兰打过一把。';
  const take = { text: '整批？我刚给布兰打过一把。', url: 'data:,Ella' };
  const speech = dialogue({ ella: { [script]: take }, ryan: { [script]: 'data:,Ryan' } },
    () => ctx, () => ({ stop() {} }));
  assert.equal(speech.subtitle('ella', script), take.text);
  assert.equal(speech.subtitle('ryan', script), script);
  assert.equal(speech.subtitle('ella', '没录的台词'), '没录的台词');
  await speech.say('ella', script);
  assert.equal(speech.playing, true);
  await speech.say('ella', take.text);
  assert.equal(speech.playing, false);
});
