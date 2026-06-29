# Hosting & connecting to Odoo

This app is a **static single-page app** (React + Vite). There is no backend of
its own — the browser talks to Odoo directly over its JSON-RPC web endpoints
using a **cookie-based session**. That one fact drives the whole deployment:
the SPA and Odoo must look like the **same origin** to the browser, or the
session cookie won't be sent.

---

## 1. Architecture at a glance

```
 Browser ──HTTPS──▶  your host (origin: bills.example.org)
                         ├─ /            → static SPA files (dist/)
                         └─ /web/*       → reverse-proxied to Odoo (:8069)
                                            ▲ session cookie is first-party
```

What the client calls (see `src/api/odoo.js`):

| Purpose       | Request                                  |
|---------------|------------------------------------------|
| Log in        | `POST {baseUrl}/web/session/authenticate`|
| Read / write  | `POST {baseUrl}/web/dataset/call_kw`     |

Both are sent with `credentials: 'include'` (the Odoo `session_id` cookie).
RPC calls run with context `lang: nl_BE`, `tz: Europe/Brussels` (change in
`src/api/odoo.js` if needed).

> **Why a reverse proxy and not just CORS?** Odoo's web controllers don't emit
> `Access-Control-Allow-Origin`, and modern browsers block third-party cookies
> (`SameSite=Lax` by default). Serving the SPA on a different domain than Odoo
> will fail at login. The reliable setup is to serve both from one origin.

---

## 2. Odoo-side prerequisites

You need an Odoo instance (this maps cleanly to **Odoo 16/17 Accounting**) with:

1. **A user account** with Accounting / Invoicing access — the person logs in
   with their own Odoo credentials.
2. **Draft vendor bills** to review (`account.move`, `move_type = in_invoice`,
   `state = draft`). The app was built around PEPPOL-sourced bills but any draft
   vendor bill works.
3. **A custom field `x_verified`** on `account.move` — a Boolean the app sets to
   `true` when a bill is confirmed (and uses to keep confirmed bills out of the
   queue). Add it via Studio or a small module:
   ```python
   # in a custom module
   class AccountMove(models.Model):
       _inherit = "account.move"
       x_verified = fields.Boolean(string="Verified in Odoo Admin UI", default=False)
   ```
4. **Expense accounts** (`account.account`, types `expense`,
   `expense_depreciation`, `expense_direct_cost`, not deprecated) — used as the
   line "labels". Adjust the domain in `src/api/bills.js` → `fetchLabels` if your
   chart of accounts differs.
5. **Supplier partners** (`res.partner`, `supplier_rank > 0`) for the vendor
   picker.

Models the app reads/writes: `account.move`, `account.move.line`,
`res.partner`, `account.account`, and (for Events) `account.analytic.account`.

---

## 3. Build the app

```bash
npm ci
npm run build      # outputs static files to dist/
```

`npm run build` produces a **production** bundle with the mock layer disabled
(`__MOCK__ = false`), so it talks to a real Odoo. (`npm run dev:mock` /
`VITE_MOCK=true` is for local development against fixtures only — never deploy
that build.)

The `dist/` folder is plain static assets; serve it from any web server.

---

## 4. Hosting — recommended: one origin via reverse proxy

Put the SPA and Odoo behind one host. The login screen's **Odoo URL** is then
your own origin (e.g. `https://bills.example.org`).

### nginx

```nginx
server {
    listen 443 ssl http2;
    server_name bills.example.org;

    ssl_certificate     /etc/ssl/certs/bills.pem;
    ssl_certificate_key /etc/ssl/private/bills.key;

    # 1) Static SPA — fall back to index.html for client-side routing
    root  /var/www/odoo-admin-ui/dist;
    index index.html;
    location / {
        try_files $uri $uri/ /index.html;
    }

    # 2) Odoo JSON-RPC + web endpoints, proxied to the Odoo backend
    location /web/ {
        proxy_pass http://odoo-backend:8069;
        proxy_set_header Host              $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_read_timeout 300s;
    }

    # 3) Live updates (Odoo 16/17: /websocket; older: /longpolling)
    location /websocket {
        proxy_pass http://odoo-backend:8069;
        proxy_http_version 1.1;
        proxy_set_header Upgrade    $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host       $host;
    }
}
```

