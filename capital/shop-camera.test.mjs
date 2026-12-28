import { test } from 'vitest';
import assert from 'node:assert/strict';
import { ROOM } from './pixel/shop-scene.js';
import { shopView, shopCamera } from './pixel/shop-camera.js';

test('the counter, doormat and anvil share a stationary portrait crop', () => {
  for (const [vw,vh] of [[260,523],[320,508],[269,560]]) {
    const start = shopCamera(236,462,vw,vh);
    for (const [x,y] of [[184,462],[205,350],[256,446],[292,424],[212,486],[220,506]]) {
      assert.deepEqual(shopCamera(x,y,vw,vh),start);
    }
  }
});

test('the camera follows one axis at a time and returning along the same path never overshoots', () => {
  const crop = x => shopCamera(x,462,260,523);
  const across = Array.from({length:449}, (_,x) => crop(x));
  assert.equal(across[0].x,0);
  assert.equal(across.at(-1).x,ROOM.width-260);
  for (let x=448;x>0;x--) {
    assert.deepEqual(crop(x),across[x]);
    assert.equal(across[x].y,across[0].y);
    assert.ok([0,1].includes(across[x].x-across[x-1].x));
  }
});

test('headroom, rotation and oversized viewports cannot reveal the outside of the painting', () => {
  for (const [width,height,scale] of [[780,1568,3],[640,1016,2],[824,1710,3],[1688,660,4],[460,600,1],[375,754,2],[934,1198,2]]) {
    const {k,vw,vh}=shopView({width,height},scale);
    assert.ok(vw*k>=width-0.001 && vh*k>=height-0.001);
    for (const [x,y] of [[12,374],[228,238],[212,486],[446,540],[300,552]]) {
      const p=shopCamera(x,y,vw,vh);
      assert.ok(p.x>=0 && p.y>=0 && p.x+vw<=ROOM.width && p.y+vh<=ROOM.height);
      assert.ok(p.x<=x && x<=p.x+vw && p.y<=y && y<=p.y+vh);
    }
  }
});
