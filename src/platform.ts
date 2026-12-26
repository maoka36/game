// 平台能力的唯一出口。原型用 localStorage；接 B站 Toy SDK（云存档、排行榜）时只改这个文件。
const KEY = 'yaoguai-night-market';
export interface SaveData { best: number; bestNight: number; wins: number }
const EMPTY: SaveData = { best: 0, bestNight: 0, wins: 0 };

export function loadSave(): SaveData {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...EMPTY }; }
}
/** 记录一局成绩，返回是否破纪录 */
export function recordRun(score: number, night: number, won: boolean): boolean {
  const s = loadSave();
  const isBest = score > s.best;
  const next = { best: Math.max(s.best, score), bestNight: Math.max(s.bestNight, night), wins: s.wins + (won ? 1 : 0) };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 无痕模式下存不了，不影响游玩 */ }
  return isBest;
}
