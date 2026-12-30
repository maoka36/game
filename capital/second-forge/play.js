import { startStandalone } from './standalone.js';
import { mountSecondForge } from './index.js';

const key = 'forge_second_play_v1';
startStandalone(key);
mountSecondForge(document.getElementById('sf-mount'));
document.getElementById('play-again').addEventListener('click', () => {
  if (!confirm('清除此试单的进度，重新打这把剑？不会影响主线存档。')) return;
  localStorage.removeItem(key);
  location.reload();
});
document.getElementById('load').remove();
