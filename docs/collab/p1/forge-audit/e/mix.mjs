// Full 43758 ten-slot mix recheck. Run from repo root:
//   node docs/collab/p1/forge-audit/e/mix.mjs
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BRAN_FIRST_ORDER,
  GRIPS,
  HANDLES,
  MAX_LOSS,
  MIX_COUNT,
  REAL_ORDERS,
  branClientStock,
  chapter1CityStock,
  countsKey,
  deliveryOf,
  finishedItem,
  fitsStock,
  metricsOf,
  previewItem,
  visitMixes,
} from './lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const cityStock = chapter1CityStock();
const branStock = branClientStock();
const TRIM_SAMPLES = [0, 0.4, MAX_LOSS];

function emptyBucket() {
  return {
    previewOk: 0,
    finish0Ok: 0,
    finish04Ok: 0,
    finishMaxOk: 0,
    previewReasons: {},
    finish0Reasons: {},
    cityPreviewOk: 0,
    cityFinish0Ok: 0,
    branPreviewOk: 0,
  };
}

const census = {};
for (const order of REAL_ORDERS) {
  census[order.slipKey] = {};
  for (const g of GRIPS) {
    census[order.slipKey][g.key] = {};
    for (const handle of HANDLES) census[order.slipKey][g.key][handle] = emptyBucket();
  }
}

const mismatches = {
  previewVsFinish0: [],
  previewOkFinishMaxFail: [],
  previewOkFinish04Fail: [],
  previewFailFinish04Pass: [],
  previewFailFinishMaxPass: [],
  wrongSwordType: [],
  alloyVsPure: [],
  nearMin: [],
  cityVsTheory: [],
};
const mismatchCounts = {
  previewVsFinish0: 0,
  previewOkFinishMaxFail: 0,
  previewOkFinish04Fail: 0,
  previewFailFinish04Pass: 0,
  previewFailFinishMaxPass: 0,
  wrongSwordType: 0,
  alloyVsPure: 0,
  nearMinPreviewOkTrimFail: 0,
  theoryOkCityCannotForge: 0,
};
const nearMinByOrder = {};

function keep(list, item, cap = 8) {
  if (list.length < cap) list.push(item);
}

function bump(map, reason) {
  map[reason] = (map[reason] || 0) + 1;
}

function materialsWouldPass(order, metrics, handle) {
  const grip = order.grip || 'one';
  return deliveryOf(order, previewItem({ metrics, grip, handle })).eligible;
}

let checked = 0;
const ironSteelOnly = { mixes: 0, cityFits: 0 };
const theoryMatchingGripTrim0 = {};
const cityMatchingGripTrim0 = {};
for (const order of REAL_ORDERS) {
  theoryMatchingGripTrim0[order.slipKey] = 0;
  cityMatchingGripTrim0[order.slipKey] = 0;
}

