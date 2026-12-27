# 摇杆路网基线与复验

对应 [W01–W48](../GEMINI_WORLD.md)。下面是 Codex 在 `125ad3e` 实测的路网输入。坐标在 [world-routes.json](../world-routes.json)，掌柜的门前点和粮车停靠点为本轮建议落脚点。主地图上的建筑锚点在 `src/ui/anime.ts`，门口需要留出可走的距离。

## 先验地形

在仓库根目录、有项目依赖的环境，整段复制执行即可。只在内存创建测试局，清空本局敌人用来隔离碰撞与战斗。每条路线从新档出发，仅 B1–B3 在建局时单独指定起点。测试后停止 Vite。不要把去敌人、改出生点或这些目标点塞入玩家路线。

```bash
node --input-type=module <<'NODE'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const plan = JSON.parse(readFileSync('docs/collab/world-routes.json', 'utf8'))
const vite = await createServer({configFile:false, server:{middlewareMode:true, hmr:false, watch:null}, appType:'custom'})
try {
  const {WorldSim} = await vite.ssrLoadModule('/src/sim/world.ts')
  const {Forge,newSave} = await vite.ssrLoadModule('/src/sim/state.ts')
  const {WORLD} = await vite.ssrLoadModule('/src/sim/data.ts')
  assert.deepEqual([WORLD.width,WORLD.height],plan.size)
  function scene(origin) {
    const s = newSave()
    if (origin) s.worldPos = {x:origin[0],y:origin[1]}
    const sim = new WorldSim(new Forge(s))
    sim.ents = []
    return sim
  }
  for (const r of plan.routes) {
    const sim = scene()
    for (const key of r.walk) {
      const [x,y] = plan.points[key]
      const pos = sim.leader
      const dist = () => Math.hypot(x-pos.x,y-pos.y)
      for (let i=0; i<900 && dist()>5; i++) {
        const d=dist()
        sim.moveX=(x-pos.x)/d
        sim.moveY=(y-pos.y)/d
        sim.step(1/60)
      }
      assert.ok(dist()<=plan.tolerance, r.id+' stuck at '+key+' '+pos.x+','+pos.y)
    }
    console.log('PASS',r.id,r.walk.length,r.title)
  }
  for (const b of plan.blocks) {
    const sim = scene(b.start)
    sim.moveX=b.vector[0]
    sim.moveY=b.vector[1]
    for (let i=0;i<b.steps60Hz;i++) sim.step(1/60)
    const v = sim.leader[b.axis]
    assert.ok(Math.abs(v-(b.min??b.max))<0.01,b.id+' boundary '+v)
    console.log('PASS',b.id,v,b.title)
  }
} finally { await vite.close() }
NODE
```

## 新入口还要另验

上述脚本只跑现有 WorldSim，证明坐标与地形相通。Gemini 需给新入口增加下面的检查。先跑 J1 的出城、过桥、折返，随后扩展，不要等到最后才接触控。

- 在浏览器独立测试上下文，用 CDP 的 Input.dispatchTouchEvent 或同等触摸输入，按下、偏移、保持、松开。通过只读坐标判断何时转向。在每次到达时同时验证附近交互对象和画面文字。校准摇杆后记录实际轨迹，保留有效的延时上限与卡点坐标。门前为建议交互区域，若新碰撞要求移动，请记录解释与新到达点。
- J1 分别验路过、莉雅、布兰。J2 进矿洞走回同一个井口。J3 第二次见车时事件仍在，不能刷新出第二辆。J4 长距离先用无敌人地形测试，至少一次带队跑正常出门、采集、遇敌、回店，注明是否覆盖了完整北环。北环不要求无装备新手独走通关。
- 按住时开背包、切后台、抬指在画布外、拖动取消后立刻重拖。角色不溜走，物品守恒。视口检查应命中屏幕实际坐标，容器有宽高或调用元素 click() 不能单独证明触控可用。
- 对照 [旧版八项差异](GEMINI_REVIEW.md)，记录修复前后数据。开店、换人、换护送人、未割绳就回店、关页再开、同一收据重复进入各有断言。使用独立浏览器上下文，禁止清空用户已有存储。
