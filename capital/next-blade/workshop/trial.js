import { peopleReady } from '../../forge/people.js';
import { snd } from '../../forge/sound.js';
import { swordRig } from '../../pixel/pixel-sword.js';
import { fieldMotion } from '../field-motion.js';
import { paintSmith } from '../field-motion-art.js';

// A practice post against the brick wall. Paint the unmoving floor only once.
function yard(g,post) {
  const block=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  block(0,0,284,184,'#281923');
  for(let y=0;y<126;y+=14) for(let x=y%28?-24:0;x<284;x+=48) {
    block(x,y,46,12,y%3?'#462934':'#402530');
    block(x,y,44,1,'#59333b');
  }
  for(const x of [10,252]){
    block(x,0,22,138,'#261320');
    block(x+2,0,16,136,'#693727');
    block(x+3,0,3,136,'#955133');
    for(const y of [18,117]){
      block(x-1,y,24,10,'#28202c');
      block(x,y+1,21,6,'#565264');
      block(x+3,y+2,3,2,'#efbe70');
    }
  }
  for(let y=138;y<184;y+=11){
    block(0,y,284,10,'#6f3928');block(0,y,284,1,'#9c5631');
    for(let x=y%3*34;x<284;x+=102)block(x,y,2,10,'#37212b');
  }
  for(const x of [95,post]){
    block(x-33,151,65,5,'#422329');block(x-23,149,48,8,'#382028');
  }
  block(post-18,146,36,9,'#261522');block(post-16,148,32,4,'#b76437');
  block(post-9,81,18,67,'#2b1920');block(post-7,83,14,64,'#84482b');
  block(post-7,84,4,63,'#cb7740');
  block(post-14,77,28,48,'#28161e');
  for(let y=79;y<124;y+=5){
    block(post-12,y,24,5,'#7d3728');block(post-12,y,19,4,'#c97b3d');block(post-10,y,7,3,'#ffd077');
  }
  for(const y of [84,114])block(post-13,y,26,5,'#8b3029');
}

// The field renderer reads only this local clock and target. Never call combat,
// touch inventory, charge durability or write a simulated battle into the save.
export const quietTrial = w => !!(w.settings?.skipAnim || w.settings?.reduceFlash || matchMedia('(prefers-reduced-motion: reduce)').matches);
export async function previewSwings(canvas,item,w,interval) {
  const calm = quietTrial(w);
  await peopleReady();
  if(!canvas.isConnected)return;
  const g=canvas.getContext('2d'), rig=swordRig(item), motion=fieldMotion();
  const post=95+Math.round((rig.tip.x-rig.main.x)*(rig.two ? .92 : .82)+36);
  const back=canvas.cloneNode();
  yard(back.getContext('2d'),post);
  const leader={interval}, sim={leader,ents:[{x:(post-95)*.75,y:-20,hurtT:1}]};
  const field={sim,area:'overworld',smithDrawn:true};
  let count=0, start;
  function draw(now) {
    if(!canvas.isConnected)return;
    start ??= now;
    const t=(now-start)/1000, strike=calm || count<3 && t>=.21+count*interval;
    leader.swingT=strike ? .24 : 0;
    const m=motion.read(field,{settings:{skipAnim:calm}},{x:0,y:0,t,facing:1,weapon:item},{dir:'side',face:1,walking:false,phase:0});
    if (strike) { count++; if (!calm && !document.hidden) snd.swing(m.heavy); }
    g.save();
    g.imageSmoothingEnabled=false;
    g.drawImage(back,0,0);
    g.translate(95,151);
    paintSmith(g,w.smith.gender?'ella':'ryan',m,rig,.75);
    g.restore();
    if (!calm && (count<3 || m.action)) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
