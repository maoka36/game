import { GY, plainLook, SH, SW, swordCells } from '../../forge/sword.js';
import { formOf } from '../../../docs/collab/gemini/world/src/craft-rules.js';

// Keep the blade's real contour, defects and maker's mark. The guard is
// repoussé metal, so it gets its own silhouette on the discovered pattern.
export function displayBlade(canvas, sword) {
  const g = canvas.getContext('2d');
  const look = sword.look || plainLook(formOf(sword.profileId));
  const pixels = swordCells(look, sword.handle, { mark:!!sword.look });
  const m = sword.materialCounts || {};
  const hidden = sword.patternId === 'swallow_return';
  const warm = m.goldGleamSteel || m.gold === 10;
  const copper = m.redCopperSteel || m.copper;
  const cold = m.featherSteel || m.mithril;
  const light = warm ? '#fff09c' : copper ? '#ffd499' : '#ceffff';
  const dark = warm ? '#b87229' : copper ? '#bb5a35' : '#447f95';
  const ink = '#211320';
  const pixel = (x, y, color) => {
    g.fillStyle = color;
    g.fillRect(SH - 1 - y, x + 4, 1, 1);
  };
  // 284 × 88, drawn at integer positions with smoothing off.
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, SH, SW + 8);
  for (let i = 0; i < pixels.length; i++) {
    const c = pixels[i];
    if (!c) continue;
    const x = i % SW, y = Math.floor(i / SW);
    const blade = y < GY - 20 && c !== '#1c0e14';
    const stripe = (x === 40 || x === 41) && (cold || warm || copper || hidden || sword.technique?.keepRidge);
    pixel(x, y, blade && stripe ? (x === 40 ? light : dark) : c);
    if (blade && m.gold === 10 && x !== 40) pixel(x, y, x < 40 ? '#ffe58a' : '#cb8937');
  }
  if (hidden || sword.technique?.guardFold === 'inward') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < (hidden ? 3 : 1); i++) {
        const length = (hidden ? 35 : 27) - i * 6;
        for (let j = 2; j <= length; j++) {
          const y = GY + 1 + Math.round((j / length) ** 2 * (hidden ? 17 : 8)) - i * 6;
          const w = Math.round((1 - j / length) * 3);
          for (let t = -w-1; t <= w+1; t++) {
            pixel(40 + side * j, y + t, Math.abs(t) > w ? ink : t <= 0 ? light : dark);
          }
        }
      }
    }
    for (let j = -6; j <= 6; j++) {
      for (let i = -6; i <= 6; i++) {
        const d = Math.abs(i) + Math.abs(j);
        if (d <= 6) pixel(40+i, GY+2+j, d > 5 ? ink : d > 3 ? '#ebae52' : i+j <= -1 ? '#d0fffc' : '#2b928a');
      }
    }
  }
}

// Little 28×22 scrap tiles. Metal catches the light, wood shows its grain.
export function displayScrap(canvas) {
  const id = canvas.dataset.scrap, g = canvas.getContext('2d');
  const out='#211220', grey='#9297ad', glint='#f8ffff', shade='#535774';
  const rect = (x,y,w,h,c) => {g.fillStyle=c;g.fillRect(x,y,w,h);};
  const bar = (x,y,w,h) => {
    rect(x-1,y-1,w+2,h+2,out);
    rect(x,y,w,h,shade);
    rect(x,y,w-1,h-1,grey);
    rect(x,y,Math.max(1,w-1),1,glint);
  };
  const ring = (x,y,w,h) => {
    bar(x+2,y,w-4,h);
    bar(x,y+2,w,h-4);
    rect(x+3,y+3,w-6,h-6,out);
    rect(x+4,y+4,w-8,h-8,'#3c2733');
  };
  switch (id) {
    case 'shoe':
      bar(6,5,5,11); bar(17,5,5,11); bar(8,13,12,5);
      bar(5,4,7,3); bar(16,4,7,3);
      for(const x of [8,19]) for(const y of [9,12]) rect(x,y,1,2,out);
      rect(12,15,4,1,shade);
      break;
    case 'link':
      ring(3,4,12,11); ring(12,8,12,11); bar(10,9,7,4); break;
    case 'gear':
      bar(11,2,6,18); bar(5,8,18,6);
      for(const x of [6,17])for(const y of [4,13])bar(x,y,5,5);
      ring(7,5,14,12); break;
    case 'bolts':
      for(const [x,y] of [[6,4],[13,7],[20,3]]) {
        bar(x-1,y+2,3,10); bar(x-3,y,7,4); rect(x-2,y+2,4,1,shade);
      }
      break;
    case 'oak': case 'plank': {
      const blocks=id==='oak'? [[5,4,14,6],[9,12,14,6]] : [[3,6,21,10]];
      for(const [x,y,w,h] of blocks) {
        rect(x-1,y-1,w+2,h+2,out); rect(x,y,w,h,'#b66738'); rect(x,y,w,2,'#ffbd62');
        rect(x,y+3,w-6,1,'#762c22'); rect(x+w-4,y,4,h,'#e79042'); rect(x+w-2,y+1,1,h-2,'#994027');
      }
      break;
    }
    case 'brick':
      rect(3,5,22,13,out); rect(4,6,20,11,'#aa4937'); rect(4,6,20,4,'#f29351');
      for(const x of [6,12,18])rect(x,7,4,2,'#7d3529');
      rect(19,10,5,7,'#823538'); rect(12,11,2,4,'#d35a30'); break;
    case 'rope':
      for(let i=0;i<4;i++){
        const x=5+i*4;
        rect(x,3,6,15,out); rect(x+1,4,4,13,'#bf6932'); rect(x+2,5,2,10,'#ffcb67');
      }
      rect(3,8,22,5,out);rect(4,9,20,3,'#e79042');rect(4,9,20,1,'#ffdf8d');
      break;
  }
}
