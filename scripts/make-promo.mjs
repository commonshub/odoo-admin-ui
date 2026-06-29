/**
 * Generate the promo images (square + wide) as branded marketing cards.
 *
 * Self-contained: it renders a designed card with Playwright and screenshots it,
 * so it does NOT need the app running (unlike record-demo.mjs).
 *
 * Usage:
 *   node scripts/make-promo.mjs            # both images
 *   node scripts/make-promo.mjs square     # just the square one
 *   node scripts/make-promo.mjs wide       # just the wide one
 *
 * Options (env vars):
 *   OUT_DIR            output directory (default ./docs/promo)
 *   PLAYWRIGHT_MODULE  absolute path to a Playwright install, if not resolvable
 *
 * Requires Playwright:  npm i -D playwright && npx playwright install chromium
 */
import { existsSync, mkdirSync } from 'node:fs';

const WHICH = (process.argv[2] || 'all').toLowerCase();
const OUT_DIR = process.env.OUT_DIR || './docs/promo';

// Output pixel sizes match the previous promo assets. We render at half the CSS
// size with deviceScaleFactor 2 → crisp output at exactly these dimensions.
const VARIANTS = {
  square: { file: 'odoo-admin-ui-promo-square.png', css: { width: 600, height: 600 }, layout: 'stack' },
  wide:   { file: 'odoo-admin-ui-promo-wide.png',   css: { width: 1350, height: 750 }, layout: 'row' },
};

if (WHICH !== 'all' && !VARIANTS[WHICH]) {
  console.error(`Unknown variant "${WHICH}". Use "square", "wide", or "all".`);
  process.exit(1);
}
if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });

const log = (...a) => console.log('•', ...a);

