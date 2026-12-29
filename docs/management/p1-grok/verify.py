"""Run from the P1 Grok worktree. Uses an isolated copy, with no browser, network or saves."""
import json, shutil, subprocess, tempfile, sys
from pathlib import Path

src = Path.cwd()
audit = Path("docs/collab/p1/forge-audit")
world = Path("docs/collab/gemini/world/src")
n = int(sys.argv[1]) if len(sys.argv)>1 else 8
assert 0 < n <= 10000
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    for part in [world, audit,Path("docs/collab/gemini/data"),Path("capital/forge")]:
        shutil.copytree(src/part,root/part)
    shutil.copy(src/"package.json",root)
    def run(path,*args):
        result=subprocess.run(["node",str(audit/path),*args],cwd=root,text=True,stdout=subprocess.PIPE,check=True)
        return json.loads(result.stdout)
    p=root/audit
    data={}
    # Inspect cross-mode reuse and a real UI input omitted by CODE_ROOTS.
    def quick(group,workers):
        return run('run.mjs','--quick','--group',group,'--jobs',str(workers),'--resume','--cache-dir',str(root/'cache'))
    multi=quick("B",2)
    serial=quick("B",1)
    cold=run('run.mjs','--quick','--group','B','--cache-dir',str(root/'serial'))
    data['parallel']={'resume':serial['results']['B']['resumed'],'serialKeys':sorted(cold['results']['B']['summary']),
                      'afterParallelKeys':sorted(serial['results']['B']['summary']),
                      'sameTraces':multi['results']['B']['summary']['traces']==cold['results']['B']['summary']['traces']}
    base=quick("A",1)
    for name in ['forge-quote.js','forge-overlay.js']:
        file=root/world/name
        text=file.read_text()
        file.write_text(text+'\n// cache dependency test\n')
        again=quick("A",1)
        data[name]={'unchanged':all(base[k]==again[k] for k in ['rulesHash','codeHash']), 'resumed':again['results']['A']['resumed']}
        file.write_text(text)
    # Simulate lost persistence, then use a different shop action on the same object.
    original=(p/'h/consign-partial-write.mjs').read_text().split('console.log(JSON.stringify(out')[0]
    (p/'h/more.mjs').write_text(original+"""
const resale = applyItemDestination(made.itemId, 'sell:surplus');
loadWorldState();
const s=getWorldState();
console.log(JSON.stringify({before:before.gold,afterReload:out.reload,retry,resale,
  afterResale:s.gold,owner:s.items[made.itemId].owner,ledger:s.ledger.map(e=>[e.kind,e.delta])}));
""")
    data['resale']=run('h/more.mjs')
    # Reuse Grok's gestures. Keep the real craft, but remove metadata and outputs for distinctness.
    original=(p/'b/run.mjs').read_text().split('main().catch')[0]
    assert original.count('return snapshot(craft, metrics, actions, stats, null);')==1
    original=original.replace('return snapshot(craft, metrics, actions, stats, null);','return {craft,actions};')
    (p/'b/pay.mjs').write_text(original+"""
const mem=new Map();
globalThis.window={localStorage:{getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)}};
const state=await import('../../../gemini/world/src/state.js');
const bran=await import('../../../gemini/world/src/bran-commission.js');
const result=[];
for(const seed of [104729,271828]) for (const name of STRATEGIES) {
  const unique=new Set();
  let payment;
  for(let i=0;i<Number(process.argv[2]);i++){
    const {craft,actions}=play(name,seed,i);
    if(!actions)throw Error(name+' stuck '+i);
    const inputs=actions.slice(1).map(([op,a,b,c,d])=>{
      if(op==='strike')return [op,b,c,d];
      if(op==='grind')return [op,b,c];
      if(['drop','skim','knock'].includes(op))return [op,a];
      return [op];
    });
    unique.add(JSON.stringify(inputs));
    if(i!==0)continue;
    mem.clear();state.loadWorldState();bran.startCommission();
    const made=bran.finishCommissionSword(craft);
    if(!made.ok)throw Error(JSON.stringify(made));
    bran.signCommission(0,'检验');
    const paid=bran.deliverCommission();
    state.loadWorldState();
    const s=state.getWorldState(),it=s.items[made.itemId];
    payment={paid:paid.paid,gold:s.gold,owner:it.owner,receipts:s.receipts.length,toughness:it.toughness,
      boil:!!craft.quench.boil,cracks:craft.cracks.length,second:bran.deliverCommission().ok};
  }
  result.push({seed,name,unique:unique.size,payment});
}
console.log(JSON.stringify(result));
""")
    data['samplesPerStrategy']=n
    data['sampleZeroPayments']=run('b/pay.mjs',str(n))
    print(json.dumps(data,ensure_ascii=False,indent=2))
