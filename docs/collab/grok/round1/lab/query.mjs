#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { RESULTS } from './lib/paths.mjs';
import { START_STOCK, STAGE_UNLOCKS } from './lib/engine.mjs';
import { runX02, queryRecipes } from './x02.mjs';

function parseArgs(argv) {
  const q = { unlocks: STAGE_UNLOCKS.allPlayable, budget: Infinity, stock: null };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    const v = argv[i + 1];
    if (a === '--role') { q.role = v; i++; }
    else if (a === '--order') { q.order = v; i++; }
    else if (a === '--budget') { q.budget = Number(v); i++; }
    else if (a === '--unlocks') { q.unlocks = STAGE_UNLOCKS[v] || STAGE_UNLOCKS.allPlayable; i++; }
    else if (a === '--stock') {
      if (v === 'start') q.stock = START_STOCK;
      else if (v === 'unlimited') q.stock = null;
      i++;
    }
  }
  return q;
}

function loadRows() {
  const gz = `${RESULTS}/recipes.csv.gz`;
  if (!existsSync(gz)) runX02({ writeRecipes: true });
  const text = gunzipSync(readFileSync(gz)).toString('utf8').trim().split('\n');
  const cols = text[0].split(',');
  return text.slice(1).map((line) => {
    const cells = line.split(',');
    const row = {};
    cols.forEach((c, i) => {
      const v = cells[i];
      row[c] = v !== '' && !Number.isNaN(Number(v)) && c !== 'key' && !c.endsWith('_reason') ? Number(v) : v;
    });
    return row;
  });
}

const q = parseArgs(process.argv);
const rows = loadRows();
const pool = queryRecipes(rows, q);
const top = [...pool].sort((a, b) => a.cost - b.cost).slice(0, 8);
console.log(JSON.stringify({
  query: q,
  matched: pool.length,
  cheapest: top.map((r) => ({
    key: r.key, weight: r.weight, sharpness: r.sharpness, toughness: r.toughness, cost: r.cost,
    orderGold: q.order ? r[`${q.order}_gold`] : null,
  })),
  unsolved: pool.length === 0,
}, null, 2));
