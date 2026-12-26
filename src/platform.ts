// 平台能力的唯一出口。现在用 localStorage；接 B站 Toy SDK（云存档、排行榜）时只改这个文件。
import { newSave, Save } from './sim/state';
const KEY = 'forge-squad-v1';
export function loadGame(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return raw?.v === 1 ? { ...newSave(), ...raw } : newSave();
  } catch { return newSave(); }
}
export function saveGame(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 无痕模式存不了，不影响游玩 */ } }
export function clearGame() { try { localStorage.removeItem(KEY); } catch { /* 同上 */ } }
