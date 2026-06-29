import { callKw } from './odoo.js';

/**
 * Events feature.
 *
 * An "event" is modelled as an Odoo analytic account; the invoice items
 * (customer invoices) and cost items (vendor bills) tagged to that analytic
 * account make up its revenue and cost. `fetchEvents` loads each event together
 * with its tagged move lines, so the page can show profit/loss and the
 * outstanding-payment state (money still to come in, money still to go out).
 *
 * Adjust the analytic model / domain to match your Odoo setup.
 */

const EVENT_FIELDS = ['id', 'name', 'date'];

const ITEM_FIELDS = [
  'id', 'name', 'kind', 'partner', 'amount', 'paid', 'residual', 'date', 'move_name',
];

/**
 * Fetch all events, each with its invoice and cost items aggregated.
 */
export async function fetchEvents() {
  const events = await callKw('account.analytic.account', 'search_read', [
    [['active', '=', true]],
  ], { fields: EVENT_FIELDS, order: 'date desc, id desc', limit: 100 });

  // Load each event's tagged lines in parallel.
  return Promise.all(
    events.map(async (ev) => ({
      ...ev,
      items: await fetchEventItems(ev.id),
    }))
  );
}

/**
 * Fetch the posted move lines tagged to a given event (analytic account).
 * Each line is normalised to { kind: 'invoice' | 'cost', amount, paid, residual, … }.
 */
export async function fetchEventItems(eventId) {
  if (!eventId) return [];

  return callKw('account.move.line', 'search_read', [
    [
      ['analytic_account_id', '=', eventId],
      ['parent_state', '=', 'posted'],
    ],
  ], { fields: ITEM_FIELDS });
}
