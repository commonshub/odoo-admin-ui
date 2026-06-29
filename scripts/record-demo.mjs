/**
 * Record a walkthrough video of odoo-admin-ui against the mock dataset.
 *
 * Two storyboards:
 *   full   (~60s) — narrated tour of Verify Bills + Events
 *   short  (~10s) — quick highlight reel of both features
 *
 * Usage:
 *   1. Start the app in mock mode:   npm run dev:mock        (serves :5173)
 *   2. In another shell:             npm run demo:short
 *                                    npm run demo:full
 *
 * Options (env vars):
 *   BASE_URL           app URL (default http://localhost:5173)
 *   OUT_DIR            output directory (default ./demo)
 *   PLAYWRIGHT_MODULE  absolute path to a Playwright install, if not resolvable
 *
 * Requires Playwright:  npm i -D playwright && npx playwright install chromium
 * If ffmpeg is on PATH, the .webm is also transcoded to .mp4.
 */
import { readdirSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const MODE = (process.argv[2] || process.env.MODE || 'full').toLowerCase();
const BASE = process.env.BASE_URL || 'http://localhost:5173';
const OUT_DIR = process.env.OUT_DIR || './demo';

if (!['full', 'short'].includes(MODE)) {
  console.error(`Unknown mode "${MODE}". Use "full" or "short".`);
  process.exit(1);
}
if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });

const log = (...a) => console.log('•', ...a);
const wait = (p, ms) => p.waitForTimeout(ms);

async function loadChromium() {
  const env = process.env.PLAYWRIGHT_MODULE;
  // For an absolute path, ESM can't resolve a bare directory — also try its entry files.
  const candidates = [
    'playwright',
    'playwright-core',
    env,
    env && `${env.replace(/\/$/, '')}/index.mjs`,
    env && `${env.replace(/\/$/, '')}/index.js`,
  ].filter(Boolean);
  for (const mod of candidates) {
    try { return (await import(mod)).chromium; } catch { /* try next */ }
  }
  throw new Error(
    'Playwright not found. Install it with:\n' +
    '  npm i -D playwright && npx playwright install chromium\n' +
    'or set PLAYWRIGHT_MODULE to an existing install (directory or index.mjs).'
  );
}

