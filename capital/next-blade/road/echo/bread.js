import { timber, wheel } from '../rescue-art.js';

const ink='#221726', dark='#642f2b', oak='#ac5332', honey='#f3a546', cream='#fff1b1';
const steel='#667c94', glint='#c4dbea', moss='#35595b', sage='#73907b';
const round=Math.round;

// Frame the same carter, house and grain wagon as the opening and the bridge.
// No clock or separate visit record. All the evidence is in the repair receipt.
export function breadViews({street,driver,smith,arm,layer,oval,motes,ease}) {
  function streetView(p,near){
    const {g,r}=p;
    if(near)g.drawImage(street,109,569,180,110,0,0,240,146);
    else g.drawImage(street,6,557,340,207,0,0,240,146);
    r(0,0,240,146,near?'#29152c66':'#36193438');
    r(0,0,240,66,'#ffd97612');
    if(!near){
      timber(p,55,4,24,21);p.bolt(58,12);p.bolt(75,12);
      r(62,9,10,3,cream);p.line(69,12,65,19,cream,2);
    }
  }
  function load(p,d,t){
    const {r,line,bolt}=p;
    for(let j=0;j<3;j++)for(let i=0;i<=j;i++){
      const x=50+(2*i-j)*17+round(3*Math.sin(i+2*j)),y=16+j*14+(i+j)%3;
      oval(p,x,y,19,11,ink);oval(p,x,y-1,18,10,dark);
      oval(p,x,y-3,17,8,oak);oval(p,x-1,y-5,15,6,honey);
      for(let k=-1;k<=1;k++){
        const u=x+7*k;
        line(u-3,y-10,u+1,y-5,dark,2);line(u-1,y-10,u+3,y-6,cream,2);
      }
      for(let f=0;f<7;f++)r(x-11+f*3,y-(f*f+2*i+j)%6,1,1,f%2?cream:oak);
      r(x+4,y+3,6,1,oak);r(x-10,y+5,6,1,oak);
    }
    for(let i=0;i<3;i++)for(let j=0;j<10;j++){
      const v=(t*13+j+5*i)%25;
      r(32+i*18+Math.sin(v*.3+i)*2,6-v,2,2,v>19?'#fff7d322':'#fff7d36a');
    }
    r(0,41,109,10,'#fff0b2');
    for(let i=1;i<109;i+=8)r(i,41,4,9,'#c54d37');
    for(let i=0;i<2;i++)timber(p,0,46+i*14,109,14);
    // Replace the entire band, or keep the old timber and re-seat two pins.
    for(const x of [8,85]){
      const band=x===8&&d.hoop;
      timber(p,x,40,12,36);
      if(band){r(x+1,41,10,34,steel);r(x+2,41,2,34,glint);}
      bolt(x+6,48);bolt(x+6,67);
    }
  }
  function breadCart(p,d,t){
    const {g,r,line}=p;
    streetView(p,false);
    const dx=round(60*(1-ease(t,-.2,1.37)));
    layer(g,dx,0,1,()=>{
      oval(p,169,126,114,6,'#24172b86');
      timber(p,36,90,220,12);
      layer(g,159,18,1,()=>load(p,d,t));
      layer(g,136,99,.68,()=>{
        driver(p,0,0,t);
        arm(p,7,-60,-6,-38,-33,-45,moss,sage);
      });
      line(110,68,-75,90,ink,2);line(110,69,-75,96,dark,2);
      line(52,93,-63,78,ink,6);line(52,94,-63,79,oak,4);
      timber(p,72,76,86,15);
      for(const x of [106,219])wheel(p,x,104,22,dx/22,false);
    });
    const walk=ease(t,1.17,2.23),x=28+walk*15;
    oval(p,x,141,28,4,'#22162892');
    smith(g,d,x,141,t,true,walk<1?'calm':'grin',null,walk>0&&walk<1?walk:0);
    r(0,0,240,146,'#ffb24c0a');motes(p,t);
  }
  function frontSeat(p,d,t){
    const {g,r,line}=p;
    streetView(p,true);
    layer(g,181,29,1.35,()=>load(p,d,t));
    driver(p,151,121,t);
    // The loose flour leaves the seat only once the palm reaches it.
    const sweep=ease(t,.31,1.06),lift=ease(t,1.06,1.42);
    const pat=ease(t,1.46,1.65)-ease(t,1.65,1.79)+ease(t,1.79,1.96);
    const x=128-34*sweep+16*lift,y=82+19*ease(t,0,.31)-13*lift+13*pat;
    timber(p,40,104,142,24);
    r(42,105,138,6,'#ba6942');r(43,105,136,2,honey);
    for(const u of [49,162])p.bolt(u,118);
    for(let i=0;i<23;i++){
      const q=ease(t,.4+i*.021,1.16+i*.021);
      const u=124-i*1.7;
      if(q<1)r(u-q*(49+i%5),102+i%5-19*Math.sin(q*Math.PI)+q*22,2,2,cream);
    }
    for(const u of [58,155])timber(p,u,128,11,20);
    timber(p,-8,134,246,21);
    wheel(p,129,169,36,0,false);
    line(0,100,125,84,dark,3);
    arm(p,138,63,126,74,126,84,moss,sage);
    arm(p,158,62,142-14*sweep,83,x+4,y,moss,sage);
    const step=ease(t,2.03,2.65);
    layer(g,30+step*12,163,1.3,()=>smith(g,d,0,0,t,true,
      {eyes:t<1.94?'down':'right',mouth:t<1.94?'calm':'smile'},null,step>0&&step<1?step:0));
    motes(p,t);
  }
  return {breadCart,frontSeat};
}
