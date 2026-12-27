// Reusable zero-dependency Chrome DevTools Protocol (CDP) helper using Node 24 built-in fetch + WebSocket.
// Launches local Google Chrome in headless mode, drives real pointer/click interactions, checks console/layout, and saves PNG screenshots.

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';

export const CHROME_BIN = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export async function launchBrowser(port = 9239) {
  const userDataDir = mkdtempSync(join(tmpdir(), 'gemini-cdp-'));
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
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) {
          wsUrl = page.webSocketDebuggerUrl;
          break;
        }
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }

  if (!wsUrl) {
    proc.kill('SIGKILL');
    rmSync(userDataDir, { recursive: true, force: true });
    throw new Error('Failed to connect to headless Chrome CDP endpoint');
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
      const text = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
      consoleErrors.push(text);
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
  await send('DOM.enable');

  async function setViewport(width, height, dpr = 2) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: dpr,
      mobile: width <= 500,
    });
  }

  async function goto(url) {
    const loaded = new Promise((resolve) => {
      const handler = (evt) => {
        const msg = JSON.parse(String(evt.data));
        if (msg.method === 'Page.loadEventFired') {
          ws.removeEventListener('message', handler);
          resolve();
        }
      };
      ws.addEventListener('message', handler);
    });
    await send('Page.navigate', { url });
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

  async function click(selector) {
    const ok = await evalJS(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return { found: false };
      el.scrollIntoView({ block: 'center', inline: 'center' });
      el.click();
      return { found: true, disabled: !!el.disabled };
    })()`);
    if (!ok.found) throw new Error(`Element not found: ${selector}`);
    await sleep(160);
    return ok;
  }

  async function screenshot(outPath) {
    mkdirSync(dirname(outPath), { recursive: true });
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(outPath, Buffer.from(data, 'base64'));
  }

  async function close() {
    try { ws.close(); } catch {}
    proc.kill('SIGTERM');
    await sleep(200);
    try { proc.kill('SIGKILL'); } catch {}
    rmSync(userDataDir, { recursive: true, force: true });
  }

  return {
    send,
    setViewport,
    goto,
    evalJS,
    click,
    screenshot,
    close,
    getErrors: () => ({ consoleErrors: [...consoleErrors], pageErrors: [...pageErrors] }),
    clearErrors: () => { consoleErrors.length = 0; pageErrors.length = 0; },
  };
}

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
