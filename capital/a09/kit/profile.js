// Static poses and all walk frames share the mouth anchor from the face atlas.
// A one-pixel break between the contour and the lips keeps even an open mouth
// inside the face. The chin narrows below it, without moving the nose or eyes.
const palette = {
  '#':'#251621', v:'#b57560', s:'#f5bca1', i:'#fbf6dd',
  m:'#945247', d:'#722e2a', p:'#ee8874', t:'#fff3d7',
};
const profile = {
  ryan_side: {skin:'#fcdaba', left:3, inset:2, jaw:['.#si', '..#s', '..#s', '...#s', '...#vi']},
  ella_side: {skin:'#fbdac5', left:2, inset:3, jaw:['.#ss', '..#s', '...#s', '...#s', '....#si']},
  finn_side: {skin:'#fbdac5', left:3, inset:2, jaw:['#siis', '.#si', '..#i', '..#s', '...#si']},
  lea_side:  {skin:'#fbf0e0', left:3, inset:2, jaw:['.#si', '..#i', '..#s', '...#i', '...#si']},
};
const lips = {
  calm:['','mm'], press:['','dm'], breath:['','m'], part:['','dp'],
  talk:['ddm','pp'], oh:['dd','dp'], corner:['  m','mm'], smile:['  m','dm'],
  grin:['ttm','dm'], joy:['ttm','dp'], frown:['','mm','  m'], wave:['','m m',' m'], pout:['','m',' m'],
};
export function drawProfile(g,view,ox,oy,anchor,mood) {
  const style=profile[view];
  if(!style || !anchor) return;
  const {skin,left,inset,jaw}=style, x=ox+anchor.dx, y=oy+anchor.dy;
  function strip(left,top,row) {
    for(let i=0;i<row.length;i++) {
      const tone=row[i];
      if(tone==='.') g.clearRect(left+i,top,1,1);
      else if(tone!==' '){g.fillStyle=palette[tone];g.fillRect(left+i,top,1,1);}
    }
  }
  // The original atlas contains both baked-in lips and expression overlays.
  g.fillStyle=skin;g.fillRect(x,y,6,3);
  jaw.forEach((row,j)=>strip(x-left,y+j-1,row));
  const lines=Object.hasOwn(lips,mood)?lips[mood]:lips.calm;
  lines.forEach((row,j)=>strip(x+inset,y+j,row));
}
