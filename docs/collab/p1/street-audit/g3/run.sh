#!/usr/bin/env bash
# 分别在两个固定提交的 worktree 上跑 g3。不改游戏源码。
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
G3="$ROOT/docs/collab/p1/street-audit/g3"
OLD_SHA=90b05bb3f46b8607a6ca1fd75600937810ff02f9
NEW_SHA=815ede43137250de25d8a6c21568153b313ec3f4
OLD_WT="${G3_OLD_WT:-/tmp/g3-worktrees/old}"
NEW_WT="${G3_NEW_WT:-/tmp/g3-worktrees/new}"
SEED="${G3_SEED:-20261230}"

need_wt() {
  local path="$1" sha="$2"
  if [[ ! -d "$path" ]]; then
    git -C "$ROOT" worktree add --detach "$path" "$sha"
  fi
  local got
  got="$(git -C "$path" rev-parse HEAD)"
  if [[ "$got" != "$sha" ]]; then
    echo "worktree $path is $got, expected $sha" >&2
    exit 1
  fi
}

need_wt "$OLD_WT" "$OLD_SHA"
need_wt "$NEW_WT" "$NEW_SHA"

run_one() {
  local label="$1" wt="$2"
  mkdir -p "$G3/$label"
  node "$G3/scan.mjs" --root "$wt" --out "$G3/$label" --label "$label" --seed "$SEED"
  python3 "$G3/visual.py" --root "$wt" --out "$G3/$label" --label "$label"
}

run_one old "$OLD_WT"
run_one new "$NEW_WT"
echo "g3 done seed=$SEED"
