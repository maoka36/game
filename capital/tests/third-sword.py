"""Touch, forge, sign and revisit with the isolated door seed (review-scenes.py)."""
import sys
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright
from bench import Bench


def check(p, url, out):
    out.mkdir(parents=True, exist_ok=True)
    p.set_default_timeout(15000)
    wait = p.wait_for_timeout
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('request', lambda r: errors.append(r.url[:100]) if r.url.startswith('http') and r.url != url else None)

    def tap(s):
        p.locator(s).first.tap()
        wait(340)

    def pick(s):
        tap(f'[data-pick="{s}"]')

    def read():
        return p.evaluate('()=>JSON.parse(localStorage.getItem(__WORLD_TEST__.getStorageKey()))')

    def finances():
        s = read()
        return [s[k] for k in ('ledger', 'receipts', 'gold', 'warehouseMaterials', 'items')]

    def shot(name):
        print(name, p.evaluate('()=>document.querySelector("#nb-tag")?.innerText'), flush=True)
        p.screenshot(path=out / (name + '.png'), scale='css')
        assert not errors, errors

    def load():
        p.goto(url, wait_until='commit')
        tap('[data-scene=door]')
        p.wait_for_function('()=>window.__WORLD_TEST__&&!document.querySelector("#load")')
        wait(650)
        assert p.evaluate('()=>__WORLD_TEST__.getStorageKey()') == 'forge_third_1_door'

    def primary():
        tap('#btn-ctx-primary')

    def walk(direction, condition):
        p.keyboard.down('Arrow' + direction)
        try:
            p.wait_for_function('()=>__WORLD_TEST__.getSnapshot().' + condition, timeout=4200)
        finally:
            p.keyboard.up('Arrow' + direction)
        wait(380)

    try:
        load()
        p.wait_for_selector('.echo-panel[data-echo=reins]')
        assert not p.locator('#nb-tag').is_visible()
        initial = finances()
        for name in ('door', 'paper', 'mark'):
            assert p.locator('.echo-panel').get_attribute('data-shot') == 'reins-' + name
            shot(name)
            tap('button[data-echo=next]')
        assert 'lea' not in read()['neighbors']
        assert p.locator('#nb-tag').is_visible()
        primary()
        assert not p.locator('#nb-tag').is_visible()
        shot('offers')
        assert not p.locator('[data-pick=smallGuildDeposit]').count()
        pick('lea')
        pick('close')
        load()
        assert not p.locator('.echo-panel').count()
        primary()
        pick('heavyBreaker')
        pick('pin')
        pick('close')
        assert read()['road']['ticket'] == 'heavyBreaker'
        primary()
        pick('lea')
        pick('take')
        assert read()['road']['ticket'] == 'whiteFeather'
        assert read()['neighbors']['bonds']['lea'] == 1 and finances() == initial
        load()
        assert not p.locator('.echo-panel').count()
        walk('Left', 'x<=213')
        walk('Up', 'y<=367')
        assert p.locator('#nb-tag').is_visible()
        shot('anvil')
        primary()
        assert '莉雅' in p.locator('.ws-slip').first.inner_text()
        shot('mix')
        tap('#ws-start')
        forge = Bench(p, tap)
        forge.ready()
        forge.smelt()
        forge.hammer()
        forge.grind()
        forge.hilt('leather')
        shot('result')
        tap('#fb-done')
        sword = next(i for i in read()['items'].values() if i['itemId'] not in initial[4] and i.get('owner') == 'warehouse' and i.get('formed'))
        assert sword['weight'] <= 12 and sword['grip'] == 'one'
        tap('#ws-close')
        walk('Down', 'y>=418')
        walk('Right', 'x>=243')
        primary()
        pick('lea')
        pick(sword['itemId'])
        pick('sign')
        shot('receipt')
        pick('close')
        signed = finances()
        assert read()['lea']['deliveredItemId'] == sword['itemId']
        assert len(signed[1]) == len(initial[1]) + 1 and signed[2] - initial[2] == 138
        load()
        tap('#btn-dock-notebook')
        pick('past')
        pick('缰')
        pick('watch')
        tap('button[data-echo=skip]')
        assert finances() == signed
        assert read()['neighbors']['bonds']['lea'] == 1 and not errors, errors
        print('PASS declined, pinned, switched, reload, forge, real receipt, replay')
    except Exception:
        p.screenshot(path=out / 'failure.png', scale='css')
        print('FAIL', p.evaluate('()=>window.__WORLD_TEST__?.getSnapshot().nearby'), errors)
        raise


with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=which('chromium'))
    check(browser.new_page(viewport={'width':320, 'height':568}, is_mobile=True, has_touch=True,
                           reduced_motion='reduce'), sys.argv[1], Path(sys.argv[2]))
    browser.close()
