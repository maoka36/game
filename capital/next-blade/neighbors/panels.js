// These are close-ups inside the existing stage. No second map, hero or inventory.
import { castFigure, close, ease, img } from '../show.js';
import { figure as smithFigure } from '../../forge/people.js';
import { shopBird } from './swallow.js';
import { snd } from '../../forge/sound.js';
import { displayBlade } from '../workshop/art.js';
import town from '../../market/play/art/town.json';
import { plain } from '../second-scenes/ticket.js';

function box(g, color, x, y, w, h) {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}
function lantern(g, x, y, glow, green) {
  g.save(); g.translate(x,y);
  if (glow > 0) {
    for (const r of [45, 32, 23]) {
      g.globalAlpha = 0.1 * glow;
      for (let j = -r; j <= r; j += 2) {
        const w = Math.floor(Math.sqrt(r * r - j * j));
        box(g,'#ffdd77',-w,j,w*2,2);
      }
    }
  }
  g.globalAlpha = 1;
  const ink = '#211a32';
  box(g,ink,-1,-18,2,19); box(g,ink,-11,0,22,26);
  box(g,'#33695a',-9,2,18,22);
  box(g,glow ? green ? '#a4f295' : '#ffce67' : '#927254',-6,4,12,15);
  box(g,'#af9458',-10,19,2,4); box(g,'#625052',8,14,1,9);
  if (glow) box(g,'#fff6b8',-3,7,6,9);
  box(g,ink,-14,-1,28,4); box(g,'#6e9b6b',-12,-1,22,2);
  box(g,ink,-8,26,16,3); box(g,ink,-2,29,4,3); g.restore();
}

export async function plaque(s, kind) {
  const lion = kind === 'lion', green = kind === 'lamp';
  const sheet = document.createElement('canvas');
  sheet.width = 148; sheet.height = 92;
  const g = sheet.getContext('2d');
  const color = lion ? '#3f5087' : green ? '#28705c' : '#834631';
  box(g,'#311a23',0,0,148,92); box(g,'#af6e45',2,2,144,88);
  box(g,'#f8d799',4,4,140,84); box(g,color,7,7,134,78);
  plain(g, lion ? '金狮 · 合作簿' : green ? '街灯 · 会牌' : '街灯 · 外援簿',19,31,'#ffe5a4',16);
  box(g,'#cd9f56',17,40,112,1);
  plain(g,'铁匠街　七号铺',19,64,'#fff4d7',14);
  await s.insert((ctx, p) => {
    const y = 63 + Math.round(150 * (1-p.drop));
    close(ctx,lion ? 'bg_desk' : 'bg_table',0,0);
    box(ctx,'rgba(26,11,17,.4)',100,y+6,148,92);
    ctx.drawImage(sheet,96,y);
    if (p.stamp) close(ctx,'seal',225,y+70);
  }, async p => {
    p.drop = 0;
    await s.run(s.st.calm ? .05 : .36,k => { p.drop = ease(k); });
    snd.stamp(); p.stamp = true; await s.wait(1.1);
  });
}

export async function cutting(s, item, result) {
  const canvas = document.createElement('canvas');
  canvas.width = 284; canvas.height = 88;
  displayBlade(canvas,item);
  await s.insert((g, p) => {
    close(g,'bg_hooks',0,0);
    for (let i=0;i<3;i++) {
      const x = 78 + 92*i, y = 108, cut = p.cut > i;
      for (const [offset, col, width] of [[-6,'#392127',13],[-4,'#d59851',9],[-2,'#f0c988',3]]) {
        box(g,col,x+offset,0,width,y);
        box(g,col,x+offset,y+(cut ? p.fall[i] : 0),width,140);
      }
      for (let t=3;t<230;t+=9) {
        if (cut && t>=y && t<y+p.fall[i]) continue;
        box(g,'#8c5132',x-4,t,5,3); box(g,'#96572f',x,t-2,5,3);
      }
      if (cut) {
        for (let j=-4;j<6;j+=3) {
          box(g,'#c78c4f',x+j,y,2,4+(j*j)%6);
          box(g,'#efb662',x+j,y+p.fall[i]-3,2,4);
        }
      }
    }
    g.save();
    // Pivot at the guard. The edge crosses the selected rope at zero angle.
    g.translate(Math.round(78+p.i*92)-146,108); g.rotate(p.angle);
    g.drawImage(canvas,-72,-44); g.restore();
  }, async p => {
    Object.assign(p,{ i:0, cut:0, angle:-.76, fall:[0,0,0] });
    if(s.st.calm) {
      p.cut=result.count;
      p.i=Math.min(2,p.cut);
      p.fall.fill(126);
      snd.swing(false);
      await s.wait(1.5);
      return;
    }
    for (let i=0;i<Math.min(3,result.count+1);i++) {
      if (i) {
        await s.run(.24,k => {
          p.i = i-1+ease(k);
          p.angle=.5-1.26*ease(k);
        });
      }
      await s.run(.22,k => { p.angle = -.76 * (1-k*k); });
      if (i === result.count) { snd.miss(); await s.wait(.4); break; }
      p.cut++; snd.swing(false);
      await s.run(.4,k => { p.angle=.5*ease(k); p.fall[i]=Math.round(126*k*k); });
      await s.wait(.12);
    }
    await s.wait(.24);
  });
}

