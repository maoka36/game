// A trial build supplies local MP3 data, keyed by speaker and the exact script line.
// Never synthesize at runtime or hold up a scene when playback is unavailable.
import { context, currentAudio, mixLevels, onOutputChange, playDialogue } from '../../docs/collab/gemini/audio/foley.js';

export function dialogue(bank, getContext = context, play = playDialogue) {
  let current;
  function stop() {
    const line = current;
    current = null;
    line?.source?.stop();
  }
  async function say(id, text) {
    stop();
    const take = bank[id]?.[text];
    const url = typeof take === 'string' ? take : take?.url;
    if (!url) return;
    const c = getContext();
    if (!c || c.state !== 'running') return;
    const line = current = { until: performance.now() + 1200 };
    const finish = () => { if (current === line) current = null; };
    // A fast hide/show can happen entirely inside one decode. A line from
    // before that interruption must not start over the following scene.
    const unwatch = getContext === context && onOutputChange(() => {
      if (!currentAudio() || !mixLevels().speech) finish();
    });
    try {
      const data = await (await fetch(url)).arrayBuffer();
      const buffer = await c.decodeAudioData(data);
      if (current !== line) return;
      if (performance.now() > line.until || c.state !== 'running') return finish();
      line.until = performance.now() + buffer.duration * 1000 + 500;
      line.source = play(buffer, finish);
      if (!line.source) finish();
    } catch { finish(); }
    finally { if (unwatch) unwatch(); }
  }
  return {
    say, stop,
    subtitle(id, text) { return bank[id]?.[text]?.text ?? text; },
    get playing() {
      if (current && performance.now() > current.until) stop();
      return !!current;
    },
  };
}
