// 台词表 → 台本：node capital/next-blade/second-scenes/tools/script.mjs
import { readFile, writeFile } from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url)), { LINES } = await import('data:text/javascript,' + encodeURIComponent(await readFile(path.join(dir, '../lines.js'), 'utf8')));
const NAME = { nora: '诺拉', maeve: '梅芙', finn: '芬恩', hark: '哈克', eileen: '艾琳', hero: '掌柜' }, out = path.resolve(dir, '../../../../docs/collab/p1/second/claude/SCRIPT.md');
const head = '# 台本 · 第二炉\n\n台词以 `capital/next-blade/second-scenes/lines.js` 为准，本页由 `node capital/next-blade/second-scenes/tools/script.mjs` 生成，不要手改。\n\n“点一下”是玩家能不能提前跳到下一句。配音接上以后，没说完的那句会一起停。掌柜的名字用玩家自己的。\n\n';
const rows = part => '| 编号 | 镜头 | 谁 | 台词 | 动作 | 语气 | 点一下 |\n| --- | --- | --- | --- | --- | --- | --- |\n' + Object.entries(LINES).filter(([id]) => part.test(id)).map(([id, l]) => `| ${id} | ${l.shot} | ${NAME[l.who]} | ${l.text} | ${l.act} | ${l.note || '—'} | ${l.cut ? '可以' : '等动作'} |`).join('\n') + '\n\n';
await writeFile(out, head + '## F · 接票、回铺、芬恩示范\n\n' + rows(/^[rf]/) + '## G · 哈克验剑\n\n一次只演一个毛病，`g_two` 到 `g_other` 只会出现其中一句。\n\n' + rows(/^g/) + '## H · 试剑、请柬、收章\n\n`h_low` 和 `h_mid` 按重量二选一。\n\n' + rows(/^h/)); console.log(out);
