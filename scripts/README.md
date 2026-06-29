# Scripts

## Promo images

`make-promo.mjs` renders the branded promo images (`docs/promo/`). It's
**self-contained** — it draws a designed card and screenshots it, so the app does
**not** need to be running.

```bash
npm run promo                       # both → docs/promo/odoo-admin-ui-promo-{square,wide}.png
node scripts/make-promo.mjs square  # just the square one (1200×1200)
node scripts/make-promo.mjs wide    # just the wide one  (2700×1500)
```

Needs Playwright (see prerequisites below). Override the output dir with
`OUT_DIR=…`. The artwork (logo, palette, copy, the faux bill-queue panel) lives
inline in the script — edit there to restyle.

---

# Demo recording

`record-demo.mjs` records a walkthrough video of the app driving the **mock**
dataset with on-screen captions. Two storyboards:

| Mode    | Length | Content                                                    |
|---------|--------|------------------------------------------------------------|
| `full`  | ~60s   | Narrated tour: Verify Bills (vendor → labels → confirm) + Events |
| `short` | ~10s   | Quick highlight reel of both features                      |

## Prerequisites

```bash
npm i -D playwright            # one-time
npx playwright install chromium
```

Recording needs the app running in mock mode (default port `5173`):

```bash
npm run dev:mock
```

## Record

In a second shell:

```bash
npm run demo:short      # ~10s  → demo/odoo-admin-ui-short.webm (+ .mp4)
npm run demo:full       # ~60s  → demo/odoo-admin-ui-full.webm  (+ .mp4)
```

If `ffmpeg` is on your PATH, an `.mp4` is produced alongside the `.webm`.

## Options (env vars)

| Var                | Default                   | Purpose                                  |
|--------------------|---------------------------|------------------------------------------|
| `BASE_URL`         | `http://localhost:5173`   | App URL to record                        |
| `OUT_DIR`          | `./demo`                  | Output directory                         |
| `PLAYWRIGHT_MODULE`| —                         | Absolute path to a Playwright install, if it isn't resolvable as `playwright` |

Example against a custom port without installing Playwright as a dep:

```bash
BASE_URL=http://localhost:5199 \
PLAYWRIGHT_MODULE=/path/to/node_modules/playwright \
node scripts/record-demo.mjs short
```

Output videos land in `demo/` (git-ignored).
