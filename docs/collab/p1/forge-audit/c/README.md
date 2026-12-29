# C · 手机触控实测

本地构建后的独立页。先跑最小触控检查，再跑三尺寸全工序。

```sh
npm ci && npm test && npm run build
python3 -m http.server 8765 --bind 127.0.0.1 --directory dist
python3 docs/collab/p1/forge-audit/c/touch-min.py http://127.0.0.1:8765/ --size 390x844
```

最小检查用真实 CDP 触摸：跳过开场、倒出铁水、铁砧轻点一下。记录触点、时钟和前后锤数。
