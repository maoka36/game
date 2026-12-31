import css from './next-blade.css?inline';
import font from './font.css?inline';
import { createShow, artReady } from './show.js';
import { createTale } from './story.js';
import { titlePage } from './ui.js';
import { commissionStage } from '../../docs/collab/gemini/world/src/bran-commission.js';
import { getWorldState, mutateWorld } from '../../docs/collab/gemini/world/src/state.js';

document.head.append(Object.assign(document.createElement('style'), { textContent: font + css }));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const show = createShow({ calm });
const tale = createTale(show, {
  calm, query: new URLSearchParams(),
  checkpoint(part) {
    if (getWorldState().nextBlade !== part) mutateWorld(s => { s.nextBlade = part; });
  },
});

globalThis.__CAPITAL_SAMPLE__ = {
  storageKey: import.meta.env.HAS_VOICE_TRIAL ? 'forge_voice_trial_v3' : 'forge_next_play_v1',
  guildEnding: true,
  stage: show.stage,
  seed() {
    // Rebuild the cast at a boundary instead of loading an empty room mid-cutscene.
    const s = getWorldState();
    if (commissionStage(s) === 'done') Object.assign(s.location, { area: 'shop', x: 214, y: 494 });
  },
  install(core, scenery, more) {
    show.install(core, more);
    show.held = true;
    const chapter = tale.join(core, scenery, more);
    const resume = async () => {
      const part = getWorldState().nextBlade;
      while (!show.engine) await new Promise(requestAnimationFrame);
      await tale.begin(['walk', 'd', 'n', 'e'].includes(part) ? part : 'b');
    };
    return {
      ...chapter,
      story(s, { onDone }) {
        const stage = commissionStage(s);
        if (stage === 'done') {
          onDone(false);
          resume();
          return true;
        }
        const forge = () => scenery.story(getWorldState(), {
          onDone() {
            // A failed save leaves the sword ready. Keep the player at the
            // transaction instead of silently starting the next chapter.
            if (commissionStage(getWorldState()) !== 'done') {
              const retry = document.createElement('button');
              retry.className = 'btn btn-gold nb-retry';
              retry.textContent = '交付未保存，点此重试';
              retry.onclick = () => { retry.remove(); forge(); };
              document.getElementById('world-app').append(retry);
              return;
            }
            onDone(false);
            resume();
          },
        });
        if (stage === 'none') artReady().then(() => titlePage({ opening: true, onStart: forge }));
        else forge();
        return true;
      },
    };
  },
};
