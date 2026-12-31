import { pen } from '../bell/paint.js';
import { snd } from '../../forge/sound.js';
import { choose } from './card.js';

// The shaft can be adjusted without a timer. A fixed shade casts farther
// down than a bare wick, so the two tools have different hanging heights.
export function beam(height,bracket) {
  const base=bracket?6:4;
  const distance=height-base;
  return {bulb:53-5*height,spot:65-distance*5,
    hint:distance>0?'光斑太高，再放低些。':distance<0?'光斑太低，再提起来。':'绳结亮了，能固定了。',
    lit:distance===0};
}
const ink='#211727', wood='#7a4534', light='#ffda86', glint='#fffee2';
function paint(p,ray,bracket) {
  const {r,line,bolt,g}=p;
  const x=54,y=ray.bulb;
  r(0,0,240,90,'#18213c');
  for(let a=0;a<8;a++)for(let b=0;b<7;b++){
    const u=a*35-16*(b%2),v=b*14;
    r(u,v,34,13,['#30304a','#423b50','#363046'][(a*5+b*7)%3]);
    r(u+2,v,28,1,'#50495c');r(u+5,v+4,10,2,'#343044');
  }
  for(const u of [14,211]) {
    r(u-3,0,16,90,ink); r(u,0,11,90,wood);
    r(u,0,2,90,'#b76c46'); r(u+6,0,1,90,'#573137');
    bolt(u+5,10);bolt(u+5,78);
  }
  r(19,2,63,7,ink);r(23,4,56,3,'#ae6442');
  r(x-2,4,5,y-8,ink);r(x-1,6,2,y-10,light);
  for(let j=0;j<120;j++){
    const fraction=j/120,v=y+(ray.spot-y)*fraction,h=4+fraction*6;
    g.globalAlpha=.45-.24*fraction;
    r(x+6+j,v-h,1,2*h,'#6dd4fe');
  }
  g.globalAlpha=1;
  r(x-9,y-9,18,20,ink);r(x-6,y-6,12,14,'#2690b9');r(x-3,y-5,8,12,'#98f8ff');r(x-2,y-3,5,9,glint);
  r(x-10,y-10,20,4,bracket?'#ce6741':'#5b767e');r(x-8,y-10,14,1,light);
  r(x-10,y+8,20,3,bracket?'#ce6741':'#5b767e');r(x-6,y+8,13,1,light);
  if(bracket)line(x+9,y-8,x+15,y-3,'#f7bc68',2);
  r(163,0,10,90,ink);r(165,0,6,90,'#95634c');
  for(let j=3;j<90;j+=6)line(165,j,169,j-3,'#d69251',2);
  for(let i=-9;i<=9;i++) {
    const w=Math.round(Math.sqrt(83-i*i));
    r(168-w,ray.spot+i,w*2,1,'#6ac6e6');
    if(Math.abs(i)<6)r(166,ray.spot+i,5,1,glint);
  }
  for(const dy of [-4,1]) {
    r(158,63+dy,21,6,ink);r(160,64+dy,17,3,ray.lit?light:wood);
    r(161,64+dy,13,1,ray.lit?glint:'#d68d4b');
  }
  if(ray.lit){
    line(185,63,189,67,glint,2);line(189,67,196,58,glint,2);
  }else{
    line(184,65,196,65,light,2);
    line(184,65,189,61,light,2);line(184,65,189,69,light,2);
  }
}
export async function hangLamp(bracket) {
  let set=false;
  const result=await choose({title:'让光照到绳结',seal:'灯',hue:'blue',
    note:'拖动灯绳，让蓝光落在右边的结上。',
    rows:[['fix',bracket?'拧紧铜架':'在这里打结']],leave:'先放下，不扣料',
    illustration:canvas=>{
      const p=pen(canvas.getContext('2d'));
      canvas.width=240;canvas.height=90;
      canvas.classList.add('town-cut');
      const panel=canvas.parentElement;
      panel.classList.add('town-adjust');
      const input=document.createElement('input');
      input.type='range';input.min='1';input.max='9';input.step='1';
      input.value=bracket?'2':'8';input.setAttribute('aria-label','灯绳高度');
      const note=panel.querySelector('p'), button=panel.querySelector('button[data-pick="fix"]');
      const prompt=document.createElement('strong');
      prompt.setAttribute('role','status');
      note.after(input,prompt);
      function redraw(){
        const ray=beam(Number(input.value),bracket);
        if(ray.lit&&!set)snd.latch();
        set=ray.lit;
        button.disabled=!set;
        prompt.textContent=ray.hint;
        input.setAttribute('aria-valuetext',input.value+' 格，'+ray.hint);
        paint(p,ray,bracket);
      }
      input.oninput=redraw;
      redraw();
    }});
  return result==='fix' && set;
}

export const lampRecord=bracket=>canvas=>{
  canvas.width=240;canvas.height=90;
  canvas.classList.add('town-cut');
  paint(pen(canvas.getContext('2d')),beam(bracket?6:4,bracket),bracket);
};
