// Share one decoder, limiter and mute switch with the workshop and dialogue.
import { play, playSample, registerSampleBank } from '../../../docs/collab/gemini/audio/foley.js';
import { clips } from './clips.js';

const url = new URL('./actions.mp3', import.meta.url);
registerSampleBank(url);
const choices = new Map();
let seed = Date.now() >>> 0;
function shuffleIndex(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor(seed / 4294967296 * n);
}

// A short shuffle bag per contact surface. No consecutive duplicates at
// a refill, no changes to the simulation's random sequence.
function next(key, count = 3) {
  let pool = choices.get(key);
  if (!pool) { pool = { last: -1, left: [] }; choices.set(key, pool); }
  if (!pool.left.length) {
    for (let i = 0; i < count; i++) pool.left.push(i);
    for (let i = count - 1; i > 0; i--) {
      const j = shuffleIndex(i + 1);
      [pool.left[i], pool.left[j]] = [pool.left[j], pool.left[i]];
    }
    if (pool.last === pool.left[count - 1]) {
      [pool.left[0], pool.left[count - 1]] = [pool.last, pool.left[0]];
    }
  }
  pool.last = pool.left.pop();
  return key + pool.last;
}

function cue(name, level, delay = 0, rate = 1, bus = 'effects', length = Infinity) {
  const [start, duration] = clips[name];
  return playSample(url, start, duration, { level, delay, rate, bus, length });
}
let beat = 0;
function step(level = 0.18, indoors = false, surface = indoors ? 'floor' : 'boot', speed = 150) {
  const count = beat++;
  const pace = Math.min(1, Math.max(0, speed / 200));
  const gain = level * (count % 2 ? .88 : 1) * (.7 + pace * .35);
  const rate = .965 + pace * .05 + (count % 2 ? .012 : -.012);
  const foot = (name, strength = 1, delay = 0) => cue(name, gain * strength, delay, rate, 'steps');
  const hard = () => play(next(indoors ? 'floor' : 'boot'), gain, rate, indoors ? .32 : .24);
  switch (surface) {
    case 'grass':
      if (!foot(next('grass', 4))) return hard();
      // A soft heel under the leaf rustle.
      foot(next('rug'), .36);
      break;
    case 'road':
      if (!foot(next('road', 4))) return hard();
      if (count % 3 !== 0) foot(next('grit', 4), .36, .013);
      break;
    case 'grit':
      if (!foot(next('grit', 4))) return hard();
      if (pace > .62) foot(next('road', 4), .65);
      break;
    case 'mine':
      hard();
      foot(next('grit', 4), .56, .019);
      if (count % 3 === 1) foot(next('stone'), .18, .059);
      break;
    case 'wood':
      if (!foot(next('wood'), .83)) return hard();
      foot(next('plank', 2), .44, .006);
      if (count % 7 === 3) play('thud', gain * .18, 1, .24, .016, 'steps');
      break;
    case 'rug':
      if (!foot(next('rug'), .78)) return hard();
      // Carpet damps the heel. Preserve a little movement from the boot.
      foot(next('strap', 2), .26, .024);
      break;
    default: hard();
  }
}

// Two footfalls in one eight-frame stride. The axles trail the horse by 170px.
// Distance falloff follows the wagon passing the forge, even during slow dialogue.
function wagon(speed = 0, x = 0) {
  if (speed < 12) return;
  const phase = Math.floor(x / 26);
  const near = pos => Math.max(.06, 1 - Math.abs(pos - 214) / 460);
  const pace = Math.min(1, speed / 150);
  const gain = near(x + 170) * (.55 + pace * .45);
  const hoof = phase % 2 === 0;
  if (!cue(next('wood'), gain * (hoof ? .19 : .15), 0, hoof ? .89 : 1, 'steps', .12)) {
    play('knock1', gain * .09, .79, .11, 0, 'steps');
    return;
  }
  cue(next('plank', 2), gain * .09, hoof ? .057 : .031, 1.08, 'steps', .085);
  if (phase % 3 === 0) {
    cue(next('wagon'), near(x) * (.045 + .11 * pace), 0, .81 + .2 * pace, 'effects', .58);
  }
}

function draw(quick = false) {
  if (!cue(next('cross'), quick ? .21 : .27, .03, 1, 'effects', quick ? .21 : .35)) {
    play('draw', .17, 1, quick ? .21 : .34);
    return;
  }
  cue(next('strap', 2), .12, 0, 1, 'effects', .18);
  cue(next('steel', 2), .13, quick ? .085 : .165);
}

function sheathe() {
  if (!cue(next('strap', 2), .16)) play('rasp', .12, .96, .27);
  play('set', .22, 1, .15, .165);
  cue('clasp', .12, .17);
}

function swing(heavy = false) {
  const id = heavy ? next('swipe') : next('air', 2);
  if (!cue(id, heavy ? .37 : .27)) play(heavy ? 'swing' : 'cut', heavy ? .39 : .29);
}

// Natural contact follows the arc, without altering hit time or durability.
// A group of enemies can land several strikes in the same animation frame.
let hurtAt = -Infinity, hitAt = -Infinity;
function hit(critical = false, weight = 12, surface) {
  const now = performance.now();
  if (now - hitAt < 75) return;
  hitAt = now;
  const heavy = weight >= 14;
  swing(heavy);
  const time = heavy ? .14 : .092;
  if (surface === 'slime') {
    play('splash', .23, 1.14, .22, time);
    cue(next('rug'), .23, time);
  } else if (surface === 'wolf' || surface === 'wolfrider') {
    cue(next('strike'), .15, time, .91, 'effects', .115);
    play('thud', .19, 1, .17, time);
    cue(next('strap', 2), .12, time + .03);
  } else if (surface === 'dummy') cue(next('wood'), .28, time);
  else if (!cue(next('strike'), critical ? .38 : .26, time)) play('thick', .26, 1, .25, time);
  if (critical || surface === 'shielder' || surface === 'irondummy') cue(next('steel', 2), critical ? .2 : .14, time + .01);
  if (heavy) play('thud', .1, 1, .13, time + .006);
}
function hurt() {
  const now = performance.now();
  if (now - hurtAt < 160) return;
  hurtAt = now;
  play('thud', .18, 1, .19);
  cue('clasp', .17, .027);
}
function cutRope() {
  swing(false);
  play('crack', .27, 1, .21, .061);
  cue(next('wood'), .14, .117);
}
function mine(node = 'surface') {
  const cave = node !== 'surface';
  if (!cue(next('pick'), .37)) {
    play('thick', .32); play('crack', .25, 1, .35, .145); return;
  }
  cue(next('chisel'), .29, .01);
  cue(next('stone'), .24, .089);
  if (cave) cue(next('chisel'), .099, .158);
  if (node === 'right') {
    cue('seam', .33, .151);
    cue(next('stone'), .27, .37);
    play('thud', .18, 1, .31, .492);
  }
}
let pickedAt = -Infinity;
function pickup(gear) {
  const now = performance.now();
  if (now - pickedAt < 260) return;
  pickedAt = now;
  if (gear) cue('clasp', .16, .08);
  else play('change', .12, 1, .23, .08);
}
export const actionAudio = { step, pickup, wagon, draw, sheathe, swing, hit, hurt, cutRope, mine };
