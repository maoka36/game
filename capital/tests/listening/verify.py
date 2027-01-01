"""Offline checks for the optional private listening page."""
from pathlib import Path
import shutil
import sys
from playwright.sync_api import sync_playwright

page_file = Path(__file__).resolve().parents[3] / "dist/listening/index.html"
out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as api:
    b = api.chromium.launch(executable_path=shutil.which('chromium'))
    p = b.new_page(offline=True, is_mobile=True, has_touch=True)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    url = "http://localhost/audition"
    p.on("request", lambda r: errors.append(r.url[:90]) if r.url.startswith("http") and r.url != url else None)
    p.route(url, lambda r: r.fulfill(content_type="text/html", body=page_file.read_bytes()))
    p.goto(url)
    p.wait_for_function("()=>Object.values(images).every(i=>i.complete)&&document.fonts.status==='loaded'")
    tap = lambda key: p.locator(key).tap()
    for w, h in [(390, 844), (320, 568), (568, 320), (844, 390)]:
        p.set_viewport_size({'width': w, 'height': h})
        tap("nav button:last-child")
        p.wait_for_timeout(120)
        p.screenshot(path=out / f"{w}.png", scale="css")
        print(w, h, p.evaluate('()=>[document.body.scrollWidth,document.body.scrollHeight]'))
        assert p.evaluate('()=>document.body.scrollWidth<=innerWidth && document.body.scrollHeight<=innerHeight')
    tap('nav button:nth-child(7)')
    tap('#play')
    p.wait_for_function('()=>line===1 && !audio.paused')
    tap('#play')
    tap('[data-who=ella]')
    assert p.locator('#speaker').inner_text() == '艾拉'
    tap('#again')
    p.wait_for_function("()=>complete && audio.paused")
    tap('[data-who=ryan]')
    assert p.locator('#speaker').inner_text() == '莱恩'
    tap('#prev')
    assert p.locator('#speaker').inner_text() == '哈克'
    tap('#next')
    tap('nav button:last-child')
    tap('#weight')
    assert '轻了点' in p.locator('p').inner_text()
    tap('#weight')
    assert '盾都没动' in p.locator('p').inner_text()
    p.wait_for_function("()=>complete && audio.paused")
    assert p.evaluate('()=>localStorage.length') == 0
    # All active tracks, both protagonists, and both reactions must resolve.
    count = p.evaluate('''async () => {
        const visited=new Set();
        for (hero of ['ryan','ella']) for (light of [true,false]) {
          for (scene=0;scene<parts.length;scene++) for(line=0;line<list().length;line++) {
            load();visited.add(audio.src);
            if (!ctx.getImageData(0,0,64,64).data.some((n,i)=>i%4===3&&n))throw Error('Empty portrait');
          }
        }
        const ac=new AudioContext();
        for(const url of visited) {
          const response=await fetch(url);
          const buffer=await ac.decodeAudioData(await response.arrayBuffer());
          if(buffer.duration<.1)throw Error('Empty file');
        }
        await ac.close();
        if(visited.size!==Object.keys(clips).length)throw Error('Missing lines');
        return visited.size;
    }''')
    assert not errors, errors
    print("PASS", count, "unique recordings, heroes, reactions, dialogue transitions, no saves or network")
    b.close()
