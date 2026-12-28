"""Pass old and new single-page URLs on the same local static server. No save injection."""
import argparse
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
import shutil
parser = argparse.ArgumentParser()
parser.add_argument('old')
parser.add_argument('new')
parser.add_argument('--out',type=Path,default=Path('resume-check'))
args=parser.parse_args()
old,new=map(urlsplit,[args.old,args.new])
assert old.hostname in ('localhost','127.0.0.1') and old.scheme=='http'
assert (old.scheme,old.netloc)==(new.scheme,new.netloc) and old.path!=new.path
args.out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which("chromium"),args=['--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    errors=[]
    page.on('pageerror',lambda err: errors.append(str(err)[:300]))
    page.on('request',lambda r: errors.append(r.url[:100]) if not r.url.startswith(('data:','blob:')) and r.url not in [args.old,args.new] else None)
    def enter(url):
        page.goto(url)
        page.wait_for_function("()=>window.__WORLD_TEST__ && !document.querySelector('#load')")
        page.wait_for_timeout(380)
        assert page.evaluate("()=>__WORLD_TEST__.getStorageKey()")=='forge_world_v01'
    def tap(sel):
        page.locator(sel).first.tap()
        page.wait_for_timeout(155)
    def check(name):
        data=page.evaluate("()=>__WORLD_TEST__.getSnapshot()")
        assert data['canSave'] and data['cashCheck']['ok'] and not errors, errors
        draft=data["forge"].get("draftState")
        print(name,data["smithName"],data["area"],data["gold"],data["materials"]["iron"],draft and draft["sim"]["strikes"],len(data["items"]),flush=True)
        page.screenshot(path=args.out/(name+'.png'))
        return data
    enter(args.old)
    tap('[data-g="1"]')
    tap('#wlic-stamp')
    page.keyboard.down('ArrowUp')
    page.wait_for_function("()=>__WORLD_TEST__.getSnapshot().nearby?.action==='open-forge'",timeout=7000)
    page.keyboard.up('ArrowUp')
    page.wait_for_timeout(300)
    tap('#btn-ctx-primary')
    tap('#wf-start')
    for i in range(3): tap('[data-seg="%d"]'%i)
    tap('#wf-close')
    before=check('previous')
    draft=before['forge']['draftState']
    assert draft['phase']=='anvil' and draft['sim']['strikes']==3
    enter(args.new)
    after=check('updated')
    for key in ['licensed','area','smithName','smithGender','materials','gold','items','receipts','chapter1']:
        assert after[key]==before[key],key
    assert after['forge']['draftState']==draft and not after['expressions']
    assert not page.locator('.opening-guide').count()
    tap('#btn-ctx-primary')
    assert page.locator('.wf-anvil').is_visible()
    check('resumed')
    for i in range(6):
        tap('[data-seg="%d"]'%(i%3))
        if i==2: tap('#wf-correct')
    tap('#wf-finish')
    tap('#wf-do-stamp')
    tap('#wf-keep-rack')
    enter(args.new)
    paid=check('completed')
    assert len(paid['items'])==len(before['items'])+1 and not paid['forge'].get('draftState')
    assert paid['materials']['iron']==before['materials']['iron']-10 and paid['gold']==before['gold']
    assert not paid['expressions']
    print('PASS preserved old three-strike draft, one stamped blade, ten iron deducted once')
    browser.close()
