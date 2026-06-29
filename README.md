# Odoo Admin UI

A keyboard-driven web app for **Commons Hub Brussels** to verify draft vendor
bills in Odoo. Bills arrive automatically over [PEPPOL](https://peppol.org/) as
*draft* `account.move` records; this tool lets a bookkeeper quickly assign the
correct **vendor** and an **expense account** (label) to each line, then confirm
the bill back to Odoo.

It talks to Odoo directly over its JSON-RPC endpoint (`/web/dataset/call_kw`)
from the browser — there is no backend of its own.

---

## Features

- **Queue workflow** — pending / skipped / confirmed grouping with per-session progress.
- **Vendor picker** — searchable dropdown with a one-click "use the PEPPOL-suggested vendor" shortcut.
- **Per-line account labelling** — assign an expense account to every line; a bill can only be confirmed once the vendor and *all* lines are set.
- **Dashboard** — session totals, confirmed/pending value, recent activity.
- **Keyboard-first** — navigate, label and confirm without leaving the home row (press `?` for the full list).
- **Mock mode** — run the entire UI against fixture data with no Odoo instance.

## Tech stack

| Concern    | Choice                                   |
|------------|------------------------------------------|
| UI         | React 19                                 |
| State      | [Zustand](https://github.com/pmndrs/zustand) |
| Build/dev  | Vite 8                                    |
| Tests      | Vitest                                    |
| Lint       | Oxlint                                    |
| Backend    | Odoo JSON-RPC (no custom server)          |

## Getting started

```bash
npm install

# Run against fixture data — no Odoo needed, auto-logs in
npm run dev:mock

# Run against a real Odoo instance (login screen prompts for URL/db/credentials)
npm run dev
```

Then open the printed local URL (default http://localhost:5173).

### Scripts

| Script                  | What it does                                        |
|-------------------------|-----------------------------------------------------|
| `npm run dev`           | Dev server, talks to real Odoo                      |
| `npm run dev:mock`      | Dev server with `VITE_MOCK=true` (fixtures, no Odoo)|
| `npm run build`         | Production build to `dist/`                         |
| `npm run preview`       | Preview the production build locally                |
| `npm test`              | Run the test suite once                             |
| `npm run test:watch`    | Run tests in watch mode                             |
| `npm run test:coverage` | Run tests with a V8 coverage report                 |
| `npm run lint`          | Lint with Oxlint                                    |

## Mock mode

`VITE_MOCK=true` (set automatically by `npm run dev:mock`) flips a build-time
`__MOCK__` flag. In mock mode:

- the login screen is skipped and any credentials are accepted;
- all reads are served from `src/api/fixtures.js`;
- all writes are logged to the console and succeed silently (nothing is sent anywhere).

The fixtures intentionally cover edge cases: an unknown/unmatched vendor, a
many-line bill, an already-labelled bill, a large-amount bill, and a header-only
bill with no product lines.

## Connecting to a real Odoo

The login screen asks for the Odoo **URL**, **database**, **login** and
**password**, then calls `/web/session/authenticate` with cookie-based sessions
(`credentials: 'include'`). A few things to know:

- **CORS / same-origin** — because the browser sends the session cookie, the app
  generally needs to be served from the same origin as Odoo (or behind a reverse
  proxy), otherwise the authenticate/`call_kw` requests are blocked.
- **Custom field** — confirming a bill writes `x_verified = true` on
  `account.move`. This field must exist on your Odoo instance (add it as a
  Studio/custom boolean field).
- **Labels = expense accounts** — "labels" are `account.account` records of type
  `expense` / `expense_depreciation` / `expense_direct_cost`. Adjust the domain
  in `src/api/bills.js` (`fetchLabels`) if your chart of accounts differs.
- **Locale** — RPC calls are made with `lang: nl_BE` / `tz: Europe/Brussels`.

For full hosting and Odoo-integration instructions (reverse-proxy setup, required
Odoo fields, security checklist, troubleshooting), see
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Project layout

```
src/
  api/
    odoo.js        JSON-RPC client + mock routing
    bills.js       Domain calls: fetch bills/lines/vendors/labels, save verification
    mock.js        Mock implementation of authenticate()/callKw()
    fixtures.js    Edge-case sample data
  store/
    useBillStore.js  Zustand store — the app's state machine
  hooks/
    useNav.js      Tiny hash router (dashboard / verify)
    useKeyboard.js Global keyboard shortcuts
  pages/
    Dashboard.jsx
    VerifyPage.jsx
  components/
    LoginScreen, AppShell, BillQueue, BillDetail, LineItem,
    VendorPicker, KeyboardHelp, CHBLogo
  __tests__/       Store, API and validation unit tests
```

## Keyboard shortcuts

The whole verify flow is keyboard-driven — vendor → lines → confirm — without
touching the mouse:

| Key        | Action                                                    |
|------------|-----------------------------------------------------------|
| `↑` / `K`  | Previous bill                                             |
| `↓` / `J`  | Next bill                                                 |
| `V`        | Open the vendor picker                                    |
| `↑` / `↓`  | Highlight a vendor (while the picker is open)             |
| `Enter`    | Select the highlighted vendor / confirm the bill          |
| `Tab`      | Move from the vendor into the lines, then between lines   |
| `S`        | Skip the current bill                                     |
| `Esc`      | Close the vendor dropdown or the help overlay             |
| `?`        | Toggle the shortcuts overlay                              |

Typical run: `V` → type/`↓` → `Enter` to set the vendor, then `Tab` to jump to
the first unlabelled line, pick an account, `Tab` to the next, and `Enter` to
confirm once every line has an account.

## Testing

68 unit tests cover the store state machine, the API layer (mocked RPC), and the
`canConfirm` validation gate:

```bash
npm test
```
