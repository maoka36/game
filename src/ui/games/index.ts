import { Step } from '../../sim/data';
import { Assemble, Grind, Hammer, Heat, Quench } from './metal';
import { Mini, MiniOpts } from './mini';
import { Bind, Carve, Fit, Light } from './other';

const GAMES: Record<Step, new (host: HTMLElement, o: MiniOpts) => Mini> = {
  heat: Heat, hammer: Hammer, quench: Quench, grind: Grind, assemble: Assemble, carve: Carve, light: Light, fit: Fit, bind: Bind,
};
export const createMini = (host: HTMLElement, o: MiniOpts) => new GAMES[o.step](host, o);
export type { Mini, MiniOpts };
