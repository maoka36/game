import { getWorldState as world } from '../../../docs/collab/gemini/world/src/state.js';
import { inkText } from '../../pixel/pixel-text.js';
import { snd } from '../../forge/sound.js';
import { sfx } from '../../../docs/collab/gemini/audio/sfx.js';
import { choose } from '../neighbors/card.js';
import { notice, failed } from './desk.js';
import { visibleJobs, jobs, pinJob, resolveJob } from './errands.js';
import { paintSignal } from './signals.js';

export function installWayside({WorldEngine,WorldRenderer}, calm) {
  WorldEngine.prototype.waysideCandidates = s => visibleJobs(s).filter(job=>!job.done);
  WorldRenderer.prototype.queueWayside = function(ctx, drawables, s) {
    const {x,y}=this.engine.sim.leader;
    for(const job of visibleJobs(s)) {
      if(Math.abs(job.x-x)>this.viewW/2+100 || Math.abs(job.y-y)>this.viewH/2+110)continue;
      drawables.push({y:job.y,fn:()=>{
        const distance=Math.hypot(x-job.x,y-job.y);
        ctx.save();
        if(distance<33 && job.y>=y)ctx.globalAlpha=.45;
        paintSignal(ctx,job.kind,job.x,job.y,this.engine.time,calm||s.settings.skipAnim||s.settings.reduceFlash,job.done);
        ctx.restore();
        if(!job.done && distance>56 && distance<143)inkText(ctx,job.label,job.x,job.y-59,'#fff2b4');
      }});
    }
  };
}
export async function meet(job,engine) {
  const {kind}=job;
  const {title,note,seal,options}=jobs[kind];
  const pick=await choose({title,seal,note,rows:options.map(row=>row.slice(0,3)),leave:'回程再来'});
  if(!pick)return;
  const leader=engine.sim.leader;
  const result=resolveJob(kind,pick,leader.maxHp);
  if(!result.ok)return result.message?notice(title,result.message,'知道了',seal):failed();
  if(result.heal)leader.hp=world().smith.hp;
  if(result.wear)engine.syncEquippedStats();
  if(kind==='spark')sfx.mine('surface');
  else if(kind==='cart'||kind==='lamp')snd.rivet();
  else snd.fit();
  await notice(title,result.story+'\n'+options.find(o=>o[0]===pick)[2],'继续赶路',seal);
}
export async function consult(engine) {
  const s=world(), rows=visibleJobs(s).map(({kind,label,done})=>[
    kind,label+(done?' · 已办':''),
    jobs[kind].place+(done?'':' · 指路'),
  ]);
  const prior=Object.keys(s.road?.traces||{}).filter(k=>jobs[k]&&!rows.some(row=>row[0]===k));
  for(const k of prior)rows.push([k,jobs[k].title+' · 旧闻','重读上次留下的记号']);
  const pick=await choose({title:'沿路见闻',seal:'路',note:'交剑或商路有了新进展，下一趟会有新消息。随时可以绕过。',rows,leave:'合上'});
  if(!pick)return;
  const {title,seal,options}=jobs[pick];
  const job=visibleJobs(s).find(j=>j.kind===pick);
  if(!job || job.done)return notice(title,options.find(o=>o[0]===s.road.traces[pick])?.[3]||jobs[pick].place,'合上',seal);
  if(!pinJob(pick).ok)return failed();
  engine.onToast?.((s.location.area==='overworld'?'跟着路标走。':'从北门出城。')+jobs[pick].place+'。',3200);
}
