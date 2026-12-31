import { clips } from './clips.js';

// Preferences are device-wide. They never mutate a save or the player's ledger.
const settingsKey = 'forge_mix_1';
export const defaults = Object.freeze({ master: 84, speech: 100, effects: 86, steps: 68, ambience: 60, music: 52 });
const levels = { ...defaults };
const safe = (n, fallback) => Number.isFinite(n) ? Math.max(0, Math.min(100,n)) : fallback;
let muted = false;
try {
  const saved = JSON.parse(globalThis.localStorage?.getItem(settingsKey) || '{}');
  for (const key of Object.keys(levels)) levels[key] = safe(saved[key], defaults[key]);
  muted = saved.muted === true;
} catch { /* Private windows may disable storage. */ }
function remember() {
  try { globalThis.localStorage?.setItem(settingsKey,JSON.stringify({...levels,muted})); } catch { /* Keep session values. */ }
}
let ac, master, effects, bank, speech, away = false;
const buses = {}, voices = new Set(), banks = new Map(), listeners = new Set();
const silent = () => away || muted || !levels.master || globalThis.document?.hidden;
export const isMuted = () => muted;
export const mixLevels = () => ({...levels});
export function onOutputChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function busNode(key) { return buses[key]; }
export function currentAudio() { return silent() || ac?.state !== 'running' ? null : ac; }
function duck(talking) {
  const time = ac.currentTime;
  for (const [node, gain] of [[effects,.59],[buses.music,.31],[buses.ambience,.5]]) {
    const amount = node === effects ? 1 : levels[node===buses.music ? 'music':'ambience']/100;
    node.gain.setTargetAtTime(amount*(talking?gain:1), time, talking ? .028 : .22);
  }
}
function endSpeech() {
  if (!speech) return;
  // Suspended contexts may not deliver 'ended' until a later gesture.
  const { source, done } = speech;
  source.stop();
  source.onended = null;
  done();
}
function syncOutput() {
  if (!currentAudio()) {
    endSpeech();
    for (const source of voices) source.stop();
    voices.clear();
  }
  if (master) master.gain.value = currentAudio() ? levels.master/100 : 0;
  for (const fn of listeners) fn();
}
function returnToPage() {
  syncOutput();
  if (ac && !silent()) context();
}
export function setMuted(value) {
  muted = !!value;
  remember();
  syncOutput();
  if(!muted)context();
  return muted;
}
export function setMix(key,value) {
  if(!Object.hasOwn(defaults,key))return;
  levels[key]=safe(value,levels[key]);
  if (key==='master' && levels.master) context();
  if (ac && key !== 'master') {
    if (key==='speech' && levels[key]===0) endSpeech();
    if(key==='music'||key==='ambience')duck(!!speech);
    else buses[key].gain.setTargetAtTime(levels[key]/100,ac.currentTime,.018);
  }
  syncOutput();
  remember();
}
export function resetMix() {
  for (const [key,value] of Object.entries(defaults))setMix(key,value);
  setMuted(false);
}
export async function decodeSample(url, rate) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Audio unavailable');
  const bytes = await response.arrayBuffer();
  // A minute of mono music should cost the same in memory on 48 and 96 kHz devices.
  if (rate && window.OfflineAudioContext) {
    try { return await new OfflineAudioContext(1,1,rate).decodeAudioData(bytes.slice(0)); }
    catch { /* Older mobile WebKit can require the playback context. */ }
  }
  return ac.decodeAudioData(bytes);
}
function loadExtra(key) {
  const entry=banks.get(key);
  if(!ac || entry.loading)return;
  entry.loading=true;
  decodeSample(key).then(b=>{entry.buffer=b;}).catch(()=>{});
}
export function registerSampleBank(url) {
  if(!banks.has(url)) banks.set(url,{});
  loadExtra(url);
}
export function context() {
  if(silent() || typeof window==='undefined')return null;
  if(!ac){
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC)return null;
    try { ac=new AC(); } catch { return null; }
    master=ac.createGain();
    effects=ac.createGain();
    effects.connect(master);
    for (const key of ['speech','steps','effects','ambience','music']){
      const node=buses[key]=ac.createGain();
      node.gain.value=levels[key]/100;
      node.connect(key==='steps'||key==='effects'?effects:master);
    }
    const limit=ac.createDynamicsCompressor();
    limit.threshold.value=-7; limit.knee.value=6; limit.ratio.value=8;
    master.connect(limit).connect(ac.destination);
    syncOutput();
    document.addEventListener('visibilitychange', returnToPage);
    // Safari can suspend a visible page for a call or audio route change.
    // Discard deferred impacts before recovering the room at its bookmark.
    ac.addEventListener?.('statechange',syncOutput);
    window.addEventListener?.('pagehide',()=>{ away=true; syncOutput(); });
    window.addEventListener?.('pageshow',()=>{ away=false; returnToPage(); });
    window.addEventListener?.('focus',returnToPage);
    decodeSample(new URL('./workshop.mp3', import.meta.url)).then(b=>{bank=b;}).catch(()=>{});
    for (const key of banks.keys())loadExtra(key);
  }
  if(ac.state==='suspended'||ac.state==='interrupted')ac.resume().catch(()=>{});
  return ac;
}
if(globalThis.document?.addEventListener){
  // A later tap can resume audio after an incoming call, even after an initial mute.
  for (const event of ['pointerdown','keydown','touchend'])document.addEventListener(event,context,{capture:true,passive:true});
}

