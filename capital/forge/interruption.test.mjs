import { test, expect, vi } from 'vitest';
import { context, currentAudio, play, setMuted, setMix, playDialogue } from '../../docs/collab/gemini/audio/foley.js';
import { updateSoundscape } from './valley/score.js';
import { dialogue } from './dialogue.js';

test('leaving the page or losing output cancels pending voices, impacts and room fades', async () => {
  const nodes = [], node = { connect: x => x };
  class AC extends EventTarget {
    state='running'; currentTime=0;
    createDynamicsCompressor(){return {...node,threshold:{},knee:{},ratio:{}};}
    createGain(){return {...node,gain:{setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){}}};}
    async decodeAudioData(){return {duration:60};}
    createBufferSource(){
      const source={...node,context:this,playbackRate:{},start:vi.fn(),stop:vi.fn()};
      nodes.push(source);return source;
    }
    change(state){this.state=state;this.dispatchEvent(new Event('statechange'));}
    resume=vi.fn(async()=>this.change('running'));
  }
  const app=Object.assign(new EventTarget(),{AudioContext:AC});
  const tab=Object.assign(new EventTarget(),{hidden:false,querySelector:()=>null});
  const response={ok:true,arrayBuffer:async()=>new ArrayBuffer(1)};
  vi.stubGlobal('window',app);
  vi.stubGlobal('document',tab);
  vi.stubGlobal('fetch',async()=>response);
  const visit = (area) => updateSoundscape({area},.2,false);
  const loaded = () => new Promise(r=>setTimeout(r,0));
  try {
    const c=context();
    visit('shop'); await loaded(); visit('shop');
    expect(nodes).toHaveLength(2);
    const [stove,track]=nodes; c.currentTime=2;
    visit('mine');
    expect(stove.stop.mock.lastCall[0]).toBeGreaterThan(2);
    expect(play('paper',.1,1,.2,.5)).toBe(true);
    const impact=nodes.at(-1);
    app.dispatchEvent(new Event('pagehide'));
    expect(currentAudio()).toBeNull();
    expect(impact.stop.mock.lastCall).toEqual([]);
    expect(stove.stop.mock.lastCall[0]??0).toBeLessThanOrEqual(2);
    expect(track.stop.mock.lastCall[0]??0).toBeLessThanOrEqual(2);
    app.dispatchEvent(new Event('pageshow'));
    expect(currentAudio()).toBe(c);
    const finish=vi.fn(), line=playDialogue({},finish);
    c.change('interrupted');
    expect(line.stop).toHaveBeenCalledTimes(1);
    expect(finish).toHaveBeenCalledTimes(1);
    app.dispatchEvent(new Event('focus'));
    expect(c.resume).toHaveBeenCalledOnce();
    expect(currentAudio()).toBe(c);
    let deliver;
    vi.stubGlobal('fetch',()=>new Promise(res=>{deliver=res;}));
    const reading=dialogue({nora:{one:'test'}});
    const pending=reading.say('nora','one');
    const count=nodes.length;
    tab.hidden=true;tab.dispatchEvent(new Event('visibilitychange'));
    c.change('suspended');
    tab.hidden=false;tab.dispatchEvent(new Event('visibilitychange'));
    expect(currentAudio()).toBe(c);
    deliver(response);await pending;
    expect(reading.playing).toBe(false);expect(nodes).toHaveLength(count);
    setMuted(true);c.change('suspended');
    app.dispatchEvent(new Event('pageshow'));
    expect(currentAudio()).toBeNull();expect(c.resume).toHaveBeenCalledTimes(2);
    setMix('master',0);setMuted(false);
    app.dispatchEvent(new Event('focus'));
    expect(currentAudio()).toBeNull();expect(c.resume).toHaveBeenCalledTimes(2);
  } finally { vi.unstubAllGlobals(); }
});
