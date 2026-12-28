"""Exercise the shipped document with two tabs in a fresh, isolated browser profile."""
import argparse
import json
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('url')
parser.add_argument('--out', type=Path, default=Path('dist/verification/tabs'))
args = parser.parse_args()
args.out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    ctx = browser.new_context(has_touch=True, viewport={'width': 320, 'height': 568})
    ctx.set_default_timeout(8000)
    errors = []

    def open_page():
        page = ctx.new_page()
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.goto(args.url)
        page.wait_for_function('() => window.__WORLD_TEST__ && !document.querySelector("#load")')
        return page

    def saved(page):
        return page.evaluate("() => localStorage.getItem(__WORLD_TEST__.getStorageKey())")

    def read_latest(page):
        notice = page.get_by_role('alertdialog')
        notice.wait_for()
        page.keyboard.press('Escape')
        assert notice.is_visible()
        with page.expect_navigation():
            notice.get_by_role('button', name='重新读取进度').tap()
        page.wait_for_function('() => window.__WORLD_TEST__ && !document.querySelector("#load")')

    a, b = open_page(), open_page()
    a.locator('.gcard').last.tap()
    a.locator('#wlic-stamp').tap()
    b.get_by_role('alertdialog').wait_for()
    b.screenshot(path=args.out/'paused.png')
    snapshot = saved(a)
    assert json.loads(snapshot)['smith']['gender'] == 1
    assert b.evaluate('() => __WORLD_TEST__.getSnapshot().persistReason') == 'external_change'
    read_latest(b)
    assert saved(b) == snapshot and b.evaluate('() => __WORLD_TEST__.getSnapshot().licensed')
    print('PASS one active opening, stale tab paused and reloaded')
    a.evaluate("() => localStorage.setItem('another-test-slot','unchanged')")
    b.locator('#btn-dock-settings').tap()
    b.get_by_text('跳过动画', exact=False).tap()
    a.get_by_role('alertdialog').wait_for()
    assert json.loads(saved(a))['settings']['skipAnim']
    read_latest(a)
    b.locator('#btn-dock-settings').tap()
    b.once('dialog', lambda dialog: dialog.accept())
    b.get_by_text('重开新进度').tap()
    a.get_by_role('alertdialog').wait_for()
    read_latest(a)
    a.locator('#wlic-stamp').wait_for()
    assert not saved(a)
    assert a.evaluate("() => localStorage.getItem('another-test-slot')") == 'unchanged'
    b.close()
    print('PASS another key ignored, settings preserved, reset did not resurrect old save')

    # Fault injection only in the disposable profile. No state or receipt is fabricated.
    a.evaluate("""() => {
        window.originalWrite = Storage.prototype.setItem;
        Storage.prototype.setItem = () => {throw new DOMException('Full', 'QuotaExceededError')};
    }""")
    a.locator('#wlic-stamp').tap()
    assert not saved(a)
    a.locator('#btn-dock-settings').tap()
    assert '尚未保存' in a.locator('#settings-save-status').inner_text()
    a.evaluate('() => { Storage.prototype.setItem = window.originalWrite; }')
    a.get_by_text('重试保存').tap()
    ok = json.loads(saved(a))
    assert ok['smith']['licensed'] and ok['gold'] == 80
    a.reload()
    a.wait_for_function('() => window.__WORLD_TEST__?.getSnapshot().licensed')
    assert not errors, errors
    print('PASS storage full, retry from settings and reopen with original balance')
    browser.close()
