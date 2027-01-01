"""Check the completed, self-contained ZIP and run the opening offline in Chromium."""
from argparse import ArgumentParser
from importlib.util import spec_from_file_location, module_from_spec
from pathlib import Path
from shutil import which
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

spec = spec_from_file_location('archive', Path(__file__).resolve().parents[1] / 'next-blade/package.py')
archive = module_from_spec(spec)
spec.loader.exec_module(archive)
args = ArgumentParser()
args.add_argument('--voice', action='store_true')
private = args.parse_args().voice
build = 'next-play-voice' if private else 'next-play'
key = 'forge_voice_trial_v3' if private else 'forge_next_play_v1'
target = archive.DIST / (build + '.zip')
size = target.stat().st_size
assert 0 < size < archive.LIMIT == 50_000_000
with TemporaryDirectory() as temp:
    dest = Path(temp)
    with ZipFile(target) as package:
        assert package.testzip() is None
        expected = {'七号铺/index.html','七号铺/开始试玩.txt'}
        expected.update('七号铺/制作资料/' + name for name in archive.NOTICES)
        assert sorted(package.namelist()) == sorted(expected)
        html = package.read('七号铺/index.html')
        assert html == (archive.DIST / build / 'index.html').read_bytes()
        assert (b'forge_voice_trial_v3' in html) == private
        assert b'__hearthSlot' not in html
        path = Path(package.extract('七号铺/index.html', dest))

    # Exercise the exact boundary with a real, reproducible ZIP in isolation.
    archive.DIST = dest
    (dest / build).mkdir()
    (dest / build / 'index.html').write_bytes(html)
    previous = dest / target.name
    previous.write_bytes(b'previous release')
    archive.LIMIT = size
    try:
        archive.pack(private)
    except ValueError as exc:
        assert 'strictly below' in str(exc) and str(exc).startswith(f'{size:,} bytes')
    else:
        raise AssertionError('Archive matching the cap must be refused')
    assert previous.read_bytes() == b'previous release' and list(dest.glob('*.zip')) == [previous]

    # Use a single in-memory page on a stable origin. Managed Chromium
    # blocks file:// and the game needs an origin for localStorage.
    with sync_playwright() as api:
        browser = api.chromium.launch(executable_path=which('chromium'))
        p = browser.new_page(viewport={'width':320,'height':568}, has_touch=True, is_mobile=True, offline=True)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        url = 'http://localhost/offline-game'
        p.on('request', lambda r: errors.append(r.url[:96]) if r.url.startswith(('http:', 'https:')) and r.url != url else None)
        p.route(url, lambda route: route.fulfill(content_type='text/html', body=path.read_bytes()))
        p.goto(url)
        p.locator('.nb-go').first.tap()
        p.locator('.fb-skip').first.tap()
        p.wait_for_function("()=>[...document.querySelectorAll('.fb')].some(e=>e.bench)")
        assert p.evaluate('()=>__WORLD_TEST__.getStorageKey()') == key
        assert not errors, errors
        browser.close()
    print(f'PASS {target.name} {size:,} bytes, strict cap, offline opening, {key}')
