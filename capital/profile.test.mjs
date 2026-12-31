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
      for (const mood of ['calm','talk','oh','joy']) {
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
