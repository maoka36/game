"""Offline review of the standalone sprite study, without a game save."""
from pathlib import Path
import shutil
import sys
from playwright.sync_api import sync_playwright

html = Path(__file__).resolve().parents[3] / "dist/poses/index.html"
out = Path(sys.argv[1]) if len(sys.argv)>1 else html.parent / "review"
out.mkdir(exist_ok=True, parents=True)
url = "http://localhost/sprites"


def review(browser, w, h):
    page = browser.new_page(is_mobile=True, has_touch=True, viewport=dict(width=w,height=h),
                            reduced_motion="reduce", offline=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: errors.append(r.url[:96]) if r.url.startswith("http") and r.url != url else None)
    page.route(url, lambda r: r.fulfill(content_type="text/html",body=html.read_bytes()))
    page.goto(url)
    page.wait_for_function("()=>document.querySelector('#name').innerText==='莱恩'", timeout=5000)
    page.evaluate("()=>document.fonts.ready")
    tap = lambda q: page.locator(q).tap()
    picture = lambda name: page.screenshot(path=out/f"{w}-{name}.png", scale="css")
    picture("start")
    assert page.evaluate("()=>document.body.scrollWidth<=innerWidth && document.body.scrollHeight<=innerHeight")
    assert page.locator("#play").inner_text()=="播放"
    def pixels():
        return page.evaluate("()=>document.querySelector('canvas').toDataURL()")
    original = pixels()
    tap(".people button:last-child")
    assert original != pixels()
    tap(".people button:last-child")
    assert original == pixels()
    for i in range(7):
        tap(f".people button:nth-child({i+1})")
        tap("#mode button:nth-child(2)")
        face = pixels()
        tap("#next")
        assert page.locator("#counter").inner_text().startswith("002")
        picture(str(i))
        assert page.locator("#mode button:nth-child(3)").is_disabled() == (i>1)
        tap("#mode button:first-child")
        assert pixels() != face
        tap("#prev")
        assert page.locator("#counter").inner_text().startswith("120")
    tap(".people button:first-child")
    tap("#mode button:nth-child(5)")
    picture("draw")
    grip = pixels()
    tap("#next")
    assert pixels() != grip
    tap(".people button:last-child")
    picture("draw-left")
    tap(".people button:last-child")
    tap("#mode button:nth-child(3)")
    tap("#next")
    picture("turn")
    tap("#armor")
    tap("#grip")
    tap("#mode button:nth-child(4)")
    picture("hit")
    tap("#slow")
    tap("#play")
    page.wait_for_timeout(430)
    tap("#play")
    assert not page.locator("#counter").inner_text().startswith("027")
    assert page.evaluate("()=>localStorage.length===0")
    assert not errors, errors
    print("PASS", w,h, "seven actors, step directions, hands, armor, slow play, no saves")
    page.close()


with sync_playwright() as api:
    engine = api.chromium.launch(executable_path=shutil.which("chromium"))
    try:
        for size in [(320,568),(568,320),(390,844),(844,390)]:
            review(engine,*size)
    finally:
        engine.close()
