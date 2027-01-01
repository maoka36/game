import { describe, expect, it } from 'vitest';
import { RIG, armOf } from '../a09/kit/arm.js';
import { fieldMotion, samplePose, turnGuard, sheathPose, sheathLength, guardOffset } from './field-motion.js';
import { gripElbow, gripPose } from './field-grip.js';

const sword={two:true,main:{x:32},off:{x:16}};
const pick={two:true,main:{x:26},off:{x:10}};
const short={two:false,main:{x:24}};
function actor(two=true) {
  const motion=fieldMotion();
  const engine={area:'overworld',sim:{leader:{hp:50,interval:.84}},smithDrawn:true};
  const gait={dir:'side',face:1,walking:false,phase:0};
  const settings={};
  const weapon=two?{grip:'two',weight:16}:{grip:'one',weight:11};
  const at=t=>motion.read(engine,{settings},{x:0,y:0,t,facing:gait.face,weapon},gait);
  at(0);
  return {at,engine,gait,settings};
}

describe('field · hands follow one hilt',()=>{
  it.each(['ryan','ella'])('%s keeps both projected bones within reach without snapping across the shoulder',who=>{
    let stretch=0,jump=0,slip=0;
    const [upper,lower]=RIG[who].len;
    for(const dir of ['side','up','down'])for(const mode of [null,'cleave','rise','thrust','pick'])
      for(const rig of mode==='pick'?[pick]:[sword,short]){
        const prev={};
        for(let i=0;i<=60;i++){
          const m={dir,side:1,progress:i/60,phase:.5,t:2,walking:true,heavy:rig.two,draw:mode?1:i/60,
            action:mode&&{mode,pick:mode==='pick',dx:dir==='side'?60:0,dy:dir==='up'?-60:dir==='down'?60:0}};
          const p=samplePose(m,rig);
          const {x,y,off,joined,lead}=gripPose(who,m,rig,p);
          if(joined) {
            const gap=16*p.length;
            const actual=Math.hypot(x-off[0]-gap*Math.cos(p.angle),y-off[1]-gap*Math.sin(p.angle));
            slip=Math.max(slip,actual);
            if(lead!==(rig===pick?0:8))throw Error('Wrong side of the collar');
          }
          for(const hand of ['L','R']) {
            const [tx,ty]=hand==='L'?off:[x,y];
            const hx=dir==='side'?-tx:tx;
            const [sx,sy]=armOf(who,dir,hand).at;
            const [ex,ey]=gripElbow(who,dir,hand,hx,ty);
            stretch=Math.max(stretch,Math.hypot(ex-sx,ey-sy)-upper,Math.hypot(hx-ex,ty-ey)-lower);
            if(i)jump=Math.max(jump,Math.hypot(ex-prev[hand][0],ey-prev[hand][1]));
            prev[hand]=[ex,ey];
          }
        }
      }
    expect(stretch).toBeLessThan(.001);
    expect(slip).toBeLessThan(.71);
    expect(jump).toBeLessThan(6);
  });
  it('brings the blade low on reversal and ignores joystick jitter during vertical travel',()=>{
    const {gait,at}=actor();
    Object.assign(gait,{face:-1,via:'down',walking:true});
    const mid=at(.07),p=samplePose(mid,sword);
    expect(turnGuard(mid,p).dir).toBe('down');
    expect(Math.cos(p.angle)).toBeCloseTo(0,2);
    expect(p.length).toBeLessThan(.6);
    gait.via=null;
    expect(at(.18)).toMatchObject({side:-1,dir:'side'});
    Object.assign(gait,{face:1,dir:'up'});
    const up=at(.2);
    expect(up.side).toBe(-1);
    expect(up.turn).toBeUndefined();
  });
  it('unwinds an interrupted turn from the displayed wrist, even on a slow frame',()=>{
    const {gait,at}=actor();
    const view=t=>{
      const m=at(t),p=samplePose(m,sword);
      return {...turnGuard(m,p),...p};
    };
    gait.face=-1;
    const partial=view(.04);
    gait.face=1;
    const returning=view(.05);
    expect(returning.side).toBe(partial.side);
    expect(Math.abs(returning.angle-partial.angle)).toBeLessThan(.12);
    expect(view(.25).turn).toBeUndefined();
    gait.face=-1;
    expect(view(.45)).toMatchObject({dir:'side',side:-1});
  });
  it.each([sword,short])('leaves the actual strike, cooldown and target untouched',rig=>{
    const {engine,at}=actor(rig.two);
    Object.assign(engine.sim.leader,{swingT:.24,strikePoint:{x:-62,y:0}});
    const before=structuredClone(engine),m=at(.01);
    expect(m.turn).toBeDefined();
    const impact=rig.two ? .32 : .26;
    expect(m.action.duration).toBe(rig.two ? .47 : .38);
    const hit=at(.01+impact*m.action.duration+.00001),p=samplePose(hit,rig);
    const original={...p};
    expect(turnGuard(hit,p).side).toBe(-1);
    expect(p).toEqual(original);
    expect(p.impact).toBe(impact);
    expect(p.contact).toBeGreaterThan(.99);
    expect(engine).toEqual(before);
  });
  it('keeps the tip over the target for a frontal strike and skips the pivot under reduced effects',()=>{
    const {engine,at,settings}=actor();
    settings.reduceFlash=true;
    Object.assign(engine.sim.leader,{swingT:.24,strikePoint:{x:-4,y:62}});
    const m=at(.02),p=samplePose(m,sword);
    expect(m.turn).toBeUndefined();
    expect(Math.cos(p.angle)).toBeLessThan(.1);
    expect(p.contact).toBe(0);
  });
});

