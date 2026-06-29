/**
 * Tests for the canConfirm validation gate.
 *
 * This logic lives in BillDetail.jsx but is pure enough to extract and test
 * independently. It is the critical gate that prevents saving an incomplete
 * bill to Odoo.
 *
 * Rules:
 *  - canConfirm = vendorOk && allLinesLabelled && !isConfirmed && !isSaving
 *  - vendorOk: edit.vendorId is a truthy value (non-null, non-zero, non-empty)
 *  - allLinesLabelled: edit.lines is non-empty AND every line has a truthy labelId
 *  - A bill with zero lines is NOT considered ready (allLinesLabelled = false)
 *  - isConfirmed blocks re-confirming an already-confirmed bill
 */

import { describe, it, expect } from 'vitest';

// ── Pure implementation of the validation logic ────────────
// Extracted from BillDetail.jsx so it can be unit-tested without React.

function deriveCanConfirm({ edit, isConfirmed, isSaving = false }) {
  const vendorOk = !!edit.vendorId;
  const allLinesLabelled =
    edit.lines.length > 0 && edit.lines.every((l) => !!l.labelId);
  return vendorOk && allLinesLabelled && !isConfirmed && !isSaving;
}

// ─────────────────────────────────────────────────────────

describe('canConfirm validation', () => {
  const fullyReadyEdit = {
    vendorId: 42,
    lines: [
      { id: 101, labelId: 600 },
      { id: 102, labelId: 601 },
    ],
  };

  it('is true when vendor is set and all lines are labelled', () => {
    expect(deriveCanConfirm({ edit: fullyReadyEdit, isConfirmed: false })).toBe(true);
  });

  it('is false when vendorId is null', () => {
    const edit = { ...fullyReadyEdit, vendorId: null };
    expect(deriveCanConfirm({ edit, isConfirmed: false })).toBe(false);
  });

  it('is false when vendorId is 0 (falsy Odoo id)', () => {
    const edit = { ...fullyReadyEdit, vendorId: 0 };
    expect(deriveCanConfirm({ edit, isConfirmed: false })).toBe(false);
  });

  it('is false when any line is missing a label', () => {
    const edit = {
      vendorId: 42,
      lines: [
        { id: 101, labelId: 600 },
        { id: 102, labelId: null },   // ← unlabelled
      ],
    };
    expect(deriveCanConfirm({ edit, isConfirmed: false })).toBe(false);
  });

  it('is false when lines array is empty (no lines loaded yet)', () => {
    const edit = { vendorId: 42, lines: [] };
    expect(deriveCanConfirm({ edit, isConfirmed: false })).toBe(false);
  });

  it('is false when the bill is already confirmed', () => {
    expect(deriveCanConfirm({ edit: fullyReadyEdit, isConfirmed: true })).toBe(false);
  });

  it('is false while a save is in progress', () => {
    expect(
      deriveCanConfirm({ edit: fullyReadyEdit, isConfirmed: false, isSaving: true })
    ).toBe(false);
  });

  it('is false when both vendor and labels are missing', () => {
    const edit = { vendorId: null, lines: [{ id: 101, labelId: null }] };
    expect(deriveCanConfirm({ edit, isConfirmed: false })).toBe(false);
  });

  it('is true for a bill with a single line that has a label', () => {
    const edit = { vendorId: 1, lines: [{ id: 101, labelId: 500 }] };
    expect(deriveCanConfirm({ edit, isConfirmed: false })).toBe(true);
  });

  it('is true for a bill with many lines all labelled', () => {
    const edit = {
      vendorId: 1,
      lines: [1, 2, 3, 4, 5].map((n) => ({ id: 100 + n, labelId: 600 + n })),
    };
    expect(deriveCanConfirm({ edit, isConfirmed: false })).toBe(true);
  });

  it('is false when the last line in a long list is unlabelled', () => {
    const edit = {
      vendorId: 1,
      lines: [
        { id: 101, labelId: 601 },
        { id: 102, labelId: 602 },
        { id: 103, labelId: 603 },
        { id: 104, labelId: null },   // ← only one missing
      ],
    };
    expect(deriveCanConfirm({ edit, isConfirmed: false })).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────

describe('vendorOk edge cases', () => {
  const labelledLines = [{ id: 101, labelId: 500 }];

  it('accepts any positive integer as a valid vendor id', () => {
    [1, 42, 9999].forEach((vendorId) => {
      const edit = { vendorId, lines: labelledLines };
      expect(deriveCanConfirm({ edit, isConfirmed: false })).toBe(true);
    });
  });

  it('rejects falsy vendor ids: null, 0, undefined, empty string', () => {
    [null, 0, undefined, ''].forEach((vendorId) => {
      const edit = { vendorId, lines: labelledLines };
      expect(deriveCanConfirm({ edit, isConfirmed: false })).toBe(false);
    });
  });
});

// ─────────────────────────────────────────────────────────

describe('allLinesLabelled edge cases', () => {
  const readyEdit = (lines) => ({ vendorId: 1, lines });

  it('a labelId of 0 is treated as missing (falsy)', () => {
    const edit = readyEdit([{ id: 101, labelId: 0 }]);
    expect(deriveCanConfirm({ edit, isConfirmed: false })).toBe(false);
  });

  it('a labelId of false is treated as missing', () => {
    const edit = readyEdit([{ id: 101, labelId: false }]);
    expect(deriveCanConfirm({ edit, isConfirmed: false })).toBe(false);
  });

  it('a labelId of a valid positive integer is accepted', () => {
    const edit = readyEdit([{ id: 101, labelId: 1 }]);
    expect(deriveCanConfirm({ edit, isConfirmed: false })).toBe(true);
  });
});
