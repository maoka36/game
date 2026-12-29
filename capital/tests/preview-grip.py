"""Run against the repository Vite server. Isolated synthetic orders, real forge controls."""
import sys, shutil
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(viewport={"width":320,"height":568})
    page.goto(sys.argv[1].rstrip("/") + "/docs/collab/gemini/world/src/state.js")
    page.set_content('<div id="world-app"><div id="overlay-layer"></div></div>')
    page.evaluate("""async () => {
      const load = name => import(new URL(name, location.href).href);
      const {loadWorldState,mutateWorld}=await load('state.js');
      const {ORDER_SLIPS}=await load('forge-data.js');
      const {mountWorldForgeOverlay}=await load('forge-overlay.js');
      window.start = key => {
        localStorage.clear();
        loadWorldState();
        mutateWorld(s=>{
          s.forge.activeOrderSlip=ORDER_SLIPS[key];
          s.warehouseMaterials.steel=40;
          s.warehouseMaterials.iron=40;
        });
        mountWorldForgeOverlay(document.getElementById('overlay-layer'), {});
      };
    }""")
    def verdict():
        return page.locator('[data-hard-verdict]').get_attribute('data-hard-verdict')
    results=[]
    for key in ('heavyBreaker','smallGuildBatch'):
        page.evaluate('key=>start(key)',key)
        for profile in ('light','armorPiercer'):
            page.locator('[data-prof="'+profile+'"]').click()
            results.append((key,profile,verdict(),page.locator('[data-order-gap]').count()))
    print(results)
    assert [r[2:] for r in results]==[('needTwoHand',0),('ok',1),('ok',1),('needOneHand',0)]
    browser.close()