async function loadChromium() {
  const env = process.env.PLAYWRIGHT_MODULE;
  const candidates = [
    'playwright', 'playwright-core', env,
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

// ── Brand bits (mirrors src/index.css + record-demo.mjs) ────────────────────
const C = {
  green: '#1f4d35', greenMid: '#2d6b4a', greenSoft: '#4a7c5e',
  cream: '#f5f0e8', gold: '#c8922a', goldAccent: '#ef9b4f',
  orange: '#ef7d22', orangeDeep: '#d8651a', ink: '#1a1a18',
};

const logoBadge = (size) => {
  const petals = [0, 60, 120, 180, 240, 300]
    .map((a) => `<ellipse cx="20" cy="11.6" rx="3.5" ry="7.2" transform="rotate(${a} 20 20)"/>`).join('');
  const inner = Math.round(size * 0.62);
  return `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${C.orange};display:flex;align-items:center;justify-content:center;flex:none">
    <svg width="${inner}" height="${inner}" viewBox="0 0 40 40"><g fill="${C.cream}">${petals}</g><circle cx="20" cy="20" r="3" fill="${C.orangeDeep}"/></svg>
  </div>`;
};

const wordmark = (badge) => `
  <div style="display:flex;align-items:center;gap:16px">
    ${logoBadge(badge)}
    <div style="display:flex;flex-direction:column;line-height:1.1">
      <div style="font:700 ${Math.round(badge * 0.46)}px 'DM Sans',sans-serif;color:${C.cream};letter-spacing:-0.3px">Odoo Admin UI</div>
      <div style="font:600 ${Math.round(badge * 0.21)}px 'DM Sans',sans-serif;color:rgba(245,240,232,0.6);letter-spacing:2px;text-transform:uppercase">Commons Hub Brussels</div>
    </div>
  </div>`;

const chips = (fs) => {
  const items = ['Keyboard-first', 'PEPPOL draft bills', 'Event P&L'];
  const chip = (t) => `<span style="font:600 ${fs}px 'DM Sans',sans-serif;color:${C.cream};background:rgba(245,240,232,0.08);border:1px solid rgba(245,240,232,0.14);border-radius:999px;padding:${fs * 0.55}px ${fs * 0.95}px">${t}</span>`;
  return `<div style="display:flex;gap:${fs * 0.7}px;flex-wrap:wrap">${items.map(chip).join('')}</div>`;
};

// A faux bill-queue panel so the card reads as a real product, no app needed.
const mockCard = (scale = 1) => {
  const px = (n) => Math.round(n * scale);
  const row = (name, sub, amount, tone, active) => {
    const dot = { gold: C.gold, green: C.greenSoft, muted: 'rgba(245,240,232,0.35)' }[tone];
    return `<div style="display:flex;align-items:center;gap:${px(12)}px;padding:${px(11)}px ${px(14)}px;border-radius:${px(7)}px;${active ? `background:rgba(200,146,42,0.14);border-left:${px(3)}px solid ${C.gold};padding-left:${px(11)}px` : ''}">
      <span style="width:${px(9)}px;height:${px(9)}px;border-radius:50%;background:${dot};flex:none"></span>
      <div style="display:flex;flex-direction:column;line-height:1.25;min-width:0;flex:1">
        <span style="font:600 ${px(15)}px 'DM Sans',sans-serif;color:${C.cream}">${name}</span>
        <span style="font:500 ${px(12)}px 'DM Sans',sans-serif;color:rgba(245,240,232,0.5)">${sub}</span>
      </div>
      <span style="font:600 ${px(14)}px 'DM Mono',monospace;color:${C.cream}">${amount}</span>
    </div>`;
  };
  const label = (t) => `<div style="font:700 ${px(10)}px 'DM Mono',monospace;letter-spacing:1.5px;text-transform:uppercase;color:rgba(245,240,232,0.4);padding:${px(10)}px ${px(14)}px ${px(4)}px">${t}</div>`;
  return `<div style="width:${px(360)}px;background:${C.greenMid};border:1px solid rgba(245,240,232,0.1);border-radius:${px(12)}px;box-shadow:0 ${px(20)}px ${px(60)}px rgba(0,0,0,0.35);overflow:hidden">
    <div style="padding:${px(16)}px ${px(14)}px ${px(8)}px;display:flex;flex-direction:column;gap:${px(10)}px">
      <div style="font:700 ${px(13)}px 'DM Sans',sans-serif;color:${C.cream}">Bill verification</div>
      <div style="display:flex;align-items:center;gap:${px(8)}px">
        <div style="flex:1;height:${px(5)}px;border-radius:999px;background:rgba(245,240,232,0.12)"><div style="width:33%;height:100%;border-radius:999px;background:${C.gold}"></div></div>
        <span style="font:600 ${px(11)}px 'DM Mono',monospace;color:rgba(245,240,232,0.6)">1/3</span>
      </div>
    </div>
    ${row('INV/2024/00239', 'Liantis VZW', '€ 1.020,27', 'gold', true)}
    ${label('Skipped')}
    ${row('INV/2024/00237', 'Avocats & Partners', '€ 477,95', 'muted', false)}
    ${label('Confirmed')}
    ${row('INV/2024/00234', 'Proximus NV', '€ 204,49', 'green', false)}
  </div>`;
};

function buildHtml(variant) {
  const { layout } = VARIANTS[variant];
  const stack = layout === 'stack';

  // Shared background (matches the login screen's brand gradient).
  const bg = `background:${C.green};
    background-image:radial-gradient(circle at 18% 82%, rgba(74,124,94,0.45) 0%, transparent 58%),
                     radial-gradient(circle at 82% 12%, rgba(200,146,42,0.12) 0%, transparent 52%);`;

  const headline = (size) => `<div style="font:700 ${size}px 'DM Sans',sans-serif;color:${C.cream};letter-spacing:-0.8px;line-height:1.08">
      Verify draft vendor bills,<br><span style="color:${C.goldAccent}">track every event's P&amp;L.</span>
    </div>`;

  const tagline = (size) => `<div style="font:500 ${size}px 'DM Sans',sans-serif;color:rgba(245,240,232,0.7);line-height:1.45;max-width:${stack ? '100%' : '15em'}">
      A keyboard-driven admin UI that talks straight to Odoo over JSON-RPC — no backend.
    </div>`;

  const textCol = stack
    ? `<div style="display:flex;flex-direction:column;gap:22px;align-items:flex-start">
         ${wordmark(58)}
         ${headline(44)}
         ${tagline(18)}
         ${chips(14)}
       </div>`
    : `<div style="display:flex;flex-direction:column;gap:26px;align-items:flex-start;max-width:620px">
         ${wordmark(60)}
         ${headline(58)}
         ${tagline(21)}
         ${chips(16)}
       </div>`;

  const body = stack
    ? `<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%;padding:56px 56px 0">
         ${textCol}
         <div style="display:flex;justify-content:center;margin-top:auto;transform:translateY(28px)">${mockCard(0.92)}</div>
       </div>`
    : `<div style="display:flex;align-items:center;justify-content:space-between;height:100%;padding:0 84px;gap:60px">
         ${textCol}
         <div style="flex:none;transform:rotate(-1.5deg)">${mockCard(1.05)}</div>
       </div>`;

  return `<!doctype html><html><head><meta charset="utf-8">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
    <style>*{margin:0;padding:0;box-sizing:border-box}html,body{width:100%;height:100%;overflow:hidden;font-family:'DM Sans',system-ui,sans-serif}</style>
    </head><body style="${bg}">${body}</body></html>`;
}

// ── Main ────────────────────────────────────────────────────────────────────
const chromium = await loadChromium();
const browser = await chromium.launch();

const targets = WHICH === 'all' ? Object.keys(VARIANTS) : [WHICH];
for (const name of targets) {
  const v = VARIANTS[name];
  const context = await browser.newContext({ viewport: v.css, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.setContent(buildHtml(name), { waitUntil: 'networkidle' });
  // Make sure the web fonts are actually ready before the screenshot.
  await page.evaluate(() => document.fonts?.ready).catch(() => {});
  await page.waitForTimeout(300);
  const out = `${OUT_DIR}/${v.file}`;
  await page.screenshot({ path: out });
  log('saved', out, `(${v.css.width * 2}×${v.css.height * 2})`);
  await context.close();
}

await browser.close();
