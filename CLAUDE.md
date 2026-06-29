# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A keyboard-driven React SPA for **Commons Hub Brussels** that talks **directly to Odoo's
JSON-RPC endpoint from the browser** — there is no backend of its own. Two features share
one Odoo client and one Zustand store:

- **Bill verification** (`#verify`) — assign a vendor + per-line expense account to draft
  PEPPOL vendor bills, then confirm them back to Odoo.
- **Events** (`#events`) — P&L / outstanding-payment view where an "event" is an Odoo
  analytic account and its tagged move lines are the revenue/cost items.

## Commands

```bash
npm run dev:mock     # dev server against fixtures — no Odoo, auto-logs in (use this by default)
npm run dev          # dev server against a real Odoo (login screen prompts for URL/db/creds)
npm test             # run all tests once (vitest)
npm run test:watch   # watch mode
npx vitest run src/__tests__/store.test.js   # run a single test file
npx vitest run -t "canConfirm"               # run tests matching a name
npm run lint         # oxlint
npm run build        # production build to dist/
```

Tests run in the **node** environment (not jsdom) with `__MOCK__` forced to `false` — they
exercise pure logic and the API layer with mocked RPC, not React rendering.

## Architecture

**RPC flow.** Everything goes through `src/api/odoo.js` (`callKw` / `authenticate`). Domain
modules `bills.js` and `events.js` build Odoo `search_read` / `write` calls on top of it.
`__MOCK__` is a **build-time constant** (defined in `vite.config.js` / `vitest.config.js`):
when true, `callKw`/`authenticate` route to `src/api/mock.js`, which serves `fixtures.js`
and logs writes to the console instead of sending them. Auth uses cookie-based sessions
(`credentials: 'include'`), so the app must be same-origin with Odoo (or reverse-proxied).
All real RPC calls carry context `lang: nl_BE`, `tz: Europe/Brussels`.

**State.** `src/store/useBillStore.js` is the single Zustand store and the app's state
machine. Only per-session verification *progress* is persisted to localStorage
(`edits`, `confirmed`, `skipped`); `Set`s are serialized to arrays via `partialize`/`merge`.
Loaded data and auth are transient. Local edits live in `edits[billId]` and are only flushed
to Odoo on confirm — selecting a vendor or labelling a line mutates the store, not Odoo.

**Routing.** `src/hooks/useNav.js` is a hand-rolled hash router (`#dashboard`/`#verify`/
`#events`). No router dependency.

**Validation gate.** `canConfirm` (in `BillDetail.jsx`) is the critical guard: a bill can be
confirmed only when it has a vendor AND ≥1 line AND every line has a label. The pure form is
duplicated and unit-tested in `src/__tests__/validation.test.js` — keep the two in sync.

## Odoo integration invariants

- **Save ordering (`saveBillVerification` in `bills.js`)** — line `account_id` writes happen
  FIRST (batched one `write` per distinct account, since Odoo applies one value-set to all ids
  in a list), and the header write that sets `x_verified = true` happens LAST. This ordering is
  deliberate: a mid-save failure must never mark a bill verified with only partially-labelled
  lines. Preserve it.
- **Custom Odoo fields required** on the target instance: `x_verified` (boolean on
  `account.move`) and `x_label_id` (on `account.move.line`). The bill queue domain filters on
  `x_verified = false` so confirmed bills don't reappear after reload.
- **"Labels" are expense accounts** — `account.account` of type `expense` /
  `expense_depreciation` / `expense_direct_cost`. Adjust the domain in `fetchLabels` for a
  different chart of accounts.
- When changing what fields the UI reads, update `BILL_FIELDS` / `LINE_FIELDS` in `bills.js`
  (and the analytic field lists in `events.js`) — these drive the `search_read` `fields` arg.

## Conventions

- Plain JavaScript + JSX (no TypeScript), React 19, ESM. Styling is one global `src/index.css`.
- Add new fixture edge-cases to `src/api/fixtures.js` and a matching mock route in `mock.js`
  when adding a feature, so it works under `dev:mock`.
- `docs/DEPLOYMENT.md` covers reverse-proxy setup, required Odoo fields, and the security
  checklist for real deployments.