checked = visitMixes((slots) => {
  const metrics = metricsOf(slots);
  const cityFits = fitsStock(cityStock, metrics.counts);
  const branFits = fitsStock(branStock, metrics.counts);
  const onlyIronSteel = Object.keys(metrics.counts).every((id) => id === 'iron' || id === 'steel');
  if (onlyIronSteel) {
    ironSteelOnly.mixes += 1;
    if (cityFits) ironSteelOnly.cityFits += 1;
  }

  for (const order of REAL_ORDERS) {
    const matchingGrip = order.grip || 'one';
    const matchingPreview = deliveryOf(order, previewItem({
      metrics, grip: matchingGrip, handle: order.preferredHandle || 'leather',
    }));
    if (matchingPreview.eligible) {
      theoryMatchingGripTrim0[order.slipKey] += 1;
      if (cityFits) cityMatchingGripTrim0[order.slipKey] += 1;
      if (!cityFits && order.slipKey !== 'branFirst') {
        mismatchCounts.theoryOkCityCannotForge += 1;
        keep(mismatches.cityVsTheory, {
          order: order.slipKey,
          counts: metrics.counts,
          weight: metrics.weight,
          pureSteel: metrics.pureSteel,
          steelEquiv: metrics.steelEquiv,
          cityStock,
        });
      }
    }

    const alloyOrder = order.acceptAlloySteelEquiv === false && (order.minSteel || 0) > 0;
    if (alloyOrder && metrics.pureSteel < order.minSteel && metrics.steelEquiv >= order.minSteel) {
      const weightOk = (!order.minWeight || metrics.weight >= order.minWeight)
        && (!order.maxWeight || metrics.weight <= order.maxWeight);
      if (weightOk) {
        mismatchCounts.alloyVsPure += 1;
        keep(mismatches.alloyVsPure, {
          order: order.slipKey,
          counts: metrics.counts,
          weight: metrics.weight,
          pureSteel: metrics.pureSteel,
          steelEquiv: metrics.steelEquiv,
          matchingGripPreview: matchingPreview,
        });
      }
    }

    for (const g of GRIPS) {
      for (const handle of HANDLES) {
        const bucket = census[order.slipKey][g.key][handle];
        const preview = deliveryOf(order, previewItem({ metrics, grip: g.grip, handle }));
        bump(bucket.previewReasons, preview.reason);
        if (preview.eligible) bucket.previewOk += 1;
        if (preview.eligible && cityFits) bucket.cityPreviewOk += 1;
        if (preview.eligible && branFits && order.slipKey === 'branFirst') bucket.branPreviewOk += 1;

        const finishes = {};
        for (const trim of TRIM_SAMPLES) {
          const profileId = g.key === 'two' ? 'armorPiercer' : 'light';
          const { item } = finishedItem({
            metrics, profileId, grip: g.grip, handle, trimmedScrap: trim,
          });
          finishes[trim] = { item, verdict: deliveryOf(order, item) };
        }
        const f0 = finishes[0];
        const f04 = finishes[0.4];
        const fMax = finishes[MAX_LOSS];
        bump(bucket.finish0Reasons, f0.verdict.reason);
        if (f0.verdict.eligible) bucket.finish0Ok += 1;
        if (f04.verdict.eligible) bucket.finish04Ok += 1;
        if (fMax.verdict.eligible) bucket.finishMaxOk += 1;
        if (f0.verdict.eligible && cityFits) bucket.cityFinish0Ok += 1;

        if (preview.eligible !== f0.verdict.eligible || preview.reason !== f0.verdict.reason) {
          mismatchCounts.previewVsFinish0 += 1;
          keep(mismatches.previewVsFinish0, {
            order: order.slipKey, grip: g.key, handle, counts: metrics.counts,
            previewWeight: metrics.weight, finishedWeight: f0.item.weight,
            preview, finished: f0.verdict,
          });
        }
        if (preview.eligible && !f04.verdict.eligible) {
          mismatchCounts.previewOkFinish04Fail += 1;
          keep(mismatches.previewOkFinish04Fail, {
            order: order.slipKey, grip: g.key, handle, counts: metrics.counts,
            billet: metrics.weight, finished: f04.item.weight,
            minWeight: order.minWeight || 0, preview, finishedVerdict: f04.verdict,
          });
        }
        if (preview.eligible && !fMax.verdict.eligible) {
          mismatchCounts.previewOkFinishMaxFail += 1;
          keep(mismatches.previewOkFinishMaxFail, {
            order: order.slipKey, grip: g.key, handle, counts: metrics.counts,
            billet: metrics.weight, finished: fMax.item.weight,
            minWeight: order.minWeight || 0, preview, finishedVerdict: fMax.verdict,
          });
        }
        if (!preview.eligible && f04.verdict.eligible) {
          mismatchCounts.previewFailFinish04Pass += 1;
          keep(mismatches.previewFailFinish04Pass, {
            order: order.slipKey, grip: g.key, handle, counts: metrics.counts,
            billet: metrics.weight, finished: f04.item.weight,
            maxWeight: order.maxWeight, preview, finishedVerdict: f04.verdict,
          });
        }
        if (!preview.eligible && fMax.verdict.eligible) {
          mismatchCounts.previewFailFinishMaxPass += 1;
          keep(mismatches.previewFailFinishMaxPass, {
            order: order.slipKey, grip: g.key, handle, counts: metrics.counts,
            billet: metrics.weight, finished: fMax.item.weight,
            maxWeight: order.maxWeight, preview, finishedVerdict: fMax.verdict,
          });
        }

        if (order.minWeight && metrics.weight >= order.minWeight && metrics.weight < order.minWeight + MAX_LOSS) {
          if (preview.eligible && (!f04.verdict.eligible || !fMax.verdict.eligible)) {
            mismatchCounts.nearMinPreviewOkTrimFail += 1;
            const sample = {
              order: order.slipKey, grip: g.key, handle, counts: metrics.counts,
              billet: metrics.weight, minWeight: order.minWeight,
              preview, trim04: f04.verdict, trimMax: fMax.verdict,
              finished04: f04.item.weight, finishedMax: fMax.item.weight,
            };
            if (!nearMinByOrder[order.slipKey]) nearMinByOrder[order.slipKey] = sample;
            keep(mismatches.nearMin, sample);
          }
        }
      }
    }

    if (order.grip && matchingPreview.eligible) {
      const wrongGrip = order.grip === 'one' ? 'two' : 'one';
      const wrong = deliveryOf(order, previewItem({
        metrics, grip: wrongGrip, handle: order.preferredHandle || 'leather',
      }));
      if (!wrong.eligible && (wrong.reason === 'needOneHand' || wrong.reason === 'needTwoHand')) {
        mismatchCounts.wrongSwordType += 1;
        keep(mismatches.wrongSwordType, {
          order: order.slipKey, counts: metrics.counts, weight: metrics.weight,
          matchingGrip, wrongGrip, matching: matchingPreview, wrong,
        });
      }
    }
  }
});

