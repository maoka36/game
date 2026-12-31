import { it, expect, vi } from 'vitest';
import { routeFor, updateSoundscape } from './score.js';
import { beds } from './beds.js';
import { setMix, mixLevels, busNode, resetMix, setMuted, context } from '../../../docs/collab/gemini/audio/foley.js';

it('crossfades at water, snow and four campfires and leaves the opening to the rain',()=>{
  const air=(x,y)=>routeFor({area:'overworld',x,y}).layers;
  expect(air(550,2220).stream).toBeGreaterThan(air(550,2350).stream);
  expect(air(550,2700).stream).toBe(0);
  expect(air(550,980).birds).toBe(0);
  for(const [x,y] of [[1495,2685],[455,1995],[1660,1995],[1100,1165]])expect(air(x,y).stove).toBeGreaterThan(.2);
  expect(routeFor({area:'shop'},true)).toEqual({layers:{rain:.27},track:null});
  expect(routeFor({area:'mine'}).track).toBe('northscore');
  expect(routeFor({area:'kettle-tavern'}).layers.tavern).toBeGreaterThan(0);
  let end=0;
  for(const [start,duration] of Object.values(beds)){
    expect(start).toBeGreaterThan(end);expect(duration).toBeGreaterThan(10);
    end=start+duration;
  }
});
it('clamps device volumes, ignores stale loads, avoids restarting loops and resumes from a bookmark',async()=>{
  const events=[], audio=[], node={connect:x=>x};
  class AC {
    state='running'; currentTime=0;
    createDynamicsCompressor(){return {...node,threshold:{},knee:{},ratio:{}};}
    createGain(){return {...node,gain:{setTargetAtTime:vi.fn()}};}
    async decodeAudioData(){return {duration:60};}
    createBufferSource(){
      return {...node,context:this,start(when,at){audio.push({when,at,source:this});},stop:vi.fn()};
    }
  }
  vi.stubGlobal('window',{AudioContext:AC});
  vi.stubGlobal('document',{querySelector:()=>null,addEventListener:(ev,fn)=>events.push(fn)});
  vi.stubGlobal('fetch',async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(0)}));
  try {
    const tick=()=>updateSoundscape({area:'shop'},.2,false);
    const c=context();
    setMix('steps',500);
    expect(mixLevels().steps).toBe(100);
    setMix('steps',NaN);expect(mixLevels().steps).toBe(100);
    tick();setMuted(true);
    await new Promise(r=>setTimeout(r,0));
    tick();expect(audio).toHaveLength(0);
    setMuted(false);tick();tick();
    expect(audio).toHaveLength(2);
    expect(audio[0].source.loopEnd).toBeCloseTo(150.25);
    c.currentTime=4;document.hidden=true;events[0]();
    expect(audio[1].source.stop).toHaveBeenCalledTimes(1);
    document.hidden=false;events[0]();tick();
    expect(audio[3].at).toBeCloseTo(4);
    setMix('music',0);tick();
    expect(audio[3].source.stop).toHaveBeenCalled();
    setMix('music',42);tick();
    expect(busNode('music').gain.setTargetAtTime.mock.lastCall[0]).toBe(.42);
    audio.at(-1).source.onended();
    tick();expect(audio).toHaveLength(5);
    c.currentTime+=15;tick();expect(audio).toHaveLength(6);
    expect(audio[5].at).toBe(0);
  } finally {resetMix();vi.unstubAllGlobals();}
});
