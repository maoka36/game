import { mixLevels, setMix, isMuted, setMuted, resetMix } from './foley.js';

const labels = {master:'总音量', speech:'对白', effects:'动作', steps:'脚步', ambience:'环境', music:'配乐'};
export function mountMixer(root) {
  root.innerHTML = `<div class="mix-sliders">${Object.entries(labels).map(([id,name]) =>
    `<label>${name}<input type="range" min="0" max="100" step="1" aria-label="${name}" data-mix="${id}"><output></output></label>`).join('')}</div>
    <div class="row">
      <button type="button" class="btn btn-wood btn-sm grow" data-quiet></button>
      <button type="button" class="btn btn-wood btn-sm grow" data-defaults>恢复音量</button>
    </div>`;
  const toggle = root.querySelector('[data-quiet]');
  function sync() {
    toggle.textContent = isMuted() ? '打开声音' : '全部静音';
    toggle.setAttribute('aria-pressed', String(isMuted()));
    const levels = mixLevels();
    for (const input of root.querySelectorAll('input')) {
      input.value = levels[input.dataset.mix];
      input.nextElementSibling.value = input.value + '%';
    }
  }
  root.addEventListener('input', ({target}) => {
    setMix(target.dataset.mix, target.valueAsNumber);
    sync();
  });
  toggle.onclick = () => { setMuted(!isMuted()); sync(); };
  root.querySelector('[data-defaults]').onclick = () => { resetMix(); sync(); };
  sync();
}
