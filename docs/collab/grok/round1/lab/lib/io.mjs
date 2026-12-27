import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { RESULTS } from './paths.mjs';

export function ensureResults() {
  mkdirSync(RESULTS, { recursive: true });
}

export function writeText(name, text) {
  ensureResults();
  writeFileSync(`${RESULTS}/${name}`, text);
}

export function writeJson(name, obj) {
  writeText(name, `${JSON.stringify(obj, null, 2)}\n`);
}

export function csvEscape(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (/[",\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
  return s;
}

export function toCsv(rows, columns) {
  const cols = columns || (rows[0] ? Object.keys(rows[0]) : []);
  const lines = [cols.join(',')];
  for (const row of rows) {
    lines.push(cols.map((c) => csvEscape(row[c])).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function writeCsv(name, rows, columns) {
  writeText(name, toCsv(rows, columns));
}

export function writeCsvGz(name, rows, columns) {
  ensureResults();
  writeFileSync(`${RESULTS}/${name}`, gzipSync(Buffer.from(toCsv(rows, columns), 'utf8')));
}

export function readJson(name) {
  return JSON.parse(readFileSync(`${RESULTS}/${name}`, 'utf8'));
}

export function existsResult(name) {
  return existsSync(`${RESULTS}/${name}`);
}