assert.equal(checked, MIX_COUNT);

const compactCensus = {};
for (const order of REAL_ORDERS) {
  compactCensus[order.slipKey] = {};
  for (const g of GRIPS) {
    compactCensus[order.slipKey][g.key] = {};
    for (const handle of HANDLES) {
      const b = census[order.slipKey][g.key][handle];
      compactCensus[order.slipKey][g.key][handle] = {
        previewOk: b.previewOk,
        finish0Ok: b.finish0Ok,
        finish04Ok: b.finish04Ok,
        finishMaxOk: b.finishMaxOk,
        cityPreviewOk: b.cityPreviewOk,
        cityFinish0Ok: b.cityFinish0Ok,
        branPreviewOk: b.branPreviewOk,
        previewReasons: b.previewReasons,
        finish0Reasons: b.finish0Reasons,
      };
    }
  }
}

const out = {
  group: 'E',
  kind: 'full-mix',
  checked,
  maxLoss: MAX_LOSS,
  cityStock,
  branStock,
  ironSteelOnly,
  theoryMatchingGripTrim0,
  cityMatchingGripTrim0,
  mismatchCounts,
  census: compactCensus,
  mismatches,
  nearMinByOrder,
  notes: [
    'theoryMatchingGripTrim0 counts formula+matching grip+preferred handle+untrimmed finish; it is not chapter-1 obtainable.',
    'cityMatchingGripTrim0 uses new-save iron 18 / steel 4 only.',
    'branFirst city stock is irrelevant; branStock is client-supplied iron 4 / steel 6.',
    'Wild loot, windmill, mine, river inn, and later purchases are outside guaranteed chapter-1 city stock.',
  ],
};

writeFileSync(join(here, 'mix-result.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify({
  checked,
  mismatchCounts,
  theoryMatchingGripTrim0,
  cityMatchingGripTrim0,
  ironSteelOnly,
  sampleWrongType: mismatches.wrongSwordType.slice(0, 2),
  sampleNearMin: nearMinByOrder,
  previewFailFinishMaxPass: mismatchCounts.previewFailFinishMaxPass,
  sampleAlloy: mismatches.alloyVsPure.slice(0, 2),
  sampleCity: mismatches.cityVsTheory.slice(0, 2),
}, null, 2));
