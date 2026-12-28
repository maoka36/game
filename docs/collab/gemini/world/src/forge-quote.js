// Display only. The transaction and order rules still own actual payment.
import { HANDLE_LABELS } from '../../data/preview.js';

export function handleCaption(order, handle) {
  const name = HANDLE_LABELS[handle];
  if (!order || !order.tipGold) return name;
  return handle === order.preferredHandle ? `${name}（小费 +${order.tipGold} 金）` : name;
}

// Compare the full price with the billet's value, even if the client paid a deposit.
// An ineligible or practice-only preview never promises cash.
export function orderQuote(order, evaluation, materialCost, deposit, available = true) {
  if (!order || !evaluation?.eligible || !available) return null;
  const total = evaluation.total;
  const paid = order.depositGold && deposit?.status === 'held' && deposit.orderId === order.orderId
    ? Number(deposit.amount) || 0 : 0;
  const remaining = Math.max(0, total - paid);
  const gap = Math.round((total - materialCost) * 100) / 100;
  return {
    total, paid, remaining, gap,
    comparison: gap === 0 ? '刚好抵料值' : `${gap < 0 ? '低于' : '高出'}料值 ${Math.abs(gap)} 金`,
    depositText: paid ? `已收订金 ${paid} 金，交件收余款 ${remaining} 金` : '',
  };
}
