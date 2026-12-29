"""From the Grok root, run with a local Vite server. Chromium has isolated ephemeral storage."""
import importlib.util, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse

base=sys.argv[1].rstrip("/")
assert urlparse(base).hostname in ('127.0.0.1','localhost')
spec=importlib.util.spec_from_file_location('preview',Path('docs/collab/p1/forge-audit/e/preview-ui.py'))
e=importlib.util.module_from_spec(spec)
spec.loader.exec_module(e)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=e.CHROME)
    page=browser.new_page(viewport={'width':390,'height':844})
    page.goto(base+'/docs/collab/gemini/world/src/state.js')
    def setup():
        page.set_content("""<!doctype html><link rel="stylesheet" href="/docs/collab/gemini/world/world.css">
        <link rel="stylesheet" href="/capital/forge/forge.css">
        <div id="world-app"><div id="overlay-layer" class="overlay-layer"></div></div>""")
        page.evaluate("""async()=>{
        window.load=name=>import('/docs/collab/gemini/world/src/'+name+'.js');
        window.st=await load('state'); st.loadWorldState();
        window.layer=document.querySelector('#overlay-layer');
        window.snap=()=>{const s=JSON.parse(localStorage.getItem(st.WORLD_STORAGE_KEY));
          const it=Object.values(s.items).find(it=>it.itemId.startsWith('sw-forged-'));
          return {gold:s.gold,iron:s.materials.iron,steel:s.materials.steel,owner:it?.owner,
            weight:it?.weight,id:it?.itemId,ledger:s.ledger.map(x=>[x.kind,x.delta])}};
        }""")
    setup()
    page.evaluate("""async()=>{
      const {ORDER_SLIPS}=await load('forge-data');
      const {mountWorldForgeOverlay}=await load('forge-overlay');
      const {openBench}=await import('/capital/forge/index.js');
      st.mutateWorld(s=>{s.forge.activeOrderSlip=ORDER_SLIPS.heavyBreaker;s.forge.firstIronDone=true});
      mountWorldForgeOverlay(layer,{openBench});
    }""")
    out={'setup':'synthetic heavyBreaker active, firstIronDone, default stock','start':page.evaluate('snap()')}
    for selector in ['[data-wb="steel4"]','[data-prof="armorPiercer"]','[data-wh="leather"]']:
        page.locator(selector).click()
    out['preview']=e.preview_state(page)
    page.locator('#wf-start').click()
    page.wait_for_function("()=>[...document.querySelectorAll('.fb')].some(e=>e.bench)")
    page.wait_for_timeout(300)
    out['skim']=e.skim_one_gray(page)
    page.locator('#fb-pour').click()
    page.wait_for_function("()=>[...document.querySelectorAll('.fb')].some(e=>e.bench?.mode==='hammer')")
    e.play_hammer(page)
    e.play_grind(page)
    e.play_hilt(page)
    page.locator('#fb-done').click()
    page.wait_for_selector('.wf-result')
    out['forge']=page.evaluate('snap()')
    out['rejected']='太轻拒收' in page.locator('.wf-result').inner_text()
    page.locator('#wf-consign-guild').click()
    page.evaluate("""()=>{
      const save=Storage.prototype.setItem;
      window.writes=0;
      Storage.prototype.setItem=function(k,v){
        if(k===st.WORLD_STORAGE_KEY && ++window.writes===2)
          throw new DOMException('simulated storage failure','QuotaExceededError');
        return save.call(this,k,v);
      };
    }""")
    page.locator('#wf-confirm-consign').click()
    out['writes']=page.evaluate('writes')
    out['persisted']=page.evaluate('snap()')
    page.reload()
    setup()
    page.evaluate("async()=>{const {mountBagOverlay}=await load('bag-overlay'); mountBagOverlay(layer,{})}")
    page.locator('#bag-tab-weapons').click()
    out['reload']=page.evaluate('snap()')
    page.locator('[data-sell-surplus="'+out['forge']['id']+'"]').click(timeout=6000)
    out['afterSale']=page.evaluate('snap()')
    print(json.dumps(out,ensure_ascii=False,indent=2))
    browser.close()
