import { snd } from '../../forge/sound.js';
import css from './card.css?inline';

function element(tag, text, className) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (className) e.className = className;
  return e;
}

// The last tap used to advance a line should never sign an order or an agreement.
export function choose({ title, note, rows, illustration, leave = '先告辞', hue = 'green', seal = '灯' }) {
  return new Promise(resolve => {
    const layer = element('section', null, 'nb-note ward');
    layer.dataset.hue = hue;
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    layer.setAttribute('aria-label', title);
    const paper = element('div', null, 'ward-paper');
    if (rows.length) paper.classList.add('ward-options');
    const heading = element('h2', title);
    const sign = element('span', seal);
    sign.setAttribute('aria-hidden', 'true');
    heading.prepend(sign);
    paper.append(heading, element('p', note));
    const list = element('div', null, 'ward-rows');
    const previous = document.activeElement;
    let dispose;
    let closed = false;
    function finish(key) {
      if (closed) return;
      closed = true;
      dispose?.();
      window.removeEventListener('keydown', keydown, true);
      layer.remove();
      if (previous?.isConnected) previous.focus({ preventScroll:true });
      resolve(key);
    }
    function keydown(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(null); }
      if (e.key === 'Tab') {
        const items = [...paper.querySelectorAll('button:not(:disabled),input:not(:disabled)')];
        const idx = items.indexOf(document.activeElement);
        e.preventDefault();
        items[(idx + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
      }
      if (['e','E',' ','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
        e.stopPropagation();
        if (e.repeat) e.preventDefault();
      }
    }
    for (const [key, label, description] of rows) {
      const button = element('button', label);
      button.type = 'button';
      button.dataset.pick = key;
      if (description) button.append(element('small', description));
      button.onclick = () => finish(key);
      list.append(button);
    }
    const cancel = element('button', leave, 'ward-cancel');
    cancel.type = 'button';
    cancel.dataset.pick = 'close';
    cancel.onclick = () => finish(null);
    paper.append(list, cancel);
    layer.append(element('style', css), paper);
    for (const type of ['pointerdown', 'pointerup', 'click']) layer.addEventListener(type, ev => ev.stopPropagation());
    window.addEventListener('keydown', keydown, true);
    document.getElementById('world-app').append(layer);
    if(illustration){
      const canvas=element('canvas',null,'ward-cut');
      canvas.setAttribute('aria-hidden','true');
      heading.after(canvas);
      dispose=illustration(canvas);
    }
    list.style.pointerEvents = 'none';
    setTimeout(() => { list.style.pointerEvents = ''; }, 125);
    cancel.focus({ preventScroll:true });
    snd.page();
  });
}
