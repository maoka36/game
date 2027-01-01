// Static poses and all walk frames share the mouth anchor from the face atlas.
// A one-pixel break between the contour and the lips keeps even an open mouth
// inside the face. The chin narrows below it, without moving the nose or eyes.
const palette = {
  '#':'#251621', v:'#b57560', s:'#f5bca1', i:'#fbf6dd',
  m:'#945247', d:'#722e2a', p:'#ee8874', t:'#fff3d7',
  h:'#351e1c', b:'#1d0e11', c:'#b57560', n:'#a85f55',
  a:'#261622', r:'#fcd0bc', w:'#fdfcfe', l:'#b06a64',
};
const profile = {
  ryan_side: {skin:'#fcdaba', left:3, inset:2, jaw:['.#si', '..#s', '..#s', '...#s', '...#vi']},
  ella_side: {skin:'#fbdac5', left:2, inset:3, jaw:['.#ss', '..#s', '...#s', '...#s', '....#si']},
  finn_side: {skin:'#fbdac5', left:3, inset:2, jaw:['#siis', '.#si', '..#i', '..#s', '...#si']},
  lea_side:  {skin:'#fbf0e0', left:3, inset:2, jaw:['.#si', '..#i', '..#s', '...#i', '...#si']},
  eileen_side: {skin:'#faeada', left:3, inset:1, width:5,
    jaw:['.arw','..aw','..ar','...aw','...arw']},
};
const lips = {
  calm:['','mm'], press:['','dm'], breath:['','m'], part:['','dp'],
  talk:['ddm','pp'], open:['ddm','dp'], oh:['dd','dp'], corner:['  m','mm'], smile:['  m','dm'],
  grin:['ttm','dm'], joy:['ttm','dp'], frown:['','mm','  m'], wave:['','m m',' m'], pout:['','m',' m'],
};
function strip(g,left,top,row) {
  for(let i=0;i<row.length;i++) {
    const tone=row[i];
    if(tone==='.') g.clearRect(left+i,top,1,1);
    else if(tone!==' '){g.fillStyle=palette[tone];g.fillRect(left+i,top,1,1);}
  }
}
export function drawProfile(g,view,ox,oy,anchor,mood) {
  const style=profile[view];
  if(!style || !anchor) return;
  const {skin,left,inset,jaw,width=6}=style, x=ox+anchor.dx, y=oy+anchor.dy;
  // The original atlas contains both baked-in lips and expression overlays.
  g.fillStyle=skin;g.fillRect(x,y,width,3);
  jaw.forEach((row,j)=>strip(g,x-left,y+j-1,row));
  const lines=Object.hasOwn(lips,mood)?lips[mood]:lips.calm;
  lines.forEach((row,j)=>strip(g,x+inset,y+j,view==='eileen_side'?row.replaceAll('m','l'):row));
}

// Keep the moustache and the dark lower beard intact. The old 7×6 grin
// included a second patch of exposed skin which also appeared on exertion.
const beard = {
  calm:['','hcc'], press:['','hmm'], grin:['    c','httt','  mc'], grit:['','httm','   b'],
  corner:['   c','hcc'], smile:['   c','hcc'], joy:['    c','httt','  pp'],
  talk:['','hdtt','  pp'], open:['','hdtt','  pp'], part:['','hdc','  p'], oh:['','hdd','  p'],
};
export function drawBranProfile(g,ox,oy,anchor,mood) {
  const rows=Object.hasOwn(beard,mood)?beard[mood]:beard.calm;
  rows.forEach((row,j)=>strip(g,ox+anchor.dx+1,oy+anchor.dy+j,row));
}

// Nora's regular stride uses a fixed head crop. Running keeps the head
// relative to the foot anchor, two pixels higher within each atlas cell.
export function drawNoraProfile(g,name,ax,mood) {
  const run=name.startsWith('nora_run');
  const x=run?ax-15:17;
  g.fillStyle='#fdeadb';
  g.fillRect(x,24,4,2);
  if(run)g.fillRect(x,23,3,1);
  if(!mood || mood==='calm') mood=run?'breath':name==='nora_side'||name==='nora_side_blink'?'corner':'calm';
  const rows=Object.hasOwn(lips,mood)?lips[mood]:lips.calm;
  rows.forEach((row,j)=>strip(g,x+1,24+j,row.replaceAll('m','n')));
}

// The front atlas bakes in a curved smile on all twelve walking frames.
// A turn through the front must keep the same neutral expression as a stride.
// The three-quarter stills only have four painted expressions, so supply
// small speaking shapes there too, preserving the hand-drawn happy/sad ones.
const direct = {
  calm:['',' mmmm'], breath:['','  mm'], press:['',' mddm'],
  part:['','  dd','  p'], talk:[' mddm','  pp'], open:[' mddm',' dppd','  pp'], oh:['  dd','  dp','  p'],
};
const angled = {
  calm:['',' mmm'], corner:['    m',' mmm'], breath:['','  mm'], press:['',' mdm'],
  part:['',' dd',' p'], talk:[' ddm',' pp'], open:[' ddm',' dpp','  p'], oh:[' dd',' dp',' p'],
};
export function drawSmithMouth(g,view,ox,oy,mouth,mood='calm') {
  const front=view==='ryan_down'||view==='ella_down';
  if (!front && view!=='ryan' && view!=='ella') return;
  const rows=(front?direct:angled)[mood || 'calm'];
  if (!Array.isArray(rows)) return;
  const anchor=front?mouth.press:mouth.calm;
  const x=ox+anchor.dx, y=oy+anchor.dy;
  g.fillStyle=front?(view==='ryan_down'?profile.ryan_side:profile.ella_side).skin:'#feecc7';
  g.fillRect(x,y,anchor.w,view==='ryan'?4:3);
  rows.forEach((row,j)=>strip(g,x+(view==='ryan'?1:0),y+j,row));
}
