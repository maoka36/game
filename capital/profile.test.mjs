import assert from 'node:assert/strict';
import {test, vi} from 'vitest';
import {createFigures} from './a09/kit/figure.js';
import meta from './pixel/art/people.json';
import smith from './a09/cast/smith/art.json';
import finn from './a09/cast/finn/art.json';
import old from './faces/art/faces.json';

// Only record the contour pass, in frame coordinates. Both the original
// whole-face sheet and the layered atlas must move with the head on each step.
function canvas() {
  const pixels = new Map();
  const g = {
    drawImage() {},
    clearRect(x,y) { pixels.delete(x+','+y); },
    fillRect(x,y,w,h) {
      for (let i=0;i<w;i++) for (let j=0;j<h;j++) pixels.set([x+i,y+j].join(','),this.fillStyle);
    },
  };
  return {pixels,getContext:()=>g};
}
for (const [key,view,top,edge,lip] of [
  ['ryan_side',smith.views.ryan_side,32,[18,19,19,20,20],22],
  ['ella_side',smith.views.ella_side,34,[16,17,18,18,19],20],
  ['finn_side',finn.views.finn_side,29,[12,13,14,14,15],17],
  ['lea_side',old.lea_side,32,[18,19,19,20,20],22],
]) test(key+' keeps the mouth inside the jaw in every step',()=>{
  vi.stubGlobal('document',{createElement:canvas});
  try {
    const rig=createFigures({meta,sheets:()=>null,packs:{smith:{json:smith},finn:{json:finn}},old:{json:old}});
    assert.equal(Object.keys(view.at).length,13);
    for (const [name,[dx,dy]] of Object.entries(view.at)) {
      for (const mood of ['calm','talk','open','oh','joy']) {
        const {pixels}=rig.cell(name,mood==='talk'?{mouth:mood}:mood).c;
        const at=(x,y)=>pixels.get([x+dx,y+dy].join(','));
        edge.forEach((x,i)=>{
          assert.equal(at(x,top+i),'#251621',name+' '+mood);
          assert.equal(at(x-1,top+i),undefined);
        });
        assert.equal(at(lip,top+2),mood==='calm'?'#945247':mood==='talk'?'#ee8874':'#722e2a');
        assert.ok(lip>edge[2]+1);
      }
    }
  } finally { vi.unstubAllGlobals(); }
});

test('Bran keeps his beard, Nora closes her lips on side steps and runs, forward poses stay intact', async()=>{
  const {default:bran}=await import('./a09/cast/bran/art.json');
  const {default:cast}=await import('./next-blade/art/cast.json');
  vi.stubGlobal('document',{createElement:canvas});
  try {
    const rig=createFigures({meta:{...meta,...cast},sheets:()=>null,packs:{bran:{json:bran}}});
    for(const [frame,[dx,dy]] of Object.entries(bran.views.bran_side.at)){
      const grin=rig.cell(frame,'grin').c.pixels;
      assert.equal(grin.get([20+dx,31+dy].join(',')),'#351e1c');
      assert.equal(grin.get([21+dx,31+dy].join(',')),'#fff3d7');
      assert.notDeepEqual(grin,rig.cell(frame,'grit').c.pixels);
      assert.notDeepEqual(rig.cell(frame,'talk').c.pixels,rig.cell(frame).c.pixels);
    }
    for(const [key,f] of Object.entries(cast)){
      if(!key.startsWith('nora'))continue;
      const closed=rig.cell(key).c.pixels;
      if(!/^nora_(side|run)/.test(key)){assert.equal(closed.size,0);continue;}
      const x=key.startsWith('nora_run')?f.ax-14:18;
      assert.equal(closed.get(x+',25'),'#a85f55');
      assert.equal(rig.cell(key,{mouth:'talk'}).c.pixels.get(x+',25'),'#ee8874');
    }
  } finally { vi.unstubAllGlobals(); }
});

test('Eileen’s side smile stays clear of the contour through her twelve shield strides', async()=>{
  const {default:data}=await import('./a09/cast/eileen/art.json');
  const {createEileen}=await import('./a09/kit/eileen.js');
  vi.stubGlobal('document',{createElement:canvas});
  try {
    const guard=createEileen({},data);
    let pixels;
    const g={save(){},translate(){},restore(){},scale(){},drawImage(c){if(c.pixels)pixels=c.pixels;}};
    for (let i=0;i<data.steps;i++){
      const f=data.frames['side'+i], y=f.ay+data.walk.side[i].bob-89;
      const gait={view:'side',phase:i/data.steps,flip:i%2===0};
      guard.draw(g,0,0,{gait,pose:{face:{mouth:'smile'}}});
      const color=x=>pixels.get([f.ax+x,y].join(','));
      assert.equal(color(-13),'#261622');
      assert.equal(color(-12),'#fcd0bc');
      assert.equal(color(-11),'#722e2a');
      guard.draw(g,0,0,{gait,pose:{face:{mouth:'talk'}}});
      assert.equal(color(-11),'#ee8874');
    }
  } finally { vi.unstubAllGlobals(); }
});

test('both smiths turn without flashing a grin, and can speak at a three-quarter angle',()=>{
  vi.stubGlobal('document',{createElement:canvas});
  try {
    const rig=createFigures({meta,sheets:()=>null,packs:{smith:{json:smith}}});
    for(const key of ['ella_down','ryan_down','ella','ryan']){
      const front=key.endsWith('_down'), view=smith.views[key];
      const anchor=front?view.mouth.press:view.mouth.calm;
      for(const [frame,[dx,dy]] of Object.entries(view.at)){
        const x=dx+anchor.dx+(key==='ryan'?1:0), y=dy+anchor.dy;
        const neutral=rig.cell(frame,{}).c.pixels;
        assert.equal(neutral.get([x+1,y+1].join(',')),'#945247',frame);
        assert.equal(neutral.get([x,y].join(',')),neutral.get([x+1,y].join(',')),frame);
        const speaking=['press','breath','part','talk','oh','open'].map(mood=>rig.cell(frame,{mouth:mood}).c.pixels);
        assert.equal(new Set([neutral,...speaking].map(p=>JSON.stringify([...p]))).size,7,frame);
        // Explicit expressions continue to use the unchanged atlas cells.
        assert.equal(rig.cell(frame,'joy').c.pixels.size,0);
      }
    }
  } finally { vi.unstubAllGlobals(); }
});
