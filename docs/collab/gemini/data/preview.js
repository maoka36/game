// Shared Feather Order loader & renderPreview(order, item, result) contract.
// IMPORTANT: Does NOT duplicate a pricing formula — uses `result` passed in
// (driven by feather.json `expected` now, drop-in replaceable with Claude's evaluate()).

export const REASON_COPY = {
  ok: {
    title: '符合白羽单要求，可以当场交剑',
    short: '达标可交',
    leaLine: '“单手一抽就出鞘，分量刚刚好！”',
    feelClass: 'feel-ok',
    feelLabel: '单手轻快',
  },
  tooHeavy: {
    title: '太重了：超过单手拔剑上限（≤ 12）',
    short: '超重拒收',
    leaLine: '“左手要拉缰绳，这把单手抡不动，留给布兰吧。”',
    feelClass: 'feel-bad',
    feelLabel: '双手才举得动',
  },
  unformed: {
    title: '形状未成：贴合度不足 65%，需继续修形后再交货',
    short: '形状未成',
    leaLine: '“分量够轻，但这把剑坯还没敲成形呢，回铁砧再修修轮廓吧！”',
    feelClass: 'feel-warn',
    feelLabel: '剑坯未成形',
  },
  needSteel: {
    title: '精钢不足：至少需要 2 份精钢才扛得住护运',
    short: '精钢不足',
    leaLine: '“钢量不够，桥上砍狼和割粗绳容易卷刃。”',
    feelClass: 'feel-warn',
    feelLabel: '刃口偏软',
  },
  wrongKind: {
    title: '种类不符：莉雅要的是单手剑，不是防具',
    short: '种类不符',
    leaLine: '“头盔我戴着遮帽羽，这单只收单手剑哦。”',
    feelClass: 'feel-bad',
    feelLabel: '非单手剑',
  },
  worn: {
    title: '不可交付：这把剑正由队员穿戴中',
    short: '队员穿戴中',
    leaLine: '“这是你们小队正在用的武器，先卸下再谈生意。”',
    feelClass: 'feel-warn',
    feelLabel: '已穿戴锁定',
  },
  reserved: {
    title: '不可交付：已为另一位客人预留',
    short: '已为他客预留',
    leaLine: '“已经挂了预留牌的货，可不能一剑两卖。”',
    feelClass: 'feel-warn',
    feelLabel: '已预留锁定',
  },
  sold: {
    title: '不可交付：此剑已售出，仅保留交易记录',
    short: '已售仅留档',
    leaLine: '“这把已经交给我啦，账本上只留收据，不能再卖一次。”',
    feelClass: 'feel-bad',
    feelLabel: '已售不可复交',
  },
};

export const STATUS_LABELS = {
  free: { text: '闲置可用', cls: 'st-free' },
  worn: { text: '已穿戴', cls: 'st-worn' },
  reserved: { text: '已预留', cls: 'st-reserved' },
  sold: { text: '已售出', cls: 'st-sold' },
};

export const KIND_LABELS = {
  sword: '单手剑',
  helmet: '头盔',
  armor: '胸甲',
};

export const HANDLE_LABELS = {
  wood: '木柄',
  leather: '皮缠柄',
  null: '无剑柄',
};

export const GRADE_META = [
  { tier: '凡品', name: '旧炉', badge: 'grade-0' },
  { tier: '良品', name: '初羽', badge: 'grade-1' },
  { tier: '精品', name: '归燕', badge: 'grade-2' },
  { tier: '神品', name: '长风', badge: 'grade-3' },
  { tier: '传说', name: '朝钟', badge: 'grade-4' },
];

export async function loadFeatherFixture(url = '../feather.json') {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`样例文件读取失败（HTTP ${res.status}）`);
  }
  const data = await res.json();
  if (!data || !data.order || !Array.isArray(data.cases)) {
    throw new Error('样例数据结构无效');
  }
  return data;
}

/**
 * Pure presentation mapper for `renderPreview(order, item, result)`.
 * Never calculates gold totals itself; strictly displays `result` from fixture `expected`
 * or an external evaluator (e.g. Claude's evaluate(order, item)).
 */
