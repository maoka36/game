import { direction } from './guide.js';
import { preferredOrder } from './orders.js';

export function installInterface({ people, meta, hooks }) {
  const app = document.getElementById('world-app');
  const root = document.getElementById('viewport-wrap');
  // The card uses the same frames as the walking character, with no second portrait atlas.
  app.style.setProperty('--cast', 'url("' + people + '")');
  const portrait = gender => {
    const f = meta[gender ? 'ella' : 'ryan'];
    return '<span class="smith-portrait" aria-hidden="true"><i style="width:' + f.w +
      'px;background-position:-' + f.x + 'px -' + f.y + 'px"></i></span>';
  };

  let plaque;
  hooks.registerPresentationHook('chapterSignoff', (payload, opt) => {
    plaque?.remove();
    if (opt.skipAnim) return null;
    const el = document.createElement('aside');
    el.className = 'chapter-banner' + (opt.reduceFlash ? ' still' : '');
    el.setAttribute('role','status');
    const title = document.createElement('strong');
    const note = document.createElement('span');
    title.textContent = payload.title;
    note.textContent = payload.subtitle || '';
    el.append(title, note);
    root.append(el);
    plaque = el;
    const dismiss = () => el.remove();
    setTimeout(dismiss, 3600);
    return { el, dismiss };
  });

  function hud(s) {
    if (app.dataset.area !== s.location.area) app.dataset.area = s.location.area;
    if (app.dataset.licensed !== String(s.smith.licensed)) app.dataset.licensed = String(s.smith.licensed);
    return direction(s) || (s.smith.name + ' · ' + s.guild.rank + '级');
  }
  return { portrait, hud, preferredOrder };
}