describe('field · draw and sheathe',()=>{
  it.each(['ryan','ella'])('%s keeps the edge at the mouth until clear and above ground during release',who=>{
    let error=0,ground=-Infinity,jump=0;
    for(const dir of ['side','up','down'])for(const base of [sword,short])
      for(const span of [84,98,106])for(const recoil of [0,.3,1])for(const phase of [0,.5]){
        const [sx,sy,axis]=sheathPose(dir);
        const rig={...base,tip:{x:base.main.x+span}};
        let previous;
        for(let i=0;i<=100;i++){
          const m={dir,side:1,phase,t:2,walking:true,draw:i/100,heavy:rig.two,recoil};
          const p=samplePose(m,rig),hand=gripPose(who,m,rig,p);
          const d=(p.collar-hand.lead+((p.stopAt??span)-p.collar)*p.bladeScale)*p.length;
          const x=hand.x+d*Math.cos(p.angle),y=hand.y+d*Math.sin(p.angle);
          if(p.stopAt!==null){
            if(p.angle!==axis)throw Error('Turned before the point was free');
            error=Math.max(error,Math.hypot(x-sx-Math.cos(axis)*p.collar*.62,y-sy-Math.sin(axis)*p.collar*.62));
          }else ground=Math.max(ground,y+p.bend);
          if(previous)jump=Math.max(jump,Math.hypot(hand.x-previous.x,hand.y-previous.y));
          previous=hand;
        }
      }
    expect(error).toBeLessThan(1);
    expect(ground).toBeLessThan(0);
    expect(jump).toBeLessThan(3);
  });
  it('keeps the same hip when the player changes direction and reverses a pull',()=>{
    const {engine,gait,at}=actor(false);
    engine.smithDrawn=false;
    at(.1);
    Object.assign(gait,{face:-1,dir:'up',walking:true});
    expect(at(.2)).toMatchObject({dir:'side',side:1});
    at(.3);
    engine.smithDrawn=true;
    expect(at(.36)).toMatchObject({dir:'side',side:1});
    Object.assign(gait,{dir:'side'});
    expect(at(.46)).toMatchObject({dir:'side',side:1});
    at(.56);
    expect(at(.76)).toMatchObject({dir:'side',side:-1,draw:1});
  });
  it('allows a long curved point to clear the ground throughout a walking pivot',()=>{
    const rig={...short,tip:{x:130,y:-4}};
    const start={dir:'side',side:1,draw:1,t:2,walking:true,phase:0};
    const from={...samplePose(start,rig),dir:'side',side:1};
    let lowest=-Infinity;
    for(let i=0;i<=60;i++){
      const m={...start,side:-1,turn:{from,time:i/60}},p=samplePose(m,rig);
      const view=turnGuard(m,p),hand=gripPose('ella',view,rig,p);
      const reach=(p.collar+(106-p.collar)*p.bladeScale)*p.length;
      const dy=reach*Math.sin(p.angle)-4*Math.cos(p.angle)*Math.min(.95,p.length+.16);
      lowest=Math.max(lowest,hand.y+p.bend+dy);
    }
    expect(lowest).toBeLessThan(0);
  });
});

describe('field · rapid stance changes',()=>{
  it('keeps even the longest scabbard clear of the feet during a recoil',()=>{
    for(const dir of ['side','up','down'])for(const rig of [sword,short]){
      const [,sy,a]=sheathPose(dir),rim=Math.round(guardOffset(rig)*.62);
      const length=span=>sheathLength({...rig,tip:{x:rig.main.x+span}},dir);
      expect(length(108)).toBeGreaterThan(length(64));
      const tipY=sy+8+Math.sin(a)*(rim-5+length(108))+Math.abs(Math.cos(a))*5;
      expect(tipY).toBeLessThan(0);
    }
  });
  it.each([20,24,30,45,60,90,120])('does not flip a bare blade at %i fps',fps=>{
    for(const mode of ['drawing','lowering','mid-turn']){
      const motion=fieldMotion(),engine={area:'overworld',sim:{leader:{hp:50}}};
      const gait={dir:'side',face:1,walking:true,phase:0};
      let previous,changes=0;
      for(let i=0;i<fps*.7;i++){
        const t=i/fps;
        engine.smithDrawn=mode==='drawing'?i>0:i<=(mode==='mid-turn'?1:0);
        if(mode==='drawing'?t>.14:i===1)gait.face=-1;
        const m=motion.read(engine,{},{x:0,y:0,t,facing:gait.face,weapon:{grip:'two'}},gait);
        const p=samplePose(m,sword),view=turnGuard(m,p);
        if(previous && previous.side!==view.side){
          changes++;
          if(mode==='lowering')expect(m.draw).toBe(0);
          else expect(m.turn).toBeDefined();
        }
        previous=view;
      }
      expect(changes).toBe(1);
      expect(previous.draw).toBe(mode==='drawing'?1:0);
    }
  });
});