function figure(g, image, f, x, flip = false) {
  g.save(); g.translate(x,208); if (flip) g.scale(-1,1);
  g.drawImage(image,f.x,f.y,f.w,f.h,-f.ax,-f.ay,f.w,f.h); g.restore();
}
function sky(g) {
  const colors = ['#211a3f','#39214c','#513063','#6b4065','#94516c','#b96b73','#dc8575','#fda676','#ffcd8a'];
  for (let j=0;j<colors.length;j++) {
    box(g,colors[j],0,j*13,340,13);
    if (j>0) for (let x=j%2;x<340;x+=2) box(g,colors[j-1],x,j*13,1,1);
  }
  for (let i=0;i<43;i++) box(g,i%3?'#ac989e':'#f6ddbf',7+(i*193+i*i*31)%330,3+(i*19+i*i*3)%43,1,1);
  for (let i=0;i<18;i++) {
    const x=4+i*113%306,y=39+i*23%41;
    box(g,'#ce7d7b',x,y,12+i%10,1);box(g,'#e19476',x+5,y+1,18+i%8,1);
  }
  for (let i=-13;i<=13;i++) {
    const w=Math.floor(Math.sqrt(169-i*i));
    box(g,i<5?'#ffebac':'#ffcf93',264-w,78+i,w*2,1);
  }
  for(let x=0;x<340;x+=15) box(g,'#a25a6d',x,88-5*Math.cos(x*.23),16,31);
  for(let i=0;i<16;i++) {
    const x=i*22, h=92+Math.round(13*Math.sin(i*4));
    const c=i%3?'#36273e':'#4a3046';
    box(g,c,x,h,22,55); box(g,c,x+14,h-14,3,11);
    for(let j=0;j<13;j++) box(g,'#261d35',x-2+j,h-j,26-2*j,1);
    for(let j=0;j<3;j++) box(g,(j+i)%3?'#ea9862':'#705158',x+3+j*6,h+4,3,6);
    box(g,'#50304b',x+2,h,16,1);
  }
}
function dusk(g,p) {
  g.drawImage(p.city,0,0);
  box(g,'#695071',0,125,340,64);
  for(let j=0;j<34;j++) box(g,j%3===0 ? '#cd8590' : '#eab68c',Math.floor(18*Math.sin(j*2+p.t))+j*19%340,130+j*11%38,4+j%9,2);
  for (let j=0;j<12;j++) {
    const w=13-j;
    box(g,j%2?'#cf8974':'#ecaf86',265-w+Math.sin(j*1.4+p.t*4)*4,127+j*3,w*2,1);
  }
  box(g,'#35243a',0,171,340,60);
  for (let j=0;j<5;j++) {
    box(g,'#221a2c',0,181+j*11,340,1);
    box(g,'#543143',0,182+j*11,340,1);
    for(let x=0;x<350;x+=38) box(g,'#22192a',x+j%2*19,182+j*11,1,10);
  }
  box(g,'#23172b',0,145,340,6);box(g,'#a56259',0,145,340,2);
  for (let x=7;x<340;x+=11) box(g,'#241a31',x,150,3,21);
  box(g,'#231629',0,169,340,7); box(g,'#835254',0,169,340,2);
  for (const x of [135,205]) for(let i=-5;i<=5;i++) {
    const w=21-Math.floor(i*i*.57);
    box(g,'#20162b',x-w,206+i,w*2,1);
  }
  for(let k=36;k<340;k+=66) {
    box(g,'#23172d',k-2,62,4,113); box(g,'#55333f',k-1,63,1,90);
    lantern(g,k,80,p.glow,k===168);
  }
}
export async function sunset(s, hero, guest) {
  await s.insert((g,p) => {
    dusk(g,p);
    smithFigure.draw(g,hero+'_side',135,208,{flip:true,face:'calm',calm:true});
    if (guest==='nora') castFigure.draw(g,'nora_side',205,208,{face:'corner',calm:true});
    else figure(g,img.town,town.potter,205,true);
  },async p => {
    p.city=document.createElement('canvas');
    p.city.width=340; p.city.height=132;
    sky(p.city.getContext('2d'));
    p.t=0; p.glow=0;
    snd.latch();
    await s.run(1.7,(k,t) => { p.glow=Math.min(1,k*4); p.t=s.st.calm ? 0 : t; });
  });
}

