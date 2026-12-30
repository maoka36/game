import { buildPage } from '../build-page.mjs';

await buildPage(process.argv.includes('--play') ? 'second-play' : 'second-forge');
