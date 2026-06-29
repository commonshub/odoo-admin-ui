/**
 * Tests for the bills API layer.
 *
 * We mock callKw (the Odoo JSON-RPC wrapper) and assert that:
 *  1. saveBillVerification writes the correct fields to account.move
 *  2. saveBillVerification writes account_id for every line that has a label
 *  3. saveBillVerification skips write calls for lines without a label
 *  4. saveBillVerification always marks x_verified = true
 *  5. fetchBillLines returns [] immediately for empty/null lineIds
 *  6. The bill domain always filters for draft vendor bills (in_invoice + draft)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Mock odoo.js before importing bills.js ─────────────────
vi.mock('../api/odoo.js', () => ({
  callKw: vi.fn(),
}));

import { callKw } from '../api/odoo.js';
import {
  saveBillVerification,
  fetchBillLines,
  fetchBills,
  fetchVendors,
  fetchLabels,
} from '../api/bills.js';

beforeEach(() => {
  vi.clearAllMocks();
  callKw.mockResolvedValue(true);
});

// ─────────────────────────────────────────────────────────

describe('saveBillVerification', () => {
  it('writes partner_id and x_verified to account.move', async () => {
    await saveBillVerification(42, {
      vendorId: 7,
      lines: [],
    });

    // First call must be the bill header write
    const [model, method, args] = callKw.mock.calls[0];
    expect(model).toBe('account.move');
    expect(method).toBe('write');
    expect(args[0]).toEqual([42]);         // ids array
    expect(args[1].partner_id).toBe(7);
    expect(args[1].x_verified).toBe(true);
  });

  it('writes account_id for each line that has a labelId', async () => {
    await saveBillVerification(1, {
      vendorId: 5,
      lines: [
        { id: 101, labelId: 600 },
        { id: 102, labelId: 601 },
      ],
    });

    // Find all account.move.line write calls
    const lineCalls = callKw.mock.calls.filter(
      ([model, method]) => model === 'account.move.line' && method === 'write'
    );

    expect(lineCalls).toHaveLength(2);

    const [, , args101] = lineCalls[0];
    expect(args101[0]).toEqual([101]);
    expect(args101[1].account_id).toBe(600);

    const [, , args102] = lineCalls[1];
    expect(args102[0]).toEqual([102]);
    expect(args102[1].account_id).toBe(601);
  });

  it('skips the write call for lines without a labelId', async () => {
    await saveBillVerification(1, {
      vendorId: 5,
      lines: [
        { id: 101, labelId: null },    // no label — should be skipped
        { id: 102, labelId: 600 },     // has label — should be written
      ],
    });

    const lineCalls = callKw.mock.calls.filter(
      ([model, method]) => model === 'account.move.line' && method === 'write'
    );

    expect(lineCalls).toHaveLength(1);
    expect(lineCalls[0][2][0]).toEqual([102]);
  });

  it('still writes the bill header even when there are no lines', async () => {
    await saveBillVerification(99, { vendorId: 3, lines: [] });

    expect(callKw).toHaveBeenCalledTimes(1);
    const [model, method] = callKw.mock.calls[0];
    expect(model).toBe('account.move');
    expect(method).toBe('write');
  });

  it('returns true on success', async () => {
    const result = await saveBillVerification(1, { vendorId: 1, lines: [] });
    expect(result).toBe(true);
  });

  it('propagates errors from callKw', async () => {
    callKw.mockRejectedValueOnce(new Error('Odoo connection refused'));
    await expect(
      saveBillVerification(1, { vendorId: 1, lines: [] })
    ).rejects.toThrow('Odoo connection refused');
  });
});

// ─────────────────────────────────────────────────────────

describe('fetchBillLines', () => {
  it('returns an empty array without calling Odoo when lineIds is empty', async () => {
    const result = await fetchBillLines([]);
    expect(result).toEqual([]);
    expect(callKw).not.toHaveBeenCalled();
  });

  it('returns an empty array without calling Odoo when lineIds is null', async () => {
    const result = await fetchBillLines(null);
    expect(result).toEqual([]);
    expect(callKw).not.toHaveBeenCalled();
  });

  it('returns an empty array without calling Odoo when lineIds is undefined', async () => {
    const result = await fetchBillLines(undefined);
    expect(result).toEqual([]);
    expect(callKw).not.toHaveBeenCalled();
  });

  it('calls search_read on account.move.line with the given ids', async () => {
    callKw.mockResolvedValueOnce([{ id: 101 }]);
    await fetchBillLines([101, 102]);

    const [model, method, args] = callKw.mock.calls[0];
    expect(model).toBe('account.move.line');
    expect(method).toBe('search_read');

    // Domain should filter by id and display_type = product
    const domain = args[0];
    expect(domain).toContainEqual(['id', 'in', [101, 102]]);
    expect(domain).toContainEqual(['display_type', '=', 'product']);
  });
});

// ─────────────────────────────────────────────────────────

describe('fetchBills', () => {
  it('queries account.move with move_type = in_invoice', async () => {
    callKw.mockResolvedValueOnce([]);
    await fetchBills();

    const [model, method, args] = callKw.mock.calls[0];
    expect(model).toBe('account.move');
    expect(method).toBe('search_read');

    const domain = args[0];
    expect(domain).toContainEqual(['move_type', '=', 'in_invoice']);
  });

  it('filters for draft bills only', async () => {
    callKw.mockResolvedValueOnce([]);
    await fetchBills();

    const domain = callKw.mock.calls[0][2][0];
    expect(domain).toContainEqual(['state', '=', 'draft']);
  });
});

// ─────────────────────────────────────────────────────────

describe('fetchVendors', () => {
  it('queries res.partner with supplier_rank > 0', async () => {
    callKw.mockResolvedValueOnce([]);
    await fetchVendors();

    const [model, , args] = callKw.mock.calls[0];
    expect(model).toBe('res.partner');

    const domain = args[0];
    expect(domain).toContainEqual(['supplier_rank', '>', 0]);
    expect(domain).toContainEqual(['active', '=', true]);
  });
});

// ─────────────────────────────────────────────────────────

describe('fetchLabels', () => {
  it('queries account.account for expense account types only', async () => {
    callKw.mockResolvedValueOnce([]);
    await fetchLabels();

    const [model, , args] = callKw.mock.calls[0];
    expect(model).toBe('account.account');

    const domain = args[0];
    const typeFilter = domain.find(
      (f) => Array.isArray(f) && f[0] === 'account_type'
    );
    expect(typeFilter[1]).toBe('in');
    expect(typeFilter[2]).toContain('expense');
  });

  it('excludes deprecated accounts', async () => {
    callKw.mockResolvedValueOnce([]);
    await fetchLabels();

    const domain = callKw.mock.calls[0][2][0];
    expect(domain).toContainEqual(['deprecated', '=', false]);
  });
});
