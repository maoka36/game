import { describe, expect, it } from 'vitest';
import { bearing, fieldMotion, samplePose } from './field-motion.js';

function setup() {
  const leader={hp:40,swingT:0,hurtT:0,interval:.84};
  const engine={area:'overworld',sim:{leader,ents:[]}};
  const state={settings:{},westCart:{},mine:{nodesMined:[]}};
  const gait={dir:'down',face:1,walking:false,phase:0};
  const actor={x:0,y:0,facing:1,weapon:{grip:'one',weight:11}};
  const motion=fieldMotion();
  const at=t=>motion.read(engine,state,{...actor,t},gait);
  at(0);
  return {at,leader,engine,state,gait,actor,motion};
}

describe('field smith · visual state only',()=>{
  it('mirrors side poses and distinguishes the two depth directions',()=>{
    expect(bearing(-8,-5,1)).toEqual({dir:'side',side:-1});
    expect(bearing(8,5,-1)).toEqual({dir:'side',side:1});
    expect(bearing(1,-7,-1)).toEqual({dir:'up',side:-1});
    expect(bearing(-1,7,1)).toEqual({dir:'down',side:1});
  });
  it('draw and return share a path, respect pause, and lower the weapon near villagers',()=>{
    const {at,engine}=setup();
    engine.smithDrawn=true;
    expect(at(.08).draw).toBeCloseTo(.25);
    expect(at(.08).draw).toBeCloseTo(.25);
    at(.16);at(.24);
    expect(at(.34).draw).toBe(1);
    engine.nearby={id:'windmillMira'};
    const m=at(.42);
    expect(m.draw).toBeLessThan(1);
    expect(m.raised).toBe(false);
    expect(engine.smithDrawn).toBe(true);
    engine.nearby=null;
    engine.smithDrawn=false;
    at(.52);at(.62);at(.72);
    expect(at(.82).draw).toBe(0);
  });
  it('reads a hit once, remains aimed after recovery, and resets on movement',()=>{
    const {at,leader,engine,actor,gait}=setup();
    actor.facing=-1;
    engine.sim.ents=[{x:15,y:0,hurtT:.15},{x:-54,y:14,hurtT:.16,dead:true}];
    leader.swingT=.24;
    const before=structuredClone(engine);
    const m=at(.04);
    expect(m.action.mode).toBe('cleave');
    expect(m.side).toBe(-1);
    expect(at(.12).progress).toBeGreaterThan(0);
    expect(engine).toEqual(before);
    leader.swingT=0;
    expect(at(.5).action).toBeNull();
    expect(at(.55).side).toBe(-1);
    gait.walking=true;
    expect(at(.56).dir).toBe('down');
  });
  it('cycles through three motions only on actual strikes, resuming the opener after a gap',()=>{
    const {at,leader}=setup();
    for(const [i,t] of [0,.84,1.68,3.15].entries()){
      leader.swingT=.24;
      expect(at(t).action.mode).toBe(['cleave','rise','thrust','cleave'][i]);
      leader.swingT=0;
      expect(at(t+.55).action).toBeNull();
      expect(leader.interval).toBe(.84);
    }
  });
  it('shows a pick at ore and after closing the mine card; a revisit never replays it',()=>{
    const {at,leader,engine,state,motion,actor}=setup();
    engine.sim.ents=[{x:28,y:0,hurtT:.16,def:{rank:'ore'}}];
    leader.swingT=.24;
    expect(at(.2).action.mode).toBe('pick');
    engine.area='mine';motion.reset();
    at(1);actor.obscured=true;
    engine.nearby={x:0,y:11};
    state.mine.nodesMined.push('left');
    expect(at(1.1).action).toBeNull();
    actor.obscured=false;
    expect(at(4.3).action).toMatchObject({mode:'pick',dir:'up'});
    expect(at(5).action).toBeNull();
    motion.reset();
    expect(at(6).action).toBeNull();
  });
  it('aims at the bridge wolf and leaves the rope alone when a companion cuts it',()=>{
    const {at,leader,engine,state,motion}=setup();
    engine.cartEvent={active:true,wolves:[{x:4,y:-68}],smithAtkCd:.8};
    leader.swingT=.25;
    expect(at(.01).action.dir).toBe('up');
    leader.swingT=0;
    state.westCart={ropeCut:true,escortActual:'lea',cartX:35,cartY:44};
    expect(at(.65).action).toBeNull();
    state.westCart.ropeCut=false;
    at(.73);
    state.westCart.ropeCut=true;state.westCart.escortActual='smith';
    expect(at(.75).action).toMatchObject({mode:'cut',dx:11,dy:50});
    motion.reset();
    expect(at(1).action).toBeNull();
  });
  it('supports unarmed strikes, heavy and two-hand grips, damage and reduced effects',()=>{
    const {at,actor,leader,state}=setup();
    actor.weapon=null;
    leader.swingT=.24;
    const bare=at(.02);
    expect(bare.action.mode).toBe('punch');
    leader.hp-=4;leader.swingT=0;
    expect(at(.09).recoil).toBe(1);
    actor.weapon={grip:'one',weight:16};
    expect(at(.76).heavy).toBe(true);
    actor.weapon={grip:'two',weight:13};
    state.settings.reduceFlash=true;leader.swingT=.24;
    const heavy=at(.86);
    expect(heavy.heavy).toBe(true);
    expect(heavy.action.duration).toBeGreaterThan(bare.action.duration);
    const pose=samplePose(at(1.05),{two:true});
    expect(pose).toMatchObject({arc:0,contact:0,lean:0,bend:0});
  });
});

it('tracks the actual strike, including when a different enemy is struck nearer by an ally',()=>{
  const {at,leader,engine}=setup();
  engine.sim.ents=[{x:17,y:-2,hurtT:.1}];
  leader.swingT=.24;
  leader.strikePoint={x:1,y:64,ore:true};
  const m=at(.1);
  expect(m.action.mode).toBe('pick');
  expect(m.dir).toBe('down');
});
