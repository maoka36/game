// node capital/next-blade/build-voice.mjs /path/to/audition
// The directory contains cast.json and mix/{speaker,speaker2,...}.mp3.
// Optional scriptText anchors a trial reading to the unchanged scene line.
// Keep account data and unapproved takes outside of the game repository.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildPage } from '../build-page.mjs';

const dir = process.argv[2];
if (!dir) throw Error('Provide a folder containing cast.json and mix/');
const cast = JSON.parse(await readFile(join(dir, 'cast.json'), 'utf8'));
const bank = Object.create(null);
for (const [id, { lines }] of Object.entries(cast)) {
  if (!/^[a-z]+$/.test(id)) throw Error('Invalid speaker');
  bank[id] = Object.create(null);
  for (const [i, { text, scriptText = text }] of lines.entries()) {
    const file = id + (i ? i + 1 : '') + '.mp3';
    if (typeof text !== 'string' || !text.trim() || typeof scriptText !== 'string' || !scriptText.trim() || bank[id][scriptText]) throw Error('Invalid or duplicate line in ' + file);
    const bytes = await readFile(join(dir, 'mix', file));
    const url = 'data:audio/mpeg;base64,' + bytes.toString('base64');
    bank[id][scriptText] = scriptText === text ? url : { text, url };
  }
}
await buildPage('next-play', bank);
