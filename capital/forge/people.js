// Faces and bodies for the forge scenes, cut from the game's own sheets.
import { createFigures } from '../a09/kit/figure.js';
import P from '../pixel/art/people.json';
import peopleURL from '../pixel/art/people.png?inline';
import bran from '../a09/cast/bran/art.json';
import branURL from '../a09/cast/bran/art.png?inline';
import smith from '../a09/cast/smith/art.json';
import smithURL from '../a09/cast/smith/art.png?inline';
import finn from '../a09/cast/finn/art.json';
import finnURL from '../a09/cast/finn/art.png?inline';
import faces from '../faces/art/faces.json';
import facesURL from '../faces/art/faces.png?inline';

const load = src => Object.assign(new Image(), { src });
export const people = load(peopleURL), branArt = load(branURL), smithArt = load(smithURL), finnArt = load(finnURL), oldFaces = load(facesURL);
export { P };
export const bodies = bran.bodies;
export const figure = createFigures({ meta: P, sheets: () => people, packs: { bran: { img: branArt, json: bran }, smith: { img: smithArt, json: smith }, finn: { img: finnArt, json: finn } }, old: { img: oldFaces, json: faces } });
export const peopleReady = () => Promise.all([people, branArt, smithArt, finnArt, oldFaces].map(i => i.decode().catch(() => {})));

export function facePicture(g, who, face, size) {
  const name = P[who + '_down'] ? who + '_down' : who, s = figure.cell(name, face || 'calm');
  g.fillStyle = '#46333b'; g.fillRect(0, 0, size, size);
  if (s) g.drawImage(s.c, Math.round(size / 2 - s.ax), 3);
}
