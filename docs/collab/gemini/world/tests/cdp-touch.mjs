// Real CDP Touch & Pointer Driver (`Input.dispatchTouchEvent`) for World Exploration E2E checks.
// Uses isolated temporary Chrome user-data-dir so existing user storage is NEVER touched or wiped.
// Never uses synthetic DOM `.click()` for touch verification — computes real viewport coordinates and dispatches touchStart/touchMove/touchEnd/touchCancel!

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir, platform } from 'node:os';
import { join, dirname } from 'node:path';

export const CHROME_BIN = process.env.CHROME_BIN || (
  platform() === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : 'google-chrome'
);

export const HOST_ENV = `${platform()}/${process.arch} Node ${process.version}`;

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function launchTouchBrowser(port = 9260) {
  const userDataDir = mkdtempSync(join(tmpdir(), 'gemini-world-cdp-'));
  const proc = spawn(CHROME_BIN, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let wsUrl = null;
  const deadline = Date.now() + 14000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
      }
    } catch {}
    await sleep(140);
  }
  if (!wsUrl) {
    proc.kill('SIGKILL');
    rmSync(userDataDir, { recursive: true, force: true });
    throw new Error(`Could not launch Chrome CDP on port ${port}`);
  }

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const consoleErrors = [];
  const pageErrors = [];

  ws.addEventListener('message', (evt) => {
    const msg = JSON.parse(String(evt.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(`${msg.error.code}: ${msg.error.message}`));
      else resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      pageErrors.push(msg.params?.exceptionDetails?.text || 'Uncaught exception');
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
      consoleErrors.push((msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' '));
    }
  });

  function send(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  async function setViewport(width, height, dpr = 2) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: dpr,
      mobile: width <= 500,
    });
  }

  async function goto(url) {
    let cleanup = null;
    const loaded = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup?.();
        reject(new Error(`[URL_TIMEOUT] Timed out waiting for load: ${url}`));
      }, 18000);
      const onMsg = (evt) => {
        const msg = JSON.parse(String(evt.data));
        if (msg.method === 'Page.loadEventFired') {
          cleanup?.();
          resolve();
        }
      };
      const onClose = () => {
        cleanup?.();
        reject(new Error(`[CDP_DISCONNECTED] WebSocket closed while loading: ${url}`));
      };
      cleanup = () => {
        clearTimeout(timer);
        ws.removeEventListener('message', onMsg);
        ws.removeEventListener('close', onClose);
      };
      ws.addEventListener('message', onMsg);
      ws.addEventListener('close', onClose);
    });
    const nav = await send('Page.navigate', { url });
    if (nav?.errorText) {
      cleanup?.();
      throw new Error(`[URL_UNREACHABLE] Failed to navigate to ${url}: ${nav.errorText}`);
    }
    await loaded;
    await sleep(320);
  }

  async function evalJS(expression) {
    const res = await send('Runtime.evaluate', {
      expression: `(async () => { return (${expression}); })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`JS error: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`);
    }
    return res.result?.value;
  }

  /** Real viewport-coordinate tap using CDP Input.dispatchTouchEvent + hit-test verification! */
  async function tapSelector(selector) {
    const box = await evalJS(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const hit = document.elementFromPoint(cx, cy);
      const hitOk = !!(hit && (hit === el || el.contains(hit) || hit.contains(el)));
      return { cx, cy, w: r.width, h: r.height, disabled: !!el.disabled, hitOk };
    })()`);
    if (!box) {
      const appErr = [...pageErrors, ...consoleErrors][0];
      if (appErr) {
        throw new Error(`[APP_ERROR] Element not found for tap (${selector}) with app error: ${appErr}`);
      }
      throw new Error(`[ELEMENT_MISSING] Element not found for tap: ${selector}`);
    }
    if (!box.hitOk) throw new Error(`Element obscured at (${box.cx.toFixed(1)},${box.cy.toFixed(1)}): ${selector}`);
    await send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: Math.round(box.cx), y: Math.round(box.cy), id: 1 }],
    });
    await sleep(45);
    await send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    await sleep(140);
    return box;
  }

  /** Real touchStart -> touchMove -> hold -> touchEnd (or touchCancel) joystick drag! */
  async function touchDrag(x0, y0, x1, y1, holdMs = 300, cancel = false) {
    await send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: Math.round(x0), y: Math.round(y0), id: 1 }],
    });
    await sleep(30);
    await send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: Math.round(x1), y: Math.round(y1), id: 1 }],
    });
    await sleep(holdMs);
    await send('Input.dispatchTouchEvent', {
      type: cancel ? 'touchCancel' : 'touchEnd',
      touchPoints: [],
    });
    await sleep(60);
  }

  /** Steer via real continuous CDP touchMove until reaching target (tx, ty) within tol, recording trace! */
  async function walkByTouchTo(tx, ty, opts = {}) {
    const { tol = 24, maxMs = 15000, originX = 195, originY = 460, radius = 48, trace = null, label = '', stopOnAreaChange = false } = opts;
    const t0 = Date.now();
    const startSnap = await evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    const startArea = startSnap.area;
    await send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: originX, y: originY, id: 1 }],
    });

    let reached = false;
    let lastPos = startSnap;
    try {
      while (Date.now() - t0 < maxMs) {
        const snap = await evalJS(`window.__WORLD_TEST__.getSnapshot()`);
        lastPos = snap;
        if (stopOnAreaChange && snap.area !== startArea) {
          reached = true;
          if (trace) trace.push({ tMs: Date.now() - t0, label, area: snap.area, x: snap.x, y: snap.y, dist: 0, nearby: snap.nearby?.id || null });
          break;
        }
        const dx = tx - snap.x;
        const dy = ty - snap.y;
        const dist = Math.hypot(dx, dy);
        if (trace) {
          trace.push({ tMs: Date.now() - t0, label, area: snap.area, x: snap.x, y: snap.y, dist: Math.round(dist), nearby: snap.nearby?.id || null });
        }
        if (dist <= tol) {
          reached = true;
          break;
        }
        const mx = Math.round(originX + (dx / dist) * radius);
        const my = Math.round(originY + (dy / dist) * radius);
        await send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: mx, y: my, id: 1 }],
        });
        await sleep(85);
      }
    } finally {
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(70);
    }
    if (!reached) {
      throw new Error(`Touch walk timeout toward ${label || `(${tx},${ty})`}: stopped at (${lastPos?.x},${lastPos?.y}) in ${lastPos?.area}`);
    }
    return lastPos;
  }

  async function screenshot(outPath) {
    mkdirSync(dirname(outPath), { recursive: true });
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(outPath, Buffer.from(data, 'base64'));
  }

  async function close() {
    try { ws.close(); } catch {}
    proc.kill('SIGTERM');
    await sleep(180);
    try { proc.kill('SIGKILL'); } catch {}
    rmSync(userDataDir, { recursive: true, force: true });
  }

  return {
    send,
    setViewport,
    goto,
    evalJS,
    tapSelector,
    touchDrag,
    walkByTouchTo,
    screenshot,
    close,
    getErrors: () => ({ consoleErrors: [...consoleErrors], pageErrors: [...pageErrors] }),
  };
}
