import { getWorldState, subscribeWorld } from '../docs/collab/gemini/world/src/state.js';
import { direction, workshopGoal } from './guide.js';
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

  let goal = workshopGoal(getWorldState());
  subscribeWorld(s => { goal = workshopGoal(s); });

  // One quiet cue at the door. It never intercepts dragging, taps or keyboard input.
  let cue;
  function opening() {
    const { x, y } = getWorldState().location;
    const el = document.createElement('aside');
    el.className = 'opening-guide';
    el.setAttribute('role','status');
    const touch = matchMedia('(pointer:coarse)').matches;
    el.innerHTML = '<strong>铁匠街七号 · 开张头一天</strong><span>' +
      (touch ? '按住地面拖着走，靠近后点金色按钮' : '方向键或 WASD 移动，靠近后按 E') + '</span>';
    root.append(el);
    cue = {el,x,y};
  }

  function hud(s) {
    if (cue && (s.location.area !== 'shop' || Math.hypot(s.location.x - cue.x, s.location.y - cue.y) > 14 ||
          !document.getElementById('overlay-layer').hidden)) {
      cue.el.remove();
      cue = null;
    }
    if (app.dataset.area !== s.location.area) app.dataset.area = s.location.area;
    if (app.dataset.licensed !== String(s.smith.licensed)) app.dataset.licensed = String(s.smith.licensed);
    return direction(s, goal) || (s.smith.name + ' · ' + s.guild.rank + '级');
  }
  return { portrait, hud, opening, preferredOrder };
}
