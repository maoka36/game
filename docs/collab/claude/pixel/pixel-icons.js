// 16×16 手工像素图标，替换界面里的系统表情。. 透明，其余字母见 C。
const C = { k: '#2a1620', w: '#fff6dc', s: '#b9c7dc', d: '#6f7f9f', g: '#ffd75e', o: '#e08a2c', b: '#8a4b32', n: '#5a2c2a', r: '#d5402f', t: '#2aa79c', u: '#17605f', p: '#f6dfae', y: '#c99a5a', e: '#6fc25a' };
const M = {
  '⚔🗡🛡': ['............kkk.', '...........kwsk.', '..........kwsdk.', '.........kwsdk..', '........kwsdk...', '.......kwsdk....', '......kwsdk.....', '.kk..kwsdk......', '.kgkkwsdk.......', '..kgksdk........', '..kkgkk.........', '..kbkgk.........', '.kbnkkgk........', 'kgbk..kk........', 'kgk.............', '.k..............'],
  '🎒📦': ['................', '.....kkkkk......', '....kbkkkbk.....', '...kkbbbbbkk....', '..kbyyyyyyybk...', '..kbyyyyyyybk...', '.kbbbbbbbbbbbk..', '.kbnnnnnnnnnbk..', '.kbbbkggkbbbbk..', '.kbbbkgokbbbbk..', '.kbynnkknnnybk..', '.kbyyyyyyyyybk..', '.kbbyyyyyyybbk..', '..knbbbbbbbnk...', '...kkkkkkkkk....', '................'],
  '🔒': ['................', '.....kkkkk......', '....kssssdk.....', '...kskkkkdk.....', '...ksk..kdk.....', '...ksk..kdk.....', '..kkkkkkkkkk....', '..kgggggggok....', '..kggwkkggok....', '..kgggkkggok....', '..kggggkggok....', '..kgggkkggok....', '..koooooooook...', '...kkkkkkkkk....', '................', '................'],
  '📖📒': ['................', '.kkkkkk.kkkkkk..', 'krwwwwwkwwwwwrk.', 'krwyyywkwyyywrk.', 'krwwwwwkwwwwwrk.', 'krwyyywkwyyywrk.', 'krwwwwwkwwwwwrk.', 'krwyyywkwyyywrk.', 'krwwwwwkwwwwwrk.', 'krwyyywkwyyywrk.', 'krwwwwwkwwwwwrk.', 'krrrrrrkrrrrrrk.', '.kkkkkkkkkkkkk..', '................', '................', '................'],
  '🗺🧭📍': ['................', '.kkkk.kkkk.kkkk.', 'kpppkkpppkkpppk.', 'kpeppkpppkpprpk.', 'kpeepkptpkprrpk.', 'kpppykpttkpprpk.', 'kppypkptpkpyppk.', 'kpyppkptpkyppk..', 'kppyykttpyppppk.', 'kppppkytykppepk.', 'kpppkkpppkkeepk.', '.kkkk.kkkk.kkkk.', '................', '................', '................', '................'],
  '⚙🔧': ['................', '......kkk.......', '..kk.ksdk.kk....', '.kssksssdksdk...', '..ksssssssdk....', '..kssskkksdk....', '.kssk...kssdk...', 'ksssk...ksssdk..', '.kssk...kssdk...', '..kssskkksdk....', '..ksssssssdk....', '.kssksssdksdk...', '..kk.ksdk.kk....', '......kkk.......', '................', '................'],
  '📋📌': ['................', '..kkkkkkkkkkk...', '.kppppppppppyk..', '.kpnnnnnnnppyk..', '.kppppppppppyk..', '.kpnnnnnppppyk..', '.kppppppppppyk..', '.kpnnnnnnpppyk..', '.kppppppppppyk..', '.kpppppprrppyk..', '.kpppppprrrpyk..', '.kppppppprrpyk..', '.kyyyyyyyyyyyk..', '..kkkkkkkkkkk...', '................', '................'],
  '✅🟢': ['................', '................', '............kk..', '...........keek.', '..........keeuk.', '.kk......keeuk..', 'keek....keeuk...', 'keeek..keeuk....', '.keeekkeeuk.....', '..keeeeeuk......', '...keeeuk.......', '....keuk........', '.....kk.........', '................', '................', '................'],
  '💬💡❓': ['................', '..kkkkkkkkkkk...', '.kwwwwwwwwwwwk..', 'kwwwwwwwwwwwwwk.', 'kwwwwwwwwwwwwwk.', 'kwwkkwkkwkkwwwk.', 'kwwkkwkkwkkwwwk.', 'kwwwwwwwwwwwwwk.', '.kwwwwwwwwwwwk..', '..kkkwwwkkkkk...', '....kwwk........', '....kwk.........', '....kk..........', '................', '................', '................'],
  '🔨⛏⚗': ['................', '...kkkkkkkk.....', '..kwsssssdk.....', '..kssssssdkk....', '..ksssssddbk....', '...kkkkkkbbk....', '......kbbk......', '.....kbbk.......', '....kbbk........', '...kbbk.........', '..kbbk..........', '.kbnk...........', '.kkk............', '................', '................', '................'],
};
const url = {}, all = /(?:[\u2600-\u27BF\u2B50]|[\u{1F300}-\u{1FAFF}])\uFE0F?/gu, keep = '★✕';
for (const [keys, rows] of Object.entries(M)) { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); rows.forEach((r, y) => [...r].forEach((ch, x) => { if (C[ch]) { g.fillStyle = C[ch]; g.fillRect(x, y, 1, 1); } })); const u = c.toDataURL(); for (const k of keys) url[k] = u; }
function swap(n) {
  const t = n.data; all.lastIndex = 0; if (!all.test(t) || n.parentElement?.closest('script,style')) return; all.lastIndex = 0; const f = document.createDocumentFragment(); let i = 0, hit = false;
  for (const m of t.matchAll(all)) { const ch = [...m[0]][0]; if (keep.includes(ch)) continue; hit = true; f.append(t.slice(i, m.index)); i = m.index + m[0].length; if (url[ch]) { const s = document.createElement('i'); s.className = 'px-i'; s.style.backgroundImage = `url(${url[ch]})`; f.append(s); } }
  if (hit) { f.append(t.slice(i)); n.replaceWith(f); }
}
export function installPixelIcons(root) {
  const walk = (el) => { if (el.nodeType === 3) return swap(el); const w = document.createTreeWalker(el, 4), a = []; while (w.nextNode()) a.push(w.currentNode); a.forEach(swap); };
  walk(root); new MutationObserver((L) => { for (const m of L) for (const n of m.addedNodes) walk(n); }).observe(root, { childList: true, subtree: true });
}
