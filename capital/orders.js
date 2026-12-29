// Honor what the smith carries first. A referral only suggests a tab and never accepts a ticket.
export function preferredOrder(s) {
  const guild = s.social.smallGuild;
  const active = s.forge.activeOrderSlip;
  if (active?.slipKey && s.forge.orderStates?.[active.orderId] !== 'settled') return active.slipKey;
  if (guild.depositActive?.status === 'held' && guild.depositUnlocked) return 'smallGuildDeposit';
  if (guild.bigGuildInvited && guild.bigGuildCoopAccepted && !guild.bigGuildCoopDone) return 'bigGuildCoop';
  if ((guild.patrolSupply?.state === 'forging' || guild.patrolSupply?.state === 'ready') && !guild.smallOrderDone) return 'smallGuildBatch';
  if (guild.smallOrderAccepted && !guild.smallOrderDone) return 'smallGuildBatch';
  return 'whiteFeather';
}
