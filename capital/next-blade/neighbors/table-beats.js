// Time is local to the open card. Expressions can be sampled at any instant,
// including a representative still for reduced motion. No story state here.
const ease = a => a<=0?0:a>=1?1:a*a*(3-2*a);
function reach(t, start, peak, release, end){
  return ease((t-start)/(peak-start))*ease((end-t)/(end-release));
}
export function tableBeat(m,seconds,still=false) {
  const talk=m.choice==='talk', quiet=m.choice==='quiet', clerk=m.who==='nora';
  const time=still?(quiet?1.43:talk?2.11:.7):seconds;
  const t=time%6.8;
  const heroVoice=talk && (t<1.54 || t>4.25&&t<4.84);
  const reply=talk && t>2.08 && t<3.93;
  const smile=talk ? t>2.83&&t<5.82 : quiet ? t>3.28&&t<5.78 : t>1.25&&t<3.24;
  const heroBite=quiet?reach(t,.34,1.22,1.74,2.45):0;
  const guestBite=quiet?reach(t,1.53,2.34,2.73,3.48):0;
  const note=talk&&clerk?reach(t,.78,1.7,2.85,3.55):0;
  const tap=talk&&!clerk?Math.max(reach(t,1.44,1.9,2.13,2.34),reach(t,2.43,2.7,2.84,3.04)):0;
  const gesture=talk?reach(t,.12,.84,1.27,2.42):0;
  const glance=quiet?t>3.13&&t<5.45:!talk?t<1.35||t>2.93:true;
  const listen=talk?reach(t,1.59,1.8,1.91,2.15):0;
  const heroDown=(quiet&&!glance)||(!quiet&&!talk&&t>1.51&&t<2.8);
  const guestDown=(quiet&&!glance)||(!quiet&&!talk&&t>4.1&&t<5.55)||note>.36;
  const pause=talk?t>4.92:quiet?t>5.25:t>3.4;
  const heroBlink=!still&&(t>2.68&&t<2.85||t>5.13&&t<5.26);
  const guestBlink=!still&&(t>.84&&t<1.02||t>4.64&&t<4.79);
  const word=heroVoice?['talk','part','breath','corner'][Math.floor(time*8)%4]:null;
  const mouth=heroBite>.88?'part':word||(smile?'corner':'calm');
  const eyes=heroBlink?'shut':heroDown?'down':smile&&pause?'joy':'left';
  return {time,heroBite,guestBite,note,tap,gesture,smile,guestDown,guestBlink,
    heroFace:{eyes,brow:heroVoice?'up':'soft',mouth},
    heroLean:Math.round(gesture*2+heroBite*3+Number(heroDown)),
    heroNod:Math.round(2*heroBite+Number(heroDown)+Math.sin(time*2)*.63),
    guestNod:Math.round(guestBite*3+listen*2+Number(guestDown)+Math.sin(time*2.6+.67)*.68),
    guestLean:Math.round(guestBite*2+tap*2+note*2),
    speak:reply&&Math.floor(t*8)%3!==0};
}