export function playDialogue(buffer,finish){
  if(!currentAudio() || !levels.speech)return null;
  speech?.source.stop();
  const source=ac.createBufferSource();
  source.buffer=buffer;
  source.connect(buses.speech);
  duck(true);
  const done=source.onended=()=>{
    if(speech?.source===source){speech=null;duck(false);}
    finish();
  };
  speech={source,done};
  source.start();
  return source;
}
function voice(level,rate,buffer=bank,bus='effects'){
  if(voices.size>=16){
    const oldest=[...voices].find(v=>!v.loop) || voices.values().next().value;
    oldest.stop(); voices.delete(oldest);
  }
  const source=ac.createBufferSource(),gain=ac.createGain();
  source.buffer=buffer;
  source.playbackRate.value=rate;
  gain.gain.value=level;
  source.connect(gain).connect(buses[bus]||buses.effects);
  voices.add(source);
  source.onended=()=>voices.delete(source);
  return {source,gain:gain.gain};
}
function trigger(buffer,start,size,level,rate,length,delay,bus){
  if(!buffer || !(level>0) || !(rate>0) || !(size>0) || !(length>0))return false;
  const duration=Math.min(size/rate,length),now=ac.currentTime+delay;
  const {source,gain}=voice(level,rate,buffer,bus);
  gain.setValueAtTime(level,now+duration*.68);
  gain.linearRampToValueAtTime(0,now+duration);
  source.start(now,start);
  source.stop(now+duration);
  return true;
}
export function playSample(url,start,size,{level=1,rate=1,delay=0,length=Infinity,bus='effects'}={}){
  if(context()?.state!=='running')return false;
  return trigger(banks.get(url)?.buffer,start,size,level,rate,length,delay,bus);
}
// Trim particularly sharp recordings at the source, before the limiter.
const trim={door:.69,thud:.67,draw:.8,crack:.88,steam:.87,book:.83,coin:1.14,change:.9,air0:.86};
export function play(id,level,rate=1,length=Infinity,delay=0,bus){
  if(context()?.state!=='running'||!clips[id])return false;
  const [start,size]=clips[id];
  return trigger(bank,start,size,level*(trim[id]??1),rate,length,delay,bus||(/^(boot|floor)/.test(id)?'steps':'effects'));
}

// Preserve the pitch of the recorded anvil. Vary material, attack and damping.
let heavyHit = 0, lightHit = 0;
export function strike(heavy, heat = 0.5, position = 0.5) {
  const hot = Math.min(1, Math.max(0, heat));
  const along = Math.min(1, Math.max(0, position));
  const tip = along > 0.72;
  // Thin steel rings longer. Hot steel absorbs the blow. The recorded
  // contact leads the body by a few ms instead of stacking all three peaks.
  const tail = 0.56 + along * 0.18 - hot * 0.32;
  if (heavy) {
    const i = heavyHit++ % 3;
    play(hot > 0.52 ? 'hot' : tip ? 'plate' : 'thick', 0.49, 1, tail);
    play('mass' + i, 0.44 - along * 0.11, 1, 0.28 - hot * 0.06, 0.009);
    play(tip ? 'tap' + i : 'rivet' + i, 0.08 + along * 0.11, 1, 0.24, 0.015);
  } else {
    const i = lightHit++;
    play('tap' + i % 4, 0.3 + along * 0.075);
    play(tip ? 'plate' : 'rivet' + i % 3, 0.26 - hot * 0.13, 1, tail, 0.008);
  }
  if (hot < 0.42) play('ring', (0.42 - hot) * (0.24 + along * 0.16), 1, tail, 0.023);
}

export function quench(heat = 0.6) {
  const hot = Math.min(1, Math.max(0, heat));
  play('splash', 0.24, 1, 0.44);
  play('steam', 0.13 + hot * 0.24, 1, 0.88 + hot, 0.045);
}

// A renewed contact extends one looping voice. It fades automatically when
// movement stops, the player leaves the bench or the app stops ticking.
function sustained(id, hold, release) {
  let track;
  return (level, rate = 1) => {
    if (!bank || silent() || ac.state !== 'running') return;
    const now = ac.currentTime;
    // The roaming scene may request the hearth every frame. Refresh a
    // steady level at most twice per hold, keeping a safety margin to fade.
    if (track && voices.has(track.source) && now < track.refresh &&
        Math.abs(track.level - level) < 0.006 && track.rate === rate) return;
    if (!track || !voices.has(track.source) || now >= track.end) {
      const [start, size] = clips[id];
      track = voice(0, rate);
      track.source.loop = true;
      track.source.loopStart = start;
      track.source.loopEnd = start + size;
      track.source.start(now, start);
    }
    const { source, gain } = track;
    if (track.rate !== rate) source.playbackRate.setTargetAtTime(rate, now, 0.04);
    track.rate = rate;
    track.level = level;
    track.refresh = now + hold * 0.5;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(level, now, release / 6);
    gain.setTargetAtTime(0, now + hold, release / 5);
    track.end = now + hold + release;
    source.stop(track.end);
  };
}
export const hearth = sustained('hearth', 0.23, 0.29);
export const wheel = sustained('wheel', 0.09, 0.105);
