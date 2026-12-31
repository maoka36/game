// Solid bases only. Roof overhangs and tree canopies are occluders.
// The southern apron is reserved for interacting with the door or villager.
export const footprints=[
  ['windmill',1565,2610,41,36],
  ['tavern',410,1920,52,42],
  ['minehead',1715,1920,50,38],
  ['fort',1100,1085,62,44],
].map(([kind,x,y,half,depth])=>({
  id:'valley-'+kind,collisionOnly:true,
  bounds:{x:x-half,y:y-depth,w:2*half,h:depth},
  obstacles:[{x:x-half,y:y-depth,w:2*half,h:depth,blocksSight:true}],
}));