export function buildPreviewModel(order, item, result) {
  const safeOrder = order || { kind: 'sword', maxWeight: 12, minSteel: 2, preferredHandle: 'leather', baseGold: 126, tipGold: 12 };
  const safeItem = item || {};
  const safeResult = result || { eligible: false, reason: 'wrongKind', base: 0, tip: 0, total: 0 };

  const statusInfo = STATUS_LABELS[safeItem.status] || { text: '未知状态', cls: 'st-sold' };
  const kindLabel = KIND_LABELS[safeItem.kind] || String(safeItem.kind || '未知');
  const handleLabel = safeItem.handle ? (HANDLE_LABELS[safeItem.handle] || safeItem.handle) : '无';

  const statusOk = safeItem.status === 'free';
  const kindOk = safeItem.kind === safeOrder.kind;
  const weightOk = typeof safeItem.weight === 'number' && safeItem.weight <= safeOrder.maxWeight;
  const steelOk = typeof safeItem.steel === 'number' && safeItem.steel >= safeOrder.minSteel;
  const handleMatched = safeItem.handle === safeOrder.preferredHandle;

  const reasonInfo = REASON_COPY[safeResult.reason] || {
    title: `暂不可交（${safeResult.reason || '未知原因'}）`,
    short: '不可交付',
    leaLine: '“这件不太合适，换一把看看吧。”',
    feelClass: 'feel-bad',
    feelLabel: '未匹配',
  };

  let leaLine = reasonInfo.leaLine;
  if (safeResult.eligible && safeResult.tip > 0) {
    leaLine = '“皮缠柄防滑又顺手，单手拔剑正好，另加 12 金小费！”';
  } else if (safeResult.eligible) {
    leaLine = '“分量和钢量都合格！木柄也能先用，按基础货款 126 金结。”';
  }

  return {
    order: safeOrder,
    item: safeItem,
    result: safeResult,
    checks: [
      {
        key: 'status',
        label: '物品状态',
        value: statusInfo.text,
        state: statusOk ? 'pass' : 'fail',
      },
      {
        key: 'kind',
        label: '装备种类',
        value: `${kindLabel}${kindOk ? '' : ' ≠ 剑'}`,
        state: kindOk ? 'pass' : 'fail',
      },
      {
        key: 'weight',
        label: `成品重量 (≤${safeOrder.maxWeight})`,
        value: `${safeItem.weight ?? '-'} ${weightOk ? '合格' : '超重'}`,
        state: weightOk ? 'pass' : 'fail',
      },
      {
        key: 'steel',
        label: `精钢含量 (≥${safeOrder.minSteel})`,
        value: `${safeItem.steel ?? '-'} 份${steelOk ? '达标' : '不足'}`,
        state: steelOk ? 'pass' : 'fail',
      },
    ],
    handleLabel,
    handleMatched,
    verdictTitle: safeResult.eligible
      ? (safeResult.tip > 0 ? '完全合意 · 基础货款 + 偏好小费' : '硬条件合格 · 按基础货款交付')
      : reasonInfo.title,
    verdictSub: safeResult.eligible
      ? (safeResult.tip > 0
        ? `手柄：${handleLabel}（触发 +${safeResult.tip} 金小费）`
        : `手柄：${handleLabel}（未加皮缠柄，仍可按基础款交付）`)
      : '保留原物品，不会扣料或发钱（试玩模拟）',
    leaLine,
    feelClass: reasonInfo.feelClass,
    feelLabel: safeResult.eligible && safeResult.tip > 0 ? '单手绝佳' : reasonInfo.feelLabel,
    quoteTotal: Number(safeResult.total) || 0,
    quoteBase: Number(safeResult.base) || 0,
    quoteTip: Number(safeResult.tip) || 0,
  };
}

/**
 * Renders the preview feedback DOM for a given (order, item, result).
 * Exposed publicly so Claude's evaluate(order, item) can plug in directly.
 */
export function renderPreview(order, item, result, mountEl = null) {
  const model = buildPreviewModel(order, item, result);
  const target = mountEl || (typeof document !== 'undefined' ? document.getElementById('feather-preview-mount') : null);

  if (target) {
    target.innerHTML = `
      <div class="check-grid" role="list" aria-label="验收条件核对">
        ${model.checks.map((c) => `
          <div class="check-cell ${c.state}" role="listitem" data-check="${c.key}">
            <span>${c.label}</span>
            <b>${c.value}</b>
          </div>
        `).join('')}
      </div>
      <div class="verdict-bar ${model.result.eligible ? 'ok' : 'no'}" data-eligible="${model.result.eligible ? 'true' : 'false'}" data-reason="${model.result.reason}">
        <div class="verdict-msg">
          <strong>${model.verdictTitle}</strong>
          <small>${model.verdictSub}</small>
        </div>
        <div class="quote-box" aria-label="模拟报价">
          <span class="total">${model.quoteTotal} 金</span>
          <span class="split">${
            model.result.eligible
              ? (model.quoteTip > 0 ? `基 ${model.quoteBase} + 费 ${model.quoteTip}` : `基础款 ${model.quoteBase}`)
              : '不可交付 · 0 金'
          }</span>
        </div>
      </div>
    `;
  }

  return model;
}
