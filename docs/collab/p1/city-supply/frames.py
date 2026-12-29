"""Local Vite site only. Deterministic RAF timestamps on the unmodified first-commission bench."""
import sys, json, shutil
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
base=sys.argv[1].rstrip('/')
assert urlparse(base).hostname in ('127.0.0.1','localhost')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium') or shutil.which('google-chrome'))
    results=[]
    for w,h in [(320,568),(390,844),(844,390)]:
        page=b.new_page(viewport={'width':w,'height':h})
        if "--trial" in sys.argv:
            def trial(route):
                res=route.fetch()
                code=res.text()
                assert code.count("if (A === 60) showResult();")==1
                code=code.replace("if (A === 60) showResult();","")
                assert code.count("A += 1; idle =")==1
                code=code.replace("A += 1; idle =", "A += 1; if (mode === 'done' && A === 60) showResult(); idle =")
                route.fulfill(response=res,body=code)
            page.route("**/capital/forge/bench.js*",trial)
        page.goto(base+'/docs/collab/gemini/world/src/state.js')
        page.set_content('<link rel="stylesheet" href="/capital/forge/forge.css"><div id="world-app"></div>')
        data=page.evaluate("""async()=>{
          const load=name=>import('/docs/collab/gemini/world/src/'+name+'.js');
          const S=await load('state'),B=await load('bran-commission'),C=await load('craft-rules');
          const {BRAN_FIRST_ORDER:order}=await load('forge-data');
          const {openBench}=await import('/capital/forge/bench.js');
          await (await import('/capital/forge/people.js')).peopleReady();
          const results=[];
          const normal=window.requestAnimationFrame;
          try{
            for(const schedule of ['regular','skip60','skip61']){
              localStorage.clear(); S.loadWorldState(); B.startCommission();
              const metrics=B.commissionMetrics();
              const c=C.newCraft({metrics,profileId:order.profileId,seed:104729,easy:true,luck:0,handle:order.preferredHandle});
              while(c.up.length)C.skim(c,0);
              C.pour(c);
              for(let i=0; i<48 && C.fitOf(c)<86; i++){
                if(c.heat<0.25) C.reheat(c);
                const d=c.w.map((v,k)=>v-C.FORM[c.form].T[k]), k=d.indexOf(Math.max(...d));
                C.strike(c,30,C.SEG_AT[k]*C.lengthOf(c),d[k]>5);
              }
              if(!C.quenchBlade(c))throw Error('bad fixture');
              const start=[...c.edge];
              for(let t=0;t<=1;t+=.01)C.grindAt(c,t,start);
              C.startFit(c,metrics);for(const x of [0,0,0])C.dropPart(c,x);
              let next,now=100;
              window.requestAnimationFrame=cb=>{next=cb;return 0;};
              const handle=openBench({craft:c,metrics,order,client:{id:'bran',name:'布兰'},first:true,opened:true,
                save:B.saveCommissionCraft,commit(c){const r=B.finishCommissionSword(c);return {...r,item:S.getWorldState().items[r.itemId]}},done(){}});
              const bench=handle.el.bench,st=bench.stage;
              st.down({x:90,y:60});
              for(let k=0;k<80&&bench.mode!=='done';k++)next(now+=16.667);
              if(bench.mode!=='done')throw Error('fixture did not finish');
              const initial=st.tick, frames=[];
              for(let i=0;i<365 && st.tick-initial<360;i++){
                const age=st.tick-initial;
                const slow=(schedule==='skip60'&&age===59)||(schedule==='skip61'&&age===60);
                next(now+=slow?33.334:16.667);
                if(age>56&&age<63)frames.push(st.tick-initial);
              }
              results.push({schedule,frames,buttons:handle.el.querySelectorAll('#fb-done').length,
                mode:bench.mode,order:B.commissionStage(S.getWorldState()),steps:st.tick-initial});
              handle.close();
            }
          }finally{window.requestAnimationFrame=normal;}
          return results;
        }""")
        results.append({'viewport':[w,h],'runs':data})
        page.close()
    print(json.dumps(results,ensure_ascii=False,indent=2))
    b.close()