// ── Caption + title overlays (injected into the page) ──────────────────────
async function installCaption(page) {
  await page.evaluate(() => {
    if (document.getElementById('cap-bar')) return;
    const bar = document.createElement('div');
    bar.id = 'cap-bar';
    bar.style.cssText = [
      'position:fixed', 'left:50%', 'bottom:34px', 'transform:translateX(-50%)',
      'max-width:840px', 'padding:14px 26px', 'border-radius:12px',
      'background:rgba(26,26,24,0.92)', 'color:#f5f0e8',
      'font:600 18px/1.4 "DM Sans",system-ui,sans-serif', 'text-align:center',
      'z-index:99999', 'box-shadow:0 8px 30px rgba(0,0,0,0.35)',
      'opacity:0', 'transition:opacity .3s ease', 'pointer-events:none',
      'border:1px solid rgba(245,240,232,0.12)',
    ].join(';');
    const step = document.createElement('div');
    step.id = 'cap-step';
    step.style.cssText = 'font:700 11px/1 "DM Mono",monospace;letter-spacing:1.5px;text-transform:uppercase;color:#ef9b4f;margin-bottom:6px';
    const text = document.createElement('div');
    text.id = 'cap-text';
    bar.append(step, text);
    document.body.appendChild(bar);
  });
}
async function caption(page, step, text) {
  await installCaption(page);
  await page.evaluate(({ step, text }) => {
    document.getElementById('cap-step').textContent = step;
    document.getElementById('cap-text').textContent = text;
    document.getElementById('cap-bar').style.opacity = '1';
  }, { step, text });
  log(`[${step}] ${text}`);
}
async function hideCaption(page) {
  await page.evaluate(() => {
    const b = document.getElementById('cap-bar');
    if (b) b.style.opacity = '0';
  });
}
async function titleCard(page, { title, subtitle, tag, ms }) {
  await page.evaluate(({ title, subtitle, tag }) => {
    const o = document.createElement('div');
    o.id = 'title-card';
    o.style.cssText = 'position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#1f4d35;color:#f5f0e8;gap:14px;transition:opacity .5s ease';
    const petals = [0, 60, 120, 180, 240, 300]
      .map((a) => `<ellipse cx="20" cy="11.6" rx="3.5" ry="7.2" transform="rotate(${a} 20 20)"/>`).join('');
    o.innerHTML = `
      <div style="width:64px;height:64px;border-radius:50%;background:#ef7d22;display:flex;align-items:center;justify-content:center">
        <svg width="40" height="40" viewBox="0 0 40 40"><g fill="#f5f0e8">${petals}</g><circle cx="20" cy="20" r="3" fill="#d8651a"/></svg>
      </div>
      <div style="font:700 30px/1 'DM Sans',system-ui,sans-serif;letter-spacing:-0.5px">${title}</div>
      <div style="font:500 16px/1 'DM Sans',system-ui,sans-serif;color:rgba(245,240,232,0.7)">${subtitle}</div>
      <div style="margin-top:8px;font:600 12px/1 'DM Mono',monospace;letter-spacing:1.5px;text-transform:uppercase;color:#ef9b4f">${tag}</div>`;
    document.body.appendChild(o);
  }, { title, subtitle, tag });
  await wait(page, ms);
  await page.evaluate(() => {
    const o = document.getElementById('title-card');
    if (o) { o.style.opacity = '0'; setTimeout(() => o.remove(), 600); }
  });
  await wait(page, 600);
}

// Label every unlabelled line via the searchable combobox: focus the field,
// arrow to the first account, Enter to confirm (which auto-advances).
async function labelAllLines(page, perLineMs) {
  let guard = 0;
  while ((await page.locator('.label-combo-input--empty').count()) > 0 && guard++ < 15) {
    await page.locator('.label-combo-input--empty').first().focus();
    await wait(page, Math.round(perLineMs * 0.5));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await wait(page, perLineMs);
  }
}

