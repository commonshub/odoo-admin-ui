/**
 * Mock Odoo API layer for development without a live instance.
 *
 * Mimics the behaviour of callKw() and authenticate() using fixture data.
 * All writes are logged to the console and silently succeed.
 *
 * Activate with:  VITE_MOCK=true npm run dev
 *             or: npm run dev:mock
 */

import { BILLS, BILL_LINES, VENDORS, LABELS, EVENTS, EVENT_ITEMS } from './fixtures.js';

// Simulate a small network delay so loading states are visible
const DELAY_MS = 300;
const delay = (ms = DELAY_MS) => new Promise((r) => setTimeout(r, ms));

export async function mockAuthenticate(db, login, _password) {
  await delay(400);
  console.info('[mock] authenticate()', { db, login, password: '***' });
  // Accept any credentials in mock mode
  return { uid: 1, name: 'Mock User', db };
}

export async function mockCallKw(model, method, args = [], _kwargs = {}) {
  await delay();

  const logPrefix = `[mock] ${model}.${method}`;

  // ── Reads ────────────────────────────────────────────────

  if (method === 'search_read') {
    switch (model) {
      case 'account.move': {
        console.info(logPrefix, '→', BILLS.length, 'bills');
        return [...BILLS];
      }

      case 'account.analytic.account': {
        console.info(logPrefix, '→', EVENTS.length, 'events');
        return [...EVENTS];
      }

      case 'account.move.line': {
        const domain = args[0] ?? [];

        // Events feature: lines tagged to an analytic account (event).
        const analyticFilter = domain.find(
          (f) => Array.isArray(f) && f[0] === 'analytic_account_id' && f[1] === '='
        );
        if (analyticFilter) {
          const eventId = analyticFilter[2];
          const items = EVENT_ITEMS[eventId] ?? [];
          console.info(logPrefix, '→', items.length, 'items for event', eventId);
          return [...items];
        }

        // Otherwise: bill lines by id. Domain: [['id', 'in', [...]], ...]
        const idFilter = domain.find((f) => Array.isArray(f) && f[0] === 'id' && f[1] === 'in');
        const ids = idFilter?.[2] ?? [];

        // Collect all matching lines across all bill line sets
        const allLines = Object.values(BILL_LINES).flat();
        const lines = ids.length > 0
          ? allLines.filter((l) => ids.includes(l.id) && l.display_type === 'product')
          : allLines.filter((l) => l.display_type === 'product');

        console.info(logPrefix, '→', lines.length, 'lines for ids', ids);
        return lines;
      }

      case 'res.partner': {
        console.info(logPrefix, '→', VENDORS.length, 'vendors');
        return [...VENDORS];
      }

      case 'account.account': {
        console.info(logPrefix, '→', LABELS.length, 'labels');
        return [...LABELS];
      }

      default:
        console.warn(logPrefix, '— unhandled model, returning []');
        return [];
    }
  }

  // ── Writes (log and succeed silently) ───────────────────

  if (method === 'write') {
    const [ids, values] = args;
    console.info(logPrefix, '✓ write', { ids, values });
    return true;
  }

  if (method === 'create') {
    console.info(logPrefix, '✓ create', args);
    return 999;
  }

  // Fallthrough
  console.warn(logPrefix, '— unhandled method, returning true');
  return true;
}
