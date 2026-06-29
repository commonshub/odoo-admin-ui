/**
 * Pure summary logic for an event's finances.
 *
 * An event carries `items`, each either an invoice item (revenue — money the
 * hub bills out) or a cost item (money the hub owes). From those we derive:
 *  - revenue / cost / profit (loss when negative)
 *  - outstandingIn  — invoiced money not yet received
 *  - outstandingOut — billed cost not yet paid
 *  - paymentStatus  — settled / awaiting-income / payable / open
 *
 * Kept free of any Odoo/React dependency so it can be unit-tested directly.
 */

function sum(arr, pick) {
  return arr.reduce((total, x) => total + (Number(pick(x)) || 0), 0);
}

function residualOf(item) {
  // When unpaid, fall back to the full amount if no explicit residual is given.
  return item.paid ? 0 : (item.residual ?? item.amount);
}

export function derivePaymentStatus(outstandingIn, outstandingOut) {
  if (outstandingIn > 0 && outstandingOut > 0) return 'open';
  if (outstandingIn > 0) return 'awaiting-income';
  if (outstandingOut > 0) return 'payable';
  return 'settled';
}

export function summarizeEvent(event) {
  const items = event?.items ?? [];
  const invoiceItems = items.filter((i) => i.kind === 'invoice');
  const costItems = items.filter((i) => i.kind === 'cost');

  const revenue = sum(invoiceItems, (i) => i.amount);
  const cost = sum(costItems, (i) => i.amount);
  const profit = revenue - cost;

  const outstandingIn = sum(invoiceItems.filter((i) => !i.paid), residualOf);
  const outstandingOut = sum(costItems.filter((i) => !i.paid), residualOf);

  return {
    invoiceItems,
    costItems,
    revenue,
    cost,
    profit,
    isProfit: profit >= 0,
    margin: revenue > 0 ? profit / revenue : 0,
    outstandingIn,
    outstandingOut,
    settled: outstandingIn === 0 && outstandingOut === 0,
    paymentStatus: derivePaymentStatus(outstandingIn, outstandingOut),
  };
}

const STATUS_META = {
  settled:           { label: 'Settled',         tone: 'ok' },
  'awaiting-income': { label: 'Awaiting income', tone: 'info' },
  payable:           { label: 'Payable',         tone: 'warn' },
  open:              { label: 'Open',            tone: 'warn' },
};

export function paymentStatusMeta(status) {
  return STATUS_META[status] ?? STATUS_META.open;
}
