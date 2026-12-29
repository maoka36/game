import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { canonical } from './cli.mjs';
import { sha256Text } from './hash.mjs';

export function cacheKey(fields) {
  const key = {
    codeHash: fields.codeHash,
    rulesHash: fields.rulesHash,
    baseline: fields.baseline,
    group: fields.group,
    sampleSize: fields.sampleSize,
    seed: fields.seed,
    strategyVersion: fields.strategyVersion,
    strategyParams: fields.strategyParams ?? {},
    mode: fields.mode,
  };
  const keyText = canonical(key);
  return { key, keyText, keyHash: sha256Text(keyText) };
}

function cachePath(cacheDir, keyHash) {
  return join(cacheDir, `${keyHash}.json`);
}

function latestPath(cacheDir, group, mode) {
  return join(cacheDir, `latest-${group}-${mode}.json`);
}

export function readCache(cacheDir, keyInfo) {
  const path = cachePath(cacheDir, keyInfo.keyHash);
  if (!existsSync(path)) return { status: 'miss' };
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return { status: 'corrupt', reason: 'invalid_json', path };
  }
  if (!parsed || typeof parsed !== 'object') return { status: 'corrupt', reason: 'not_object', path };
  const { checksum, ...rest } = parsed;
  const expect = sha256Text(canonical(rest));
  if (checksum !== expect) return { status: 'corrupt', reason: 'checksum', path };
  if (parsed.keyHash !== keyInfo.keyHash) return { status: 'stale', reason: 'keyHash', path };
  if (canonical(parsed.key) !== keyInfo.keyText) return { status: 'stale', reason: 'key_fields', path };
  if (parsed.exitStatus !== 0) return { status: 'abnormal', reason: 'cached_exit', path };
  const result = parsed.result;
  if (!result || result.group !== keyInfo.key.group || Number(result.seed) !== Number(keyInfo.key.seed)) {
    return { status: 'stale', reason: 'result_identity', path };
  }
  if (typeof result.passed !== 'boolean') return { status: 'corrupt', reason: 'passed_missing', path };
  return { status: 'hit', path, artifact: parsed };
}

export function inspectLatest(cacheDir, group, mode, keyInfo) {
  const path = latestPath(cacheDir, group, mode);
  if (!existsSync(path)) return { status: 'none' };
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return { status: 'corrupt', reason: 'latest_invalid_json', path };
  }
  if (parsed.keyHash === keyInfo.keyHash) return { status: 'same', path };
  return { status: 'other', path, latest: parsed };
}

export function writeCache(cacheDir, keyInfo, result, exitStatus) {
  mkdirSync(cacheDir, { recursive: true });
  const body = {
    key: keyInfo.key,
    keyHash: keyInfo.keyHash,
    exitStatus,
    result,
  };
  const artifact = { ...body, checksum: sha256Text(canonical(body)) };
  writeFileSync(cachePath(cacheDir, keyInfo.keyHash), `${JSON.stringify(artifact, null, 2)}\n`);
  writeFileSync(latestPath(cacheDir, keyInfo.key.group, keyInfo.key.mode), `${JSON.stringify({
    keyHash: keyInfo.keyHash,
    seed: keyInfo.key.seed,
    group: keyInfo.key.group,
    mode: keyInfo.key.mode,
  }, null, 2)}\n`);
  return artifact;
}