Make sure Odoo runs behind a proxy (`proxy_mode = True` in the Odoo config) so it
honours `X-Forwarded-Proto` and sets a `Secure` session cookie.

### Caddy (equivalent, with automatic HTTPS)

```caddy
bills.example.org {
    root * /var/www/odoo-admin-ui/dist
    @odoo path /web/* /websocket*
    handle @odoo {
        reverse_proxy odoo-backend:8069
    }
    handle {
        try_files {path} /index.html
        file_server
    }
}
```

---

## 4b. Hosting — alternative: serve `dist/` from inside an Odoo module

Odoo *is itself a web server*, and **anything under an addon module's `static/`
folder is served by Odoo automatically** (no auth) at
`/<module_name>/static/<path>`. So instead of a reverse proxy, you can drop the
built `dist/` into a small Odoo module and let Odoo serve the SPA too. The SPA
files and the JSON-RPC endpoints then come from the *same Odoo host and port* —
**same-origin by construction**, the `session_id` cookie is first-party, and you
need no proxy and no CORS handling at all.

> **Module name:** Odoo module technical names must be valid Python package names
> — lowercase with underscores, **no hyphens**. So the package `odoo-admin-ui`
> becomes the module **`odoo_admin_ui`**.

### Module layout

A thin wrapper module — no Python models, just the compiled SPA plus one
controller for a clean URL:

```
odoo_admin_ui/
├── __init__.py
├── __manifest__.py
├── controllers/
│   ├── __init__.py
│   └── main.py
└── static/
    └── app/                ← your built dist/ copied here
        ├── index.html
        └── assets/
            ├── index-XXXX.js
            └── index-XXXX.css
```

`__manifest__.py`:

```python
{
    "name": "Odoo Admin UI",
    "version": "1.0",
    "depends": ["web"],
    "installable": True,
    "application": False,
}
```

With just this, the app is already reachable (no controller needed) at:

```
https://your-odoo.example.com/odoo_admin_ui/static/app/index.html
```

### Controller — clean URL + Odoo-gated login

The `/static/app/index.html` URL works but is ugly. Add one small controller to
serve `index.html` at a nice path:

```python
# controllers/main.py
import os
from odoo import http
from odoo.http import request

class OdooAdminUi(http.Controller):
    @http.route("/bills", type="http", auth="user", website=False)
    def admin_ui(self, **kw):
        path = os.path.join(
            os.path.dirname(__file__), "..", "static", "app", "index.html"
        )
        with open(path, "rb") as f:
            return request.make_response(
                f.read(), headers=[("Content-Type", "text/html")]
            )
```

Now it lives at `https://your-odoo.example.com/bills` (pick any path).

`auth="user"` is a bonus of this approach: **Odoo gates the SPA behind its own
login.** A user who isn't logged in is bounced to Odoo's login first, returns
authenticated, and the app's own login screen becomes redundant (the session
already exists). Use `auth="public"` instead if you want the app's login screen
to handle authentication.

### Required: build with a relative base path

This is the easy-to-miss step. By default Vite emits **absolute** asset URLs
(`/assets/index-XXXX.js`), which resolve to the Odoo root — not your
`/odoo_admin_ui/static/app/` sub-folder — and the app loads blank. Build with a
relative base so asset links resolve next to `index.html` wherever it's served.
In `vite.config.js`:

```js
export default defineConfig({
  base: './',   // relative asset URLs → works under any sub-path
  // …existing plugins / define …
})
```

(Or pin it explicitly: `base: '/odoo_admin_ui/static/app/'`.) Rebuild after
changing this. Since everything is same-origin, the login screen's **Odoo URL**
is just your own origin.

### Deploy / update

```bash
npm run build
rm -rf /path/to/addons/odoo_admin_ui/static/app
cp -r dist /path/to/addons/odoo_admin_ui/static/app
# then upgrade the module so Odoo picks up the new files:
#   Apps → Odoo Admin UI → Upgrade   (or)   odoo -u odoo_admin_ui -d <db>
```

### Trade-offs vs. the reverse proxy

