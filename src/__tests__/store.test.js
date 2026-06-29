/**
 * Tests for useBillStore — the core state machine of the app.
 *
 * Business rules under test:
 *  1. setBills auto-selects the first bill, but never overwrites an existing selection
 *  2. setCurrentLines seeds edit state from Odoo account_id; never clobbers prior edits
 *  3. setEditVendor / setEditLineLabel mutate only the targeted bill/line
 *  4. confirmBill advances to the next pending bill; marks bill confirmed
 *  5. skipCurrentBill defers the bill; advances to next pending
 *  6. After all bills confirmed, currentBillId becomes null
 *  7. navigateBill respects list boundaries (no wrap-around)
 *  8. getPendingBills excludes confirmed AND skipped bills
 *  9. getEditForBill returns a safe default for unseen bills
 * 10. Skipped bills can be revisited and confirmed later
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useBillStore } from '../store/useBillStore.js';

// ── Helpers ────────────────────────────────────────────────

function makeBill(id, overrides = {}) {
  return {
    id,
    name: `INV/2024/${String(id).padStart(5, '0')}`,
    partner_id: [id * 10, `Vendor ${id}`],
    invoice_date: '2024-06-01',
    amount_total: 1000 * id,
    amount_untaxed: 826 * id,
    currency_id: [1, '€'],
    invoice_line_ids: [id * 100, id * 100 + 1],
    ...overrides,
  };
}

function makeLine(id, accountId = null) {
  return {
    id,
    name: `Line ${id}`,
    quantity: 1,
    price_unit: 100,
    price_subtotal: 100,
    account_id: accountId ? [accountId, `Account ${accountId}`] : false,
  };
}

// Reset store to initial state before each test
function resetStore() {
  useBillStore.setState({
    isAuthenticated: false,
    authError: null,
    bills: [],
    vendors: [],
    labels: [],
    loading: false,
    error: null,
    currentBillId: null,
    currentLines: [],
    edits: {},
    confirmed: new Set(),
    skipped: new Set(),
  });
}

// ── Test suites ────────────────────────────────────────────

describe('setBills', () => {
  beforeEach(resetStore);

  it('selects the first bill when none is currently selected', () => {
    const bills = [makeBill(1), makeBill(2), makeBill(3)];
    useBillStore.getState().setBills(bills);
    expect(useBillStore.getState().currentBillId).toBe(1);
  });

  it('does NOT overwrite an existing selection', () => {
    useBillStore.setState({ currentBillId: 99 });
    useBillStore.getState().setBills([makeBill(1), makeBill(2)]);
    expect(useBillStore.getState().currentBillId).toBe(99);
  });

  it('sets currentBillId to null when given an empty array', () => {
    useBillStore.getState().setBills([]);
    expect(useBillStore.getState().currentBillId).toBeNull();
  });

  it('stores all bills', () => {
    const bills = [makeBill(1), makeBill(2)];
    useBillStore.getState().setBills(bills);
    expect(useBillStore.getState().bills).toHaveLength(2);
  });
});

// ─────────────────────────────────────────────────────────

describe('setCurrentLines', () => {
  beforeEach(resetStore);

  it('seeds edit.lines from account_id when no prior edit exists', () => {
    useBillStore.setState({ currentBillId: 1 });
    const lines = [makeLine(101, 500), makeLine(102, 600)];
    useBillStore.getState().setCurrentLines(lines);

    const edit = useBillStore.getState().edits[1];
    expect(edit.lines).toEqual([
      { id: 101, labelId: 500 },
      { id: 102, labelId: 600 },
    ]);
  });

  it('uses null labelId when line has no account_id', () => {
    useBillStore.setState({ currentBillId: 1 });
    useBillStore.getState().setCurrentLines([makeLine(101)]);

    const edit = useBillStore.getState().edits[1];
    expect(edit.lines[0].labelId).toBeNull();
  });

  it('preserves prior edit.lines when they already exist (does not overwrite)', () => {
    useBillStore.setState({
      currentBillId: 1,
      edits: { 1: { vendorId: 77, lines: [{ id: 101, labelId: 999 }] } },
    });
    // Simulate re-loading lines from Odoo with a different account_id
    useBillStore.getState().setCurrentLines([makeLine(101, 111)]);

    const edit = useBillStore.getState().edits[1];
    // The user's prior choice (999) must survive
    expect(edit.lines[0].labelId).toBe(999);
    expect(edit.vendorId).toBe(77);
  });
});

// ─────────────────────────────────────────────────────────

describe('setEditVendor', () => {
  beforeEach(resetStore);

  it('sets the vendor for the specified bill', () => {
    useBillStore.setState({ edits: {} });
    useBillStore.getState().setEditVendor(1, 42);
    expect(useBillStore.getState().edits[1].vendorId).toBe(42);
  });

  it('does not affect other bills', () => {
    useBillStore.setState({ edits: { 2: { vendorId: 99, lines: [] } } });
    useBillStore.getState().setEditVendor(1, 42);
    expect(useBillStore.getState().edits[2].vendorId).toBe(99);
  });

  it('can change vendor to a different id', () => {
    useBillStore.setState({ edits: { 1: { vendorId: 10, lines: [] } } });
    useBillStore.getState().setEditVendor(1, 20);
    expect(useBillStore.getState().edits[1].vendorId).toBe(20);
  });
});

// ─────────────────────────────────────────────────────────

describe('setEditLineLabel', () => {
  beforeEach(resetStore);

  it('updates the correct line label', () => {
    useBillStore.setState({
      edits: {
        1: {
          vendorId: 10,
          lines: [
            { id: 101, labelId: null },
            { id: 102, labelId: null },
          ],
        },
      },
    });
    useBillStore.getState().setEditLineLabel(1, 102, 500);

    const lines = useBillStore.getState().edits[1].lines;
    expect(lines.find((l) => l.id === 101).labelId).toBeNull(); // unchanged
    expect(lines.find((l) => l.id === 102).labelId).toBe(500);   // updated
  });

  it('preserves the vendorId when updating a line', () => {
    useBillStore.setState({
      edits: { 1: { vendorId: 77, lines: [{ id: 101, labelId: null }] } },
    });
    useBillStore.getState().setEditLineLabel(1, 101, 500);
    expect(useBillStore.getState().edits[1].vendorId).toBe(77);
  });

  it('handles missing edit entry gracefully (no crash)', () => {
    useBillStore.setState({ edits: {} });
    // Bill 1 has no edit yet — should not throw
    expect(() => {
      useBillStore.getState().setEditLineLabel(1, 101, 500);
    }).not.toThrow();
  });
});

// ─────────────────────────────────────────────────────────

describe('confirmBill', () => {
  beforeEach(resetStore);

  it('adds the bill to the confirmed set', () => {
    useBillStore.setState({ bills: [makeBill(1)], currentBillId: 1 });
    useBillStore.getState().confirmBill(1);
    expect(useBillStore.getState().confirmed.has(1)).toBe(true);
  });

  it('advances to the next pending bill', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2), makeBill(3)],
      currentBillId: 1,
    });
    useBillStore.getState().confirmBill(1);
    expect(useBillStore.getState().currentBillId).toBe(2);
  });

  it('skips already-confirmed bills when advancing', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2), makeBill(3)],
      currentBillId: 1,
      confirmed: new Set([2]), // bill 2 is already done
    });
    useBillStore.getState().confirmBill(1);
    // Should skip bill 2 (already confirmed) and land on bill 3
    expect(useBillStore.getState().currentBillId).toBe(3);
  });

  it('skips skipped bills when advancing', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2), makeBill(3)],
      currentBillId: 1,
      skipped: new Set([2]),
    });
    useBillStore.getState().confirmBill(1);
    expect(useBillStore.getState().currentBillId).toBe(3);
  });

  it('sets currentBillId to null when all bills are done', () => {
    useBillStore.setState({
      bills: [makeBill(1)],
      currentBillId: 1,
    });
    useBillStore.getState().confirmBill(1);
    expect(useBillStore.getState().currentBillId).toBeNull();
  });

  it('does not alter the skipped set when confirming', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2)],
      currentBillId: 1,
      skipped: new Set([2]),
    });
    useBillStore.getState().confirmBill(1);
    expect(useBillStore.getState().skipped.has(2)).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────

describe('skipCurrentBill', () => {
  beforeEach(resetStore);

  it('adds the current bill to the skipped set', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2)],
      currentBillId: 1,
    });
    useBillStore.getState().skipCurrentBill();
    expect(useBillStore.getState().skipped.has(1)).toBe(true);
  });

  it('advances to the next pending bill', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2), makeBill(3)],
      currentBillId: 1,
    });
    useBillStore.getState().skipCurrentBill();
    expect(useBillStore.getState().currentBillId).toBe(2);
  });

  it('sets currentBillId to null when all remaining are skipped', () => {
    useBillStore.setState({
      bills: [makeBill(1)],
      currentBillId: 1,
    });
    useBillStore.getState().skipCurrentBill();
    expect(useBillStore.getState().currentBillId).toBeNull();
  });

  it('a skipped bill can be revisited via selectBill', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2)],
      currentBillId: 1,
    });
    useBillStore.getState().skipCurrentBill();
    useBillStore.getState().selectBill(1);
    expect(useBillStore.getState().currentBillId).toBe(1);
  });

  it('a skipped bill can be confirmed after being revisited', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2)],
      currentBillId: 1,
    });
    useBillStore.getState().skipCurrentBill();
    useBillStore.getState().selectBill(1);
    useBillStore.getState().confirmBill(1);
    expect(useBillStore.getState().confirmed.has(1)).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────

describe('getPendingBills', () => {
  beforeEach(resetStore);

  it('returns all bills when none are confirmed or skipped', () => {
    useBillStore.setState({ bills: [makeBill(1), makeBill(2), makeBill(3)] });
    expect(useBillStore.getState().getPendingBills()).toHaveLength(3);
  });

  it('excludes confirmed bills', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2), makeBill(3)],
      confirmed: new Set([1]),
    });
    const pending = useBillStore.getState().getPendingBills();
    expect(pending.map((b) => b.id)).toEqual([2, 3]);
  });

  it('excludes skipped bills', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2), makeBill(3)],
      skipped: new Set([2]),
    });
    const pending = useBillStore.getState().getPendingBills();
    expect(pending.map((b) => b.id)).toEqual([1, 3]);
  });

  it('excludes both confirmed and skipped', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2), makeBill(3)],
      confirmed: new Set([1]),
      skipped: new Set([3]),
    });
    const pending = useBillStore.getState().getPendingBills();
    expect(pending.map((b) => b.id)).toEqual([2]);
  });

  it('returns empty array when all bills are done', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2)],
      confirmed: new Set([1, 2]),
    });
    expect(useBillStore.getState().getPendingBills()).toHaveLength(0);
  });
});

// ─────────────────────────────────────────────────────────

describe('navigateBill', () => {
  beforeEach(resetStore);

  it('moves to the next bill', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2), makeBill(3)],
      currentBillId: 1,
    });
    useBillStore.getState().navigateBill(1);
    expect(useBillStore.getState().currentBillId).toBe(2);
  });

  it('moves to the previous bill', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2), makeBill(3)],
      currentBillId: 3,
    });
    useBillStore.getState().navigateBill(-1);
    expect(useBillStore.getState().currentBillId).toBe(2);
  });

  it('does not wrap past the first bill', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2)],
      currentBillId: 1,
    });
    useBillStore.getState().navigateBill(-1);
    expect(useBillStore.getState().currentBillId).toBe(1); // unchanged
  });

  it('does not wrap past the last bill', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2)],
      currentBillId: 2,
    });
    useBillStore.getState().navigateBill(1);
    expect(useBillStore.getState().currentBillId).toBe(2); // unchanged
  });

  it('navigates in queue order: pending first, then skipped, then confirmed', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2), makeBill(3), makeBill(4)],
      currentBillId: 1,
      confirmed: new Set([2]), // done — sorts last
      skipped: new Set([3]),   // skipped — sorts after pending
    });
    // Visual order is [1, 4 (pending), 3 (skipped), 2 (confirmed)].
    const nav = () => useBillStore.getState().navigateBill(1);
    nav();
    expect(useBillStore.getState().currentBillId).toBe(4); // next pending, not raw-order 2
    nav();
    expect(useBillStore.getState().currentBillId).toBe(3); // into skipped group
    nav();
    expect(useBillStore.getState().currentBillId).toBe(2); // into confirmed group
  });

  it('does nothing when bills list is empty', () => {
    useBillStore.setState({ bills: [], currentBillId: null });
    expect(() => useBillStore.getState().navigateBill(1)).not.toThrow();
    expect(useBillStore.getState().currentBillId).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────

describe('getEditForBill', () => {
  beforeEach(resetStore);

  it('returns a safe default for a bill with no edits', () => {
    const edit = useBillStore.getState().getEditForBill(999);
    expect(edit).toEqual({ vendorId: null, lines: [] });
  });

  it('returns the stored edit when it exists', () => {
    useBillStore.setState({
      edits: { 5: { vendorId: 42, lines: [{ id: 501, labelId: 600 }] } },
    });
    const edit = useBillStore.getState().getEditForBill(5);
    expect(edit.vendorId).toBe(42);
    expect(edit.lines[0].labelId).toBe(600);
  });
});

// ─────────────────────────────────────────────────────────

describe('confirmed/skipped Sets stay mutually exclusive', () => {
  beforeEach(resetStore);

  it('confirming a skipped bill removes it from the skipped Set', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2)],
      currentBillId: 1,
      skipped: new Set([1]),
    });
    useBillStore.getState().confirmBill(1);
    const { confirmed, skipped } = useBillStore.getState();
    expect(confirmed.has(1)).toBe(true);
    expect(skipped.has(1)).toBe(false); // no longer in both groups
  });

  it('skipping a confirmed bill removes it from the confirmed Set', () => {
    useBillStore.setState({
      bills: [makeBill(1), makeBill(2)],
      currentBillId: 1,
      confirmed: new Set([1]),
    });
    useBillStore.getState().skipCurrentBill();
    const { confirmed, skipped } = useBillStore.getState();
    expect(skipped.has(1)).toBe(true);
    expect(confirmed.has(1)).toBe(false);
  });
});
