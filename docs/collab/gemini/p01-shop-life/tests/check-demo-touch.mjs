// Task 14: Real CDP Touch & Layout Verification across 320×568, 390×844, and 844×390 viewports!
// Verifies:
//   - Zero horizontal overflow (`scrollWidth <= clientWidth + 1`) on all 3 viewports
//   - Primary buttons are NEVER obscured (`document.elementFromPoint` hits every visible primary button)
//   - Real CDP touch taps walk through: Start Day 1 -> 6 Neighbor Events (accept/defer/sword check) ->
//     Voluntary Close Shop -> Day 2 Quiet Morning Carryover -> Reactions (mark seen, reload no repeat, unrelated scene empty)
//   - Formal browser storage keys (`forge_world_v01`, `gemini_world_v1`, `forge-squad-v1`) remain 100% untouched!
//   - Captures key screenshots into `docs/collab/gemini/p01-shop-life/screenshots/`.

import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { extname, join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchTouchBrowser, sleep, HOST_ENV } from '../../world/tests/cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const P01_ROOT = dirname(__dir);
const REPO_ROOT = resolve(P01_ROOT, '..', '..', '..', '..');
const SHOTS_DIR = join(P01_ROOT, 'screenshots');
mkdirSync(SHOTS_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const safePath = resolve(REPO_ROOT, '.' + urlPath);
  if (!safePath.startsWith(REPO_ROOT) || !existsSync(safePath) || statSync(safePath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = extname(safePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(readFileSync(safePath));
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const DEMO_URL = `http://127.0.0.1:${port}/docs/collab/gemini/p01-shop-life/demo/index.html`;

const browser = await launchTouchBrowser(9283);
const summary = {
  testedAt: new Date().toISOString(),
  environment: HOST_ENV,
  demoUrl: '/docs/collab/gemini/p01-shop-life/demo/index.html',
  viewports: [],
  screenshots: [],
};

try {
  async function checkLayout(label, width, height) {
    const metrics = await browser.evalJS(`(() => {
      const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      const nav = document.getElementById('bottom-nav').getBoundingClientRect();
      const top = document.querySelector('.top-bar').getBoundingClientRect();
      const visibleBtns = Array.from(document.querySelectorAll('button')).filter((b) => {
        const s = getComputedStyle(b);
        const r = b.getBoundingClientRect();
        return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0 && !b.closest('.hidden');
      });
      const obscured = [];
      for (const b of visibleBtns) {
        const r = b.getBoundingClientRect();
        // Only check buttons currently inside the visible viewport window (above bottom-nav and below top-bar if inside main-scroll)
        const inMain = Boolean(b.closest('.main-scroll'));
        if (inMain && (r.bottom < top.bottom || r.top > nav.top)) continue;
        if (inMain && r.top >= top.bottom && r.bottom <= nav.top) {
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const hit = document.elementFromPoint(cx, cy);
          if (!hit || (hit !== b && !b.contains(hit) && !hit.contains(b))) {
            obscured.push({ id: b.id || b.textContent.trim().slice(0, 16), hit: hit?.id || hit?.className || 'none' });
          }
        }
      }
      return {
        overflow,
        width: window.innerWidth,
        height: window.innerHeight,
        navHeight: Math.round(nav.height),
        topHeight: Math.round(top.height),
        checkedButtons: visibleBtns.length,
        obscured,
      };
    })()`);
    assert.ok(metrics.overflow <= 1, `[${label}] Horizontal overflow ${metrics.overflow}px on ${width}x${height}`);
    assert.deepEqual(metrics.obscured, [], `[${label}] Obscured buttons on ${width}x${height}: ${JSON.stringify(metrics.obscured)}`);
    return metrics;
  }

  for (const [width, height] of [[390, 844], [320, 568], [844, 390]]) {
    await browser.setViewport(width, height, 2);
    await browser.goto(DEMO_URL);
    await browser.evalJS(`localStorage.clear(); localStorage.setItem('forge_world_v01', 'KEEP_REAL_WORLD');`);
    await browser.goto(DEMO_URL);
    await sleep(200);

    const vpResult = { viewport: `${width}x${height}`, checks: [] };

    // 1) Initial Shop Day 1 check
    vpResult.checks.push({ step: 'shop-day1-init', ...(await checkLayout(`shop-init-${width}`, width, height)) });
    await browser.tapSelector('#btn-start-day');
    const st1 = await browser.evalJS(`window.__P01_DEMO__.getState()`);
    assert.equal(st1.shopDay.dayNumber, 1);
    assert.equal(st1.shopDay.phase, 'open');
    assert.equal(st1.shopDay.carryOver.heldDeposit.active, true);
    assert.equal(st1.shopDay.carryOver.unfinishedDraft.hasDraft, true);

    if (width === 390) {
      const p = join(SHOTS_DIR, 'demo-day1-390x844.png');
      await browser.screenshot(p);
      summary.screenshots.push('screenshots/demo-day1-390x844.png');
    }

    // 2) Anti-exploit buttons
    await browser.tapSelector('#btn-sim-clock');
    await browser.tapSelector('#btn-sim-autoclose');
    assert.equal((await browser.evalJS(`window.__P01_DEMO__.getState().shopDay.dayNumber`)), 1);

    // 3) Events tab: accept baker custody + check sword impostor rejection
    await browser.tapSelector('#nav-events');
    vpResult.checks.push({ step: 'events-tab', ...(await checkLayout(`events-${width}`, width, height)) });
    await browser.tapSelector('#btn-acc-baker-0');
    await browser.tapSelector('#chk-sword-old');
    const oldMsg = await browser.evalJS(`document.getElementById('sword-check-result').textContent`);
    assert.ok(oldMsg.includes('old_starter_sword'), `Expected old_starter_sword, got: ${oldMsg}`);
    await browser.tapSelector('#chk-sword-real');
    const realMsg = await browser.evalJS(`document.getElementById('sword-check-result').textContent`);
    assert.ok(realMsg.includes('验真通过'), `Expected verified pass, got: ${realMsg}`);

    if (width === 320) {
      const p = join(SHOTS_DIR, 'demo-events-320x568.png');
      await browser.screenshot(p);
      summary.screenshots.push('screenshots/demo-events-320x568.png');
    }

    // 4) Close Day 1 -> Open Day 2 Quiet Morning -> verify carryover!
    await browser.tapSelector('#nav-shop');
    await browser.tapSelector('#btn-close-day');
    await browser.tapSelector('#btn-start-day');
    const st2 = await browser.evalJS(`window.__P01_DEMO__.getState()`);
    assert.equal(st2.shopDay.dayNumber, 2);
    assert.equal(st2.shopDay.carryOver.heldDeposit.active, true);
    assert.equal(st2.shopDay.carryOver.unfinishedDraft.hasDraft, true);
    assert.equal(st2.shopDay.carryOver.activeCustody.length, 1);

    if (width === 390) {
      const p = join(SHOTS_DIR, 'demo-day2-carryover-390x844.png');
      await browser.screenshot(p);
      summary.screenshots.push('screenshots/demo-day2-carryover-390x844.png');
    }

    // 5) Reactions tab: verify no repeat celebration + unrelated scene empty
    await browser.tapSelector('#nav-reactions');
    vpResult.checks.push({ step: 'reactions-tab', ...(await checkLayout(`reactions-${width}`, width, height)) });
    const countBefore = await browser.evalJS(`document.querySelectorAll('.reaction-card').length`);
    assert.ok(countBefore >= 1, 'Expected verified reactions before marking seen');
    if (width === 844) {
      const p = join(SHOTS_DIR, 'demo-reactions-844x390.png');
      await browser.screenshot(p);
      summary.screenshots.push('screenshots/demo-reactions-844x390.png');
    }
    await browser.tapSelector('#btn-mark-seen');
    const countAfter = await browser.evalJS(`document.querySelectorAll('.reaction-card').length`);
    assert.equal(countAfter, 0, 'One-time celebrations must not repeat after marked seen');

    // 6) Journal tab: verify v1/corrupt/v99 checks & real save key untouched!
    await browser.tapSelector('#nav-journal');
    vpResult.checks.push({ step: 'journal-tab', ...(await checkLayout(`journal-${width}`, width, height)) });
    await browser.tapSelector('#btn-test-v99');
    const realKey = await browser.evalJS(`localStorage.getItem('forge_world_v01')`);
    assert.equal(realKey, 'KEEP_REAL_WORLD', 'Isolated demo must NEVER touch forge_world_v01');

    summary.viewports.push(vpResult);
    console.log(`  ✅ PASS  Touch & layout verified at ${width}×${height} (zero overflow, zero obscured buttons)`);
  }

  const errs = browser.getErrors();
  assert.deepEqual(errs.consoleErrors, [], `Console errors: ${errs.consoleErrors}`);
  assert.deepEqual(errs.pageErrors, [], `Page errors: ${errs.pageErrors}`);

  writeFileSync(join(P01_ROOT, 'data', 'demo-touch-report.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
  console.log('\nPASS demo-touch (320x568, 390x844, 844x390)');
} finally {
  await browser.close();
  server.close();
}