// The same street and shop stay on screen. These details are painted on the
// background pass, so the smith can stand in front of them like any other prop.
const emblem = [
  '...#####...',
  '..#yy+yy#..',
  '.#y.....y#.',
  '#+++++++++#',
  '.#y.....y#.',
  '.#y..+..y#.',
  '.#y.+w+.y#.',
  '.#y.ww+.y#.',
  '.#y..+..y#.',
  '.#y.....y#.',
  '.#+++++++#.',
  '..#######..',
];
function badge(g,member,royal) {
  g.save();
  g.translate(338,330);
  const dark = '#331926', trim = member ? '#dfb863' : '#c2814e';
  const fill = member ? '#1d6051' : '#7f4638';
  for (let x=-13;x<=13;x++) {
    const y=Math.round(x*.4);
    box(g,dark,x,y,1,25);
    if (Math.abs(x)<13) box(g,trim,x,y+1,1,22);
    if (Math.abs(x)<11) box(g,fill,x,y+3,1,19);
  }
  for (const x of [-9,9]) {
    box(g,dark,x-1,Math.round(x*.4)+4,3,3);
    box(g,'#f9d080',x,Math.round(x*.4)+4,2,2);
  }
  const colors={'#':dark,'y':trim,'+':'#ffdf86','w':'#fff9d2'};
  emblem.forEach((row,y)=>{
    for (let i=0;i<row.length;i++) {
      const x=i-5;
      if(row[i]!=='.') box(g,colors[row[i]],x,y+6+Math.round(x*.4),1,1);
    }
  });
  if(royal)for(const x of [-8,0,8]){
    const y=23+Math.round(x*.4);
    box(g,dark,x-3,y,7,9);box(g,'#ab3a32',x-2,y+1,5,7);
    box(g,'#fbbc61',x-2,y+2,5,4);box(g,'#ffefac',x-1,y+2,2,2);
  }
  g.restore();
}
function wellLight(g, t, lit) {
  g.save();
  // Shared origin with market.json's well. A cord starts behind its old cap.
  g.translate(2682,46);
  box(g,'#342339',9,23,17,3); box(g,'#d09860',10,23,15,1);
  box(g,'#2a1831',22,26,4,57); box(g,lit?'#ffdd86':'#846454',23,26,2,57);
  for (let i=26;i<80;i+=4) box(g,lit?'#b17441':'#5b4142',23,i,2,1);
  for (const y of [54,64]) {
    box(g,'#391c27',20,y,8,5); box(g,lit?'#f7c568':'#865c45',21,y,6,3);
    box(g,lit?'#fff8ad':'#af7a4b',21,y+1,4,1);
  }
  if (lit) {
    for (let y=0;y<12;y++) {
      const w=14-Math.floor(y/3);
      box(g,'#17162a',-w,y+14,w*2-3,1);
      box(g,y<4?'#78d6a6':'#278177',-w+1,y+14,w*2-5,1);
      box(g,'#174f56',-3,y+14,w-1,1);
      box(g,'#9ceed1',-w+3,y+14,2,1);
    }
    box(g,'#204f55',-11,26,18,2);
    box(g,'#e9ffe8',-10,16,6,1); box(g,'#fff4bb',10,21,6,4);
    g.globalAlpha=.27+.04*Math.sin(t*3);
    for (let i=0;i<64;i++) {
      const x=10+i*.16;
      box(g, '#ffe47e', x,25+i,6+Math.floor(i*.14),1);
    }
    g.globalAlpha=.6;
    box(g,'#fff4bd',13+Math.sin(t),88,12,1); box(g,'#efc95a',19-Math.sin(t),91,8,1);
  }
  g.restore();
}
export function paintStreet(where,g,t,n) {
  if (where==='shop' && n.keepsake)shopBird(g,n.keepsake.kind);
  if (where==='shop' && n.guild) badge(g,n.guild==='lamp',n.court?.paid);
  if (where==='capital' && n.potter) {
    const {e,f} = g.getTransform();
    if (2682+e>-54 && 2682+e<g.canvas.width+54 && 46+f<g.canvas.height) wellLight(g,t,n.lit);
  }
}