| | In-module (this section) | Reverse proxy (section 4) |
|---|---|---|
| Same-origin | Automatic | You configure it |
| Extra infra | None — Odoo serves everything | A proxy in front of Odoo |
| Frontend update | Copy `dist/`, **upgrade the module** | Drop files in `dist/`, reload |
| Access control | Can gate behind Odoo login for free (`auth="user"`) | App's own login only |
| Release coupling | SPA release tied to a module upgrade | SPA and Odoo deploy independently |

Pick in-module if you already control the Odoo deployment and don't mind
redeploying the module on frontend changes — it removes the proxy and all the
cookie/CORS hazards at once. Pick the reverse proxy if you want the SPA to deploy
on its own cadence or want CDN/edge caching.

---

## 5. Logging in

After deployment, open the host and the login screen asks for:

- **Odoo URL** — your origin (e.g. `https://bills.example.org`). With the proxy
  above, the app's `/web/*` calls resolve to Odoo. *(The field is required; for a
  pure same-origin deploy you can also point it at the same host.)*
- **Database** — your Odoo database name (needed even on single-db instances).
- **Login / Password** — the user's Odoo credentials.

The browser stores the Odoo `session_id` cookie; subsequent RPC calls reuse it.

---

## 6. Feature-specific notes

### Bills (works against standard Odoo)
Maps directly to `account.move` / `account.move.line` once `x_verified` exists.
Confirming a bill writes the chosen `partner_id`, sets `x_verified = true`, and
writes each line's `account_id`.

### Events (needs adaptation before it talks to real Odoo)
The Events page currently runs on the **mock fixtures**. Its API
(`src/api/events.js`) is written against a simplified shape that is **not native
Odoo** and must be wired up for your instance:

- It treats each event as an `account.analytic.account` and filters move lines
  with `['analytic_account_id', '=', id]`. In **Odoo 16+ analytic tags moved to
  `analytic_distribution` (a JSON field)** — the old `analytic_account_id` filter
  no longer applies, so this query must be rewritten (e.g. group analytic lines,
  or read `account.analytic.line`).
- The item fields it expects — `kind` (`invoice`/`cost`), `amount`, `paid`,
  `residual`, `partner`, `move_name` — are **derived**, not stored. In real Odoo
  you'd compute them: `kind` from the move's `move_type`, `amount` from
  `price_subtotal`/`balance`, and `paid`/`residual` from the parent move's
  `payment_state` / `amount_residual`.

Recommended approach: add a small server-side method (or an Odoo controller)
that returns events already aggregated into this shape, then point
`fetchEvents` / `fetchEventItems` at it. The pure summary logic
(`src/utils/eventSummary.js`) and the UI then work unchanged.

---

## 7. Security checklist

- **HTTPS everywhere** — session cookies and credentials must never travel over
  plain HTTP. Set Odoo `proxy_mode = True` so it marks the cookie `Secure`.
- **Same origin** — keep the SPA and Odoo on one origin (proxy or in-module) so
  the cookie is first-party; avoids loosening `SameSite`/CORS.
- **No secrets in the bundle** — the app holds no API keys; auth is the user's
  own Odoo session. Nothing sensitive is baked into `dist/`.
- **Least privilege** — give the Odoo user only the accounting access they need.
- **Session lifetime** — sessions expire per Odoo config; an expired session
  surfaces as an RPC error and the user simply logs in again.

---

## 8. Troubleshooting

| Symptom | Likely cause / fix |
|---------|--------------------|
| Login "fails" / network error in console | SPA and Odoo are different origins → cookie blocked. Put them behind one origin (section 4). |
| `call_kw` returns 404 | `/web/*` isn't proxied to Odoo, or wrong backend address. |
| Logs in but every read is empty | Wrong **database** name, or the user lacks Accounting access. |
| Bills never disappear after confirming | `x_verified` field missing on `account.move` (section 2.3). |
| "Mixed content" blocked | SPA served over HTTPS but Odoo URL is HTTP — use HTTPS for both. |
| Events page empty against real Odoo | Expected — Events needs the adaptation in section 6. |
| Session drops after a while | Normal session expiry; log in again. |

---

For local development without Odoo, see the **Mock mode** section in the main
[`README.md`](../README.md).
