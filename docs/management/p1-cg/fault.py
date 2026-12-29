"""Run from a disposable checkout of d847ecd with its locked dev dependencies.
Reuse the submitted fixture and four real crafting stages. Only the second test
injects a failed write. No browser profile or saved player data is used.
"""
from pathlib import Path
from subprocess import run
s=Path('capital/city-supply.test.mjs').read_text()
t=s[:s.index("describe(")]+s[s.index("  function setupShortage("):s.index("  test('triggers ONLY")]
t+="""
test("own sword after ready must not orphan the supplied sword",()=>{
 setupShortage({whIron:6,whSteel:4})
 const own="sw-starter-01"
 const {c,metrics}=forgeHand({iron:6,steel:4},"armorPiercer")
 const heavy=commitForgedSword({opId:"two-hand",metrics,technique:C.shapeOf(c,metrics),profileId:"armorPiercer",handleChoice:"wood"})
 expect(heavy.ok).toBe(true)
 expect(startMaevePatrolSupply().ok).toBe(true)
 const made=finishMaevePatrolSword(forgeHand({iron:8,steel:2}).c)
 expect(made.ok).toBe(true)
 const id=made.itemId
 expect(applyItemDestination(heavy.itemId,'equip:smith').ok).toBe(true)
 const deliver=k=>applyItemDestination(k,'deliver:order',{orderId:PATROL.orderId,slipKey:'smallGuildBatch',evalRes:evaluateCraftOrder(PATROL,getWorldState().items[k])})
 const first=deliver(own)
 loadWorldState()
 const st=getWorldState()
 const retry=deliver(id)
 console.log(JSON.stringify({first:first.ok,paid:first.paid,stage:patrolSupplyStage(st),owner:st.items[id].owner, retry:retry.reason}))
 expect(first.ok ? st.items[id].owner!=='reserved' : retry.ok).toBe(true)
})
test("second write fails after the supplied sword is paid",()=>{
 setupShortage()
 expect(startMaevePatrolSupply().ok).toBe(true)
 const {c}=forgeHand({iron:8,steel:2})
 const made=finishMaevePatrolSword(c)
 expect(made.ok).toBe(true)
 const id=made.itemId
 const read=()=>{const s=getWorldState();return [s.gold,s.items[id].owner,patrolSupplyStage(s),s.receipts.length]}
 const deliver=()=>applyItemDestination(id,'deliver:order',{orderId:PATROL.orderId,slipKey:'smallGuildBatch',evalRes:evaluateCraftOrder(PATROL,getWorldState().items[id])})
 const a=read(),real=store.setItem
 let n=0
 store.setItem=(k,v)=>{if(k===WORLD_STORAGE_KEY && ++n===2) throw new DOMException('test','QuotaExceededError');real(k,v)}
 const first=deliver(),b=read()
 store.setItem=real
 loadWorldState()
 const after=read(), retry=deliver()
 console.log(JSON.stringify({id,a,first:first.ok,writes:n,b,after,retry:retry.reason,end:read()}))
 expect(after).toEqual(first.ok ? b : a)
 expect(first.ok || retry.ok).toBe(true)
})
"""
target=Path("capital/review-maeve-fault.test.mjs")
with target.open('x',encoding='utf-8') as out:
 out.write(t)
try:
 run(['node_modules/.bin/vitest','run',str(target),'--maxWorkers=1'],check=True)
finally:target.unlink()
