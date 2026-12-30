import { buildPage } from '../build-page.mjs';

await buildPage(process.argv.includes('--play') ? 'next-play' : 'next-blade');
