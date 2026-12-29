// The board owns no storage or timers. The world commits the journal and the
// inventory change in one save so they also travel and reset together.
import {parseAndMigrateJournal} from '../../p01-shop-life/src/journal.js';
import {getEventsCatalog, getEventById} from '../../p01-shop-life/src/events-catalog.js';
import {getReactions, markReactionsSeen} from '../../p01-shop-life/src/reactions.js';
import {verifyFirstPatrolSword} from '../../p01-shop-life/src/conditions.js';
import * as day from '../../p01-shop-life/src/shop-day.js';
import {consumeMaterialUnifiedMut, getTotalAvailableMat} from './inventory.js';

const gates = {
  nora: w => w.guild.noraMet || w.chapter1.noraDrawnMap || w.chapter1.noraDeclined,
  maeve: w => w.chapter1.maeveMet,
  eileen: w => w.cityLife?.eileenMet && verifyFirstPatrolSword(w).ok,
};
const catalog = getEventsCatalog().map(e => ({...e,isEligible:gates[e.npcId] || e.isEligible}));
export function readBoard(w) {
  const parsed = parseAndMigrateJournal(w.notebook.shopJournal,w);
  if (!parsed.ok || !parsed.canPersist || parsed.preserveRaw) return null;
  const j = parsed.journal;
  if (j.phase !== 'open') return {journal:j,offers:[]};
  return day.offerJobs(w,j,{catalog});
}

const fail = reason => ({ok:false,reason});
export function planVisit(w,action,id,choiceId) {
  const plan = transition(w,action,id,choiceId);
  if (plan.ok) plan.previous = w.notebook.shopJournal;
  return plan;
}

function transition(w,action,id,choiceId) {
  if (w.location.area !== 'shop') return fail('away');
  const board = readBoard(w);
  if (!board) return fail('readonly');
  const {journal:j,offers} = board;
  if (action === 'open' && j.phase !== 'open') {
    return day.offerJobs(w,day.startDay(w,j).journal,{catalog});
  }
  if (action === 'close') return day.closeDay(w,j,{initiatedBy:'player'});
  const job = offers.find(e => e.eventId===id);
  if (!job || ['declined','settled'].includes(job.status)) return fail('unavailable');
  const accepted = job.status==='accepted';
  if (action === 'accept' && !accepted && job.choices.some(c=>c.kind==='accept' && c.choiceId===choiceId)) {
    return day.accept(w,j,id,{choiceId});
  }
  if (action === 'defer' && !accepted) return day.defer(w,j,id);
  if (action === 'decline' && !accepted) return day.decline(w,j,id);
  if (action !== 'settle' || !accepted) return fail('unavailable');

  // Never take a quantity from a save on trust. The selected recipe, intent
  // and available stock must match before touching a single slot.
  const choice = getEventById(id).choices.find(c=>c.kind==='accept' && c.choiceId===j.events[id].choiceId);
  if (!choice) return fail('unavailable');
  if (choice.choiceId==='store_tag_box' && j.events[id].acceptedDay===j.dayNumber) return fail('overnight');
  const result = day.settle(w,j,id);
  if (!result.ok) return result;
  const costs = result.intents.filter(i => i.kind==='request_upstream_material_consume');
  const iron = choice.requiresMaterials?.iron || 0;
  if (costs.length !== Number(iron>0) || costs.some(c=>c.matId!=='iron' || c.qty!==iron)) return fail('unavailable');
  if (iron > getTotalAvailableMat(w,'iron')) return fail('insufficient_materials');
  result.cost = costs[0];
  const echoes = getReactions(w,result.journal,{npcId:job.npcId}).filter(r=>r.eventId===id && r.once);
  result.journal = markReactionsSeen(result.journal,echoes);
  result.echo = echoes[0]?.line;
  return result;
}

export function commitVisit(w,result) {
  if (!result.ok || w.location.area!=='shop' || w.notebook.shopJournal!==result.previous) return false;
  const c = result.cost;
  if (c && !consumeMaterialUnifiedMut(w,c.matId,c.qty,{reason:c.reason}).ok) return false;
  w.notebook.shopJournal = result.journal;
  return true;
}
