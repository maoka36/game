"""Read the generated file directly. No web server, saves or network required."""
from argparse import ArgumentParser
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

parser = ArgumentParser()
parser.add_argument('--screens', type=Path)
parser.add_argument('--auto', action='store_true', help='also watch the entire automatic run')
parser.add_argument('sizes', nargs='*', default=['320x568', '390x844', '568x320', '844x390'])
args = parser.parse_args()
if args.screens:
    args.screens.mkdir(parents=True, exist_ok=True)
html = (Path(__file__).resolve().parents[3] / 'dist/matinee/index.html').read_text('utf8')
assert 'SIL OPEN FONT LICENSE' in html and 'localStorage' not in html
scenes = ['reins', 'axle', 'bread', 'cage', 'contract', 'pump', 'bell', 'box', 'lantern']
shots = ('reins-door reins-paper reins-mark release thread depart breadCart frontSeat listen answer litter list clerk proof match count ask '
         'cable return sample joint stamp ring reply fourth wait bench tie stride soup').split()


def verify(browser, size, auto):
    w, h = map(int, size.split('x'))
    page = browser.new_page(viewport={'width': w, 'height': h}, has_touch=True,
                            is_mobile=True, offline=True, reduced_motion='no-preference')
    page.set_default_timeout(8000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url[:120]) if r.url.startswith('http') else None)
    page.on('console', lambda m: errors.append(m.text[:150]) if m.type in ('error', 'warning') else None)
    page.set_content(html)
    page.wait_for_selector('#all:enabled')
    page.evaluate('document.fonts.ready')
    expected = page.locator('#scenes button').evaluate_all('buttons=>buttons.map(b=>b.dataset.key)')
    assert expected == scenes, expected

    def check(key, selector):
        overflow = page.locator(selector).evaluate('b=>Math.max(b.scrollWidth-b.clientWidth,b.scrollHeight-b.clientHeight)')
        assert overflow <= 2, (size, key, overflow)
        if args.screens and key:
            page.screenshot(path=args.screens / f'{size}-{key}.png', scale='css')

    tap = page.tap
    check('home', 'html')
    assert page.title() == '七号铺 · 第三把剑 · 演出试映'
    assert page.locator('[data-lamp=make]').get_attribute('aria-pressed') == 'true'
    assert page.locator('#all b').inner_text() == '九幕连放'
    # Check both fitting choices independently, including the last phone row.
    for kind in ('share', 'make'):
        tap('[data-lamp=' + kind + ']')
        assert page.locator('[data-lamp=' + kind + ']').get_attribute('aria-pressed') == 'true'
        tap('[data-key=lantern]')
        assert page.locator('.echo-panel').get_attribute('data-shot') == 'tie'
        assert ('铜架' in page.locator('.echo-words p').inner_text()) == (kind == 'make')
        if args.screens:
            page.wait_for_timeout(1050)
            check(kind, '.echo-panel article')
        tap('[data-echo=skip]')
        assert page.evaluate('window.scrollY') == 0
    if w > h:
        tap('[data-role="bran"]')
    else:
        tap('[data-hero="1"]')
        tap('[data-role="lea"]')
    tap('#all')
    played = []
    frames = []
    for _ in range(60):
        panel = page.locator('.echo-panel')
        if not panel.count():
            break
        key = panel.get_attribute('data-echo')
        frames.append(panel.get_attribute('data-shot'))
        first = not played or played[-1] != key
        if first:
            played.append(key)
        check(key if first else frames[-1] if key == 'lantern' else None, '.echo-panel article')
        tap('[data-echo=next]')
    assert frames == shots, (size, frames)
    assert played == expected and not panel.count(), (size, played)
    for selector in ('[data-key=cage]', '[data-echo=next]', '[data-echo=back]', '[data-echo=skip]',
                     '#all', '[data-echo=skip]', '#sound', '#trailer'):
        tap(selector)
    page.keyboard.press('Escape')
    assert not panel.count()
    if auto:
        tap('#sound')
        tap('#all')
        for key in expected:
            page.locator('.echo-panel[data-echo="' + key + '"]').wait_for(timeout=45000)
        panel.wait_for(state='detached', timeout=45000)
    assert not errors, errors
    print(size, played, 'auto' if auto else 'ok', flush=True)
    page.close()


with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=which('chromium'))
    for i, size in enumerate(args.sizes):
        verify(browser, size, auto=args.auto and i == len(args.sizes)-1)
    browser.close()
