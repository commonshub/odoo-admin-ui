/**
 * Single source of truth for how bills are grouped and ordered in the queue.
 *
 * Both BillQueue (what's drawn) and navigateBill (what ↑/↓ steps through) use
 * these helpers, so the on-screen order and the keyboard order can never drift.
 *
 * Each bill lands in exactly ONE group. Confirmed takes precedence over skipped,
 * so even if a bill ends up in both Sets (e.g. it was skipped and later
 * confirmed) it is shown once, as confirmed — never duplicated.
 */

export function groupBills(bills, confirmed, skipped) {
  const pending = [];
  const skippedGroup = [];
  const done = [];
  for (const b of bills) {
    if (confirmed.has(b.id)) done.push(b);
    else if (skipped.has(b.id)) skippedGroup.push(b);
    else pending.push(b);
  }
  return { pending, skipped: skippedGroup, done };
}

/** Flattened queue order: pending → skipped → confirmed. */
export function orderedBills(bills, confirmed, skipped) {
  const { pending, skipped: skippedGroup, done } = groupBills(bills, confirmed, skipped);
  return [...pending, ...skippedGroup, ...done];
}