// ── Storyboards ─────────────────────────────────────────────────────────────
async function storyboardFull(page) {
  await page.goto(`${BASE}/#dashboard`, { waitUntil: 'networkidle' });
  await wait(page, 700);
  await titleCard(page, {
    title: 'Odoo Admin UI',
    subtitle: 'A quick tour · Verify bills &amp; track event finances',
    tag: 'Mock data — no Odoo connection',
    ms: 2600,
  });
  await wait(page, 500);

  await caption(page, 'Part 1 · Verify Bills', 'Draft vendor bills arrive from Odoo. Open the Verify Bills page.');
  await wait(page, 2200);
  await page.locator('.shell-nav-item', { hasText: 'Verify Bills' }).click();
  await wait(page, 1400);

  await caption(page, 'Queue', 'The left queue lists bills to review. The first one is selected.');
  await wait(page, 2400);

  await caption(page, 'Set the vendor', 'Press V to open the vendor picker — or click it.');
  await wait(page, 1500);
  await page.keyboard.press('v');
  await wait(page, 1100);
  await caption(page, 'Set the vendor', 'Type to search, then Enter to pick the matching vendor.');
  await page.keyboard.type('prox', { delay: 160 });
  await wait(page, 1000);
  await page.keyboard.press('Enter');
  await wait(page, 1200);

  await caption(page, 'Label the lines', 'Tab jumps to the first unlabelled line. Assign an expense account.');
  await wait(page, 1500);
  await page.keyboard.press('Tab');
  await wait(page, 900);
  await labelAllLines(page, 900);

  await caption(page, 'Confirm', 'Once the vendor and every line are set, the bill is ready.');
  await wait(page, 1700);
  await caption(page, 'Confirm', 'Press Enter to confirm — it writes back to Odoo and advances the queue.');
  await wait(page, 1500);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  await wait(page, 1700);

  await caption(page, 'Progress', 'The queue moves the bill to “Confirmed” and jumps to the next one.');
  await wait(page, 2400);

  await hideCaption(page);
  await wait(page, 400);
  await caption(page, 'Part 2 · Events', 'The Events page tracks the finances of each event.');
  await wait(page, 2100);
  await page.locator('.shell-nav-item', { hasText: 'Events' }).click();
  await wait(page, 1400);

  await caption(page, 'Overview', 'Top cards show net result, revenue, costs, and money still owed in and out.');
  await wait(page, 2900);
  await caption(page, 'Per event', 'Each row shows revenue vs. cost and whether it made a profit or a loss.');
  await wait(page, 2900);
  await caption(page, 'Payment state', 'Chips flag outstanding payments: money to collect ↓ and money to pay ↑.');
  await wait(page, 2900);

  await caption(page, 'Drill in', 'Click an event to see its invoice items and cost items.');
  await wait(page, 1400);
  await page.locator('.ev-card-head').first().click();
  await wait(page, 1300);
  await caption(page, 'Line items', 'Each item shows the partner, the document, and paid vs. amount due.');
  await wait(page, 3000);
  await page.locator('.ev-card-head').first().click();
  await wait(page, 600);

  await caption(page, 'That’s it', 'Verify bills, then watch each event’s profit and outstanding payments.');
  await wait(page, 2600);
  await hideCaption(page);
  await wait(page, 700);
}

async function storyboardShort(page) {
  // Bill 1 is already vendor-matched in the fixtures, so we jump straight to
  // labelling + confirming, then flip to Events. Tuned for ~10 seconds.
  await page.goto(`${BASE}/#verify`, { waitUntil: 'networkidle' });
  await wait(page, 400);

  await caption(page, 'Verify Bills', 'Label each line, then confirm — vendor bills, fast.');
  await wait(page, 900);
  await page.keyboard.press('Tab');
  await wait(page, 350);
  await labelAllLines(page, 360);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');           // confirm
  await wait(page, 800);

  await caption(page, 'Events', 'Profit or loss, plus money to collect ↓ and to pay ↑.');
  await page.locator('.shell-nav-item', { hasText: 'Events' }).click();
  await wait(page, 1100);
  await page.locator('.ev-card-head').first().click();   // expand one event
  await wait(page, 1700);
  await hideCaption(page);
  await wait(page, 300);
}

// ── Main ────────────────────────────────────────────────────────────────────
const chromium = await loadChromium();
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  recordVideo: { dir: OUT_DIR, size: { width: 1280, height: 800 } },
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

if (MODE === 'full') await storyboardFull(page);
else await storyboardShort(page);

const video = page.video();
await context.close();
await browser.close();

const saved = await video.path();
const webm = `${OUT_DIR}/odoo-admin-ui-${MODE}.webm`;
renameSync(saved, webm);
log('saved', webm);
log('page errors:', errors.length ? errors.join(' | ') : 'none');

// Optional: transcode to mp4 when ffmpeg is available.
const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
if (hasFfmpeg) {
  const mp4 = `${OUT_DIR}/odoo-admin-ui-${MODE}.mp4`;
  const r = spawnSync('ffmpeg', [
    '-y', '-i', webm, '-movflags', '+faststart', '-pix_fmt', 'yuv420p',
    '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-crf', '23', mp4,
  ], { stdio: 'ignore' });
  if (r.status === 0) log('transcoded', mp4);
  else log('ffmpeg transcode failed; keeping .webm only');
} else {
  log('ffmpeg not found on PATH — skipping mp4 transcode (keeping .webm)');
}

console.log('FILES:', readdirSync(OUT_DIR).join(', '));
