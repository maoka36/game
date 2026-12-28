// Check in the playable entry only on release. Normal builds stay in dist.
import { copyFile } from 'node:fs/promises';
await copyFile(new URL('../dist/index.html', import.meta.url), new URL('../index.html', import.meta.url));
