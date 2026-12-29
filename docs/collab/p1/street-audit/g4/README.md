# G4 低帧、转屏、旧存档

固定提交，用 worktree 检出，不要改游戏源码。

```bash
git worktree add /tmp/street-old 90b05bb3f46b8607a6ca1fd75600937810ff02f9
git worktree add /tmp/street-new 815ede43137250de25d8a6c21568153b313ec3f4
```

种子一律 `20261230`。旧版结果在 `old/`，新版结果在 `new/`。

## 原测试

```bash
cd /tmp/street-old && npm ci && npm test
cd /tmp/street-new && npm ci && npm test
```

## 几何与随机反例

vitest 只收集仓库内测试文件，所以在对应 worktree 里做符号链接：

```bash
G4=/agent/repos/game/docs/collab/p1/street-audit/g4
ln -sfn "$G4" /tmp/street-old/g4-audit
ln -sfn "$G4" /tmp/street-new/g4-audit

cd /tmp/street-old && AUDIT_ROOT=/tmp/street-old AUDIT_OUT=$G4/old AUDIT_VERSION=old AUDIT_SEED=20261230 npx vitest run g4-audit/g4-audit.test.mjs

cd /tmp/street-new && AUDIT_ROOT=/tmp/street-new AUDIT_OUT=$G4/new AUDIT_VERSION=new AUDIT_SEED=20261230 npx vitest run g4-audit/g4-audit.test.mjs

cd /tmp/street-new && OLD_ROOT=/tmp/street-old NEW_ROOT=/tmp/street-new OUT_OLD=$G4/old OUT_NEW=$G4/new AUDIT_SEED=20261230 npx vitest run g4-audit/g4-overlap.test.mjs
```

## 浏览器

需要本机 Chrome。先分别启动两个版本：

```bash
cd /tmp/street-old && npx vite --host 127.0.0.1 --port 5173 --strictPort
cd /tmp/street-new && npx vite --host 127.0.0.1 --port 5174 --strictPort
```

```bash
node docs/collab/p1/street-audit/g4/browser.mjs --url http://127.0.0.1:5173/capital/ --out docs/collab/p1/street-audit/g4/old --version old --seed 20261230
node docs/collab/p1/street-audit/g4/browser.mjs --url http://127.0.0.1:5174/capital/ --out docs/collab/p1/street-audit/g4/new --version new --seed 20261230
```

`browser.mjs` 通过 `/tmp/g4-browser` 的 `puppeteer-core` 调用 `/usr/local/bin/google-chrome`。三尺寸：320×568、390×844、844×390。

结论先看各版 `REPORT.md`。能卡住玩家的坐标写在最前面。
