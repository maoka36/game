// Event rules adapted from Claude's faces trial. This clock is visual only.
// Capturing primitive IDs keeps the previous reading valid when the world mutates in place.
export function createMoods() {
  const active = new Map();
  let before, speaker, strain = 0;
  const talkers = new Set(['nora','maeve','baker','barkeep','fruiter','potter']);
  const get = who => active.get(who)?.face ?? (speaker && speaker===who ? 'smile' : 'calm');
  const show = (who, face, seconds) => active.set(who, {face, seconds});
  function observe(s) {
    const blade = s.forge.lastForgeSnapshot?.itemId;
    const now = {
      blade, repaired:s.bran.repaired, assigned:s.bran.assignedWeaponId,
      job:s.apprentice?.activeOrder?.id, receipts:s.receipts.length,
    };
    const previous = before;
    before = now;
    if (!previous) return;
    if (now.assigned && now.assigned !== previous.assigned) {
      strain = 0;
      show('bran',s.items[now.assigned]?.weight>18 ? 'grit':'grin',2.3);
    }
    if (s.location.area !== 'shop') return;
    if (now.repaired && !previous.repaired) {
      show('bran','grin',2.8);
      show('smith','smile',1.6);
    }
    if (now.job && now.job !== previous.job) show('finn','grin',2.1);
    if (blade && blade !== previous.blade && s.items[blade]?.formed) {
      active.delete('smith');
      active.delete('finn');
      if (s.items[blade].grade>=2) {
        show('smith','joy',2.2);
        show('finn','grin',1.3);
      } else if (s.items[blade].grade===1) show('smith','smile',1.6);
    }
    if (now.receipts>previous.receipts) {
      const sale=s.receipts.at(-1);
      if (sale.orderId && s.items[sale.itemId]?.owner==='sold:'+sale.buyerId && sale.ledgerId) {
        show('smith','smile',1.9);
        if (sale.buyerId==='lea') show('lea','joy',2.7);
      }
    }
  }
  function step(s,dt,paused) {
    if (paused) return;
    for (const [who,value] of active) if ((value.seconds-=dt)<=0) active.delete(who);
    if (s.bran.following && s.items[s.bran.assignedWeaponId]?.weight>18) {
      strain+=dt;
      if (strain>=9) { strain=0; show('bran','grit',1.6); }
    } else strain=0;
  }
  return {
    observe,step,
    greet(who) {
      if (who==='nora' || who==='maeve') show(who,'smile',who==='nora'?2.2:1.4);
    },
    miss() { show('smith','frown',1.9); show('finn','oh',1.1); },
    get,
    speaking(who) { speaker = talkers.has(who) ? who : undefined; },
    snapshot() {
      const faces = Object.fromEntries([...active].map(([k,v]) => [k,v.face]));
      if (speaker) faces[speaker] = get(speaker);
      return faces;
    },
  };
}
