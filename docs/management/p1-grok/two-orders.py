"""Run from Grok HEAD after build. Join the existing 'first' journey to C's CDP touch actions."""
from pathlib import Path
import runpy, sys, tempfile, json
root=Path.cwd()
sys.path[:0]=[str(root/'capital/tests'),str(root/'docs/collab/p1/forge-audit/c')]
import bench, suite
source=bench.Bench
class TouchBench(source):
    def __init__(self,page,tap):
        super().__init__(page,tap)
        self.cdp=page.context.new_cdp_session(page)
    def smelt(self): suite.play_smelt(self.p,self.cdp,'touch')
    def hammer(self): suite.play_hammer(self.p,self.cdp,'touch')
    def grind(self): suite.play_grind(self.p,self.cdp,'touch')
    def hilt(self,handle=None):
        suite.play_hilt(self.p,self.cdp,'touch')
        s=self.p.evaluate('()=>__WORLD_TEST__.getSnapshot()')
        print('CHECK',json.dumps({'gold':s['gold'],'materials':s['materials'],'swords':[[v['grip'],v['weight'],v['owner']] for k,v in s['items'].items() if k.startswith('sw-forged-')]}),flush=True)
bench.Bench=TouchBench
server,url=suite.start_server()
try:
    with tempfile.TemporaryDirectory() as tmp:
        sys.argv=['journey.py',url,'--route','first','--size',sys.argv[1] if len(sys.argv)>1 else '320x568','--out',tmp,'--standalone']
        runpy.run_path(str(root/'capital/tests/journey.py'),run_name='__main__')
finally:
    server.terminate()
    server.wait(timeout=4)
