"""Plays the forge bench with a real pointer. It only reads positions from the page."""
import math

READ = """()=>{const el=[...document.querySelectorAll('.fb')].find(e=>e.bench);if(!el)return null;
const b=el.bench,st=b.stage,c=b.craft,[x,y]=b.origin;
return {mode:b.mode,k:st.k/devicePixelRatio,x,y,len:b.disp.len,form:c.form,w:c.w,heat:c.heat,deep:c.deep.length?c.deep:[],
blobs:b.blobs.map(o=>[o.x,o.y]),spots:c.spots.map(s=>{const p=b.at(s);return[p.x,p.y]}),cracks:c.cracks.length,
fit:b.K?.st,part:c.part,off:c.off,edge:b.G?.o.L}}"""

class Bench:
    def __init__(self, page, tap): self.p, self.tap = page, tap
    def see(self): return self.p.evaluate(READ)
    def ready(self): self.p.wait_for_function("()=>[...document.querySelectorAll('.fb')].some(e=>e.bench)", timeout=30000); self.p.wait_for_timeout(500)
    def at(self, s, x, y): self.p.mouse.move((x+s["x"])*s["k"], (y+s["y"])*s["k"])
    def press(self, x, y, hold=30):
        s = self.see(); self.at(s, x, y); self.p.mouse.down(); self.p.wait_for_timeout(hold); self.p.mouse.up(); self.p.wait_for_timeout(130)
    def drag(self, *points, steps=9):
        s = self.see(); self.at(s, *points[0]); self.p.mouse.down()
        for x, y in points[1:]: self.p.mouse.move((x+s["x"])*s["k"], (y+s["y"])*s["k"], steps=steps)
        self.p.mouse.up(); self.p.wait_for_timeout(120)
    def smelt(self):
        for _ in range(18):
            s = self.see()
            if not s["blobs"]:
                if 0 not in s["deep"]: break
                self.press(90, 232, 420); continue
            x, y = s["blobs"][0]; a = math.atan2(y-102, x-90); c, n = math.cos(a), math.sin(a)
            self.drag((x-c*8, y-n*8), (90+c*84, 102+n*84))
        self.tap("#fb-pour"); self.p.wait_for_timeout(1300)
    def hammer(self, plunge=True):
        for _ in range(46):
            s = self.see(); goal = (15, 14, 9) if s["form"] == "broad" else (10, 12.5, 6)
            d = [v-g for v, g in zip(s["w"], goal)]
            if 100-2.9*sum(map(abs, d)) >= 88: break
            if s["heat"] < .24 and self.p.locator("#fb-reheat").is_enabled(): self.tap("#fb-reheat"); continue
            if s["spots"]: self.press(*s["spots"][0]); continue
            if max(d) <= .2: break
            self.press(90, 196-(.14, .5, .86)[d.index(max(d))]*s["len"], 300 if max(d) > 4 else 30)
        for _ in range(8):
            s = self.see()
            if s["heat"] <= .86: break
            self.press(90, 196-.86*s["len"])
        if not plunge: return
        self.drag((90, 130), (90, 186)); self.p.wait_for_timeout(1700)
    def grind(self):
        s = self.see(); self.drag((108, 194), (108, 197-s["edge"]), steps=50); self.tap("#fb-ground"); self.p.wait_for_timeout(700)
    def hilt(self, handle=None):
        for _ in range(16):
            s = self.see()
            if s["fit"] == "ask": self.p.wait_for_timeout(300); self.tap("#fb-"+(handle or "leather")); self.p.wait_for_timeout(400)
            elif s["fit"] == "rivet": break
            elif s["fit"] == "crook": self.press(90+math.copysign(20, s["off"][s["part"]]), 120)
            elif s["fit"] != "swing": self.p.wait_for_timeout(200)
            else:
                self.p.evaluate("()=>new Promise(r=>{const b=[...document.querySelectorAll('.fb')].find(e=>e.bench).bench,f=()=>Math.abs(b.K.x)<4&&b.K.age>14?r():requestAnimationFrame(f);f()})")
                self.press(90, 120); self.p.wait_for_timeout(420)
        self.press(90, 60); self.p.wait_for_timeout(1900)
    def play(self, handle=None):
        self.ready(); self.smelt(); self.hammer(); self.grind(); self.hilt(handle); self.tap("#fb-done")

def open_shop(page):
    """For tests about something else: a disposable save whose opening is already told."""
    page.locator(".fb-skip").tap()
    page.wait_for_function("()=>[...document.querySelectorAll('.fb')].some(e=>e.bench)&&localStorage.getItem('forge_world_v01')")
    page.evaluate("()=>sessionStorage.setItem('told','1')")
    page.add_init_script("""if(sessionStorage.getItem('told')){sessionStorage.removeItem('told');
      const s=JSON.parse(localStorage.getItem('forge_world_v01'));s.smith.licensed=true;s.bran.repaired=true;s.bran.state='atSquare';localStorage.setItem('forge_world_v01',JSON.stringify(s));}""")
    page.reload()
    page.wait_for_function("()=>window.__WORLD_TEST__&&!document.getElementById('load')&&!document.querySelector('.fb')")
