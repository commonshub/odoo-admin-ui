/**
 * Tests for the event finance summary — the core logic behind the Events page.
 *
 * Rules under test:
 *  - revenue = sum of invoice item amounts; cost = sum of cost item amounts
 *  - profit = revenue - cost (negative = loss)
 *  - outstandingIn  = residual of UNPAID invoice items (money still to collect)
 *  - outstandingOut = residual of UNPAID cost items (money still to pay)
 *  - paid items never contribute to outstanding totals
 *  - residual falls back to the full amount when not explicitly set
 *  - paymentStatus: settled / awaiting-income / payable / open
 *  - empty events are break-even and settled
 */

import { describe, it, expect } from 'vitest';
import { summarizeEvent, derivePaymentStatus, paymentStatusMeta } from '../utils/eventSummary.js';

const invoice = (amount, paid, residual) => ({ kind: 'invoice', amount, paid, residual });
const cost = (amount, paid, residual) => ({ kind: 'cost', amount, paid, residual });

describe('summarizeEvent — revenue / cost / profit', () => {
  it('sums revenue and cost separately', () => {
    const s = summarizeEvent({ items: [invoice(1000, true), invoice(500, true), cost(300, true)] });
    expect(s.revenue).toBe(1500);
    expect(s.cost).toBe(300);
  });

  it('reports a profit when revenue exceeds cost', () => {
    const s = summarizeEvent({ items: [invoice(1000, true), cost(400, true)] });
    expect(s.profit).toBe(600);
    expect(s.isProfit).toBe(true);
  });

  it('reports a loss when cost exceeds revenue', () => {
    const s = summarizeEvent({ items: [invoice(200, true), cost(500, true)] });
    expect(s.profit).toBe(-300);
    expect(s.isProfit).toBe(false);
  });

  it('computes margin as profit / revenue', () => {
    const s = summarizeEvent({ items: [invoice(1000, true), cost(250, true)] });
    expect(s.margin).toBeCloseTo(0.75);
  });

  it('margin is 0 when there is no revenue', () => {
    const s = summarizeEvent({ items: [cost(100, true)] });
    expect(s.margin).toBe(0);
  });
});

describe('summarizeEvent — outstanding payments', () => {
  it('counts unpaid invoice items as money to collect', () => {
    const s = summarizeEvent({ items: [invoice(5000, false, 5000), invoice(1200, true)] });
    expect(s.outstandingIn).toBe(5000);
    expect(s.outstandingOut).toBe(0);
  });

  it('counts unpaid cost items as money to pay', () => {
    const s = summarizeEvent({ items: [cost(700, false, 700), cost(95, true)] });
    expect(s.outstandingOut).toBe(700);
    expect(s.outstandingIn).toBe(0);
  });

  it('paid items contribute nothing to outstanding totals', () => {
    const s = summarizeEvent({ items: [invoice(1000, true), cost(400, true)] });
    expect(s.outstandingIn).toBe(0);
    expect(s.outstandingOut).toBe(0);
    expect(s.settled).toBe(true);
  });

  it('falls back to the full amount when residual is omitted on an unpaid item', () => {
    const s = summarizeEvent({ items: [invoice(800, false)] });
    expect(s.outstandingIn).toBe(800);
  });

  it('respects a partial residual on an unpaid item', () => {
    const s = summarizeEvent({ items: [cost(1000, false, 250)] });
    expect(s.outstandingOut).toBe(250);
  });

  it('tracks both directions at once', () => {
    const s = summarizeEvent({ items: [invoice(1200, false, 1200), cost(480, false, 480)] });
    expect(s.outstandingIn).toBe(1200);
    expect(s.outstandingOut).toBe(480);
    expect(s.settled).toBe(false);
  });
});

describe('summarizeEvent — payment status', () => {
  it('is settled when nothing is outstanding', () => {
    expect(summarizeEvent({ items: [invoice(100, true)] }).paymentStatus).toBe('settled');
  });

  it('is awaiting-income when only income is outstanding', () => {
    expect(summarizeEvent({ items: [invoice(100, false, 100)] }).paymentStatus).toBe('awaiting-income');
  });

  it('is payable when only cost is outstanding', () => {
    expect(summarizeEvent({ items: [cost(100, false, 100)] }).paymentStatus).toBe('payable');
  });

  it('is open when both directions are outstanding', () => {
    const s = summarizeEvent({ items: [invoice(100, false, 100), cost(50, false, 50)] });
    expect(s.paymentStatus).toBe('open');
  });
});

describe('summarizeEvent — edge cases', () => {
  it('handles an event with no items (break-even, settled)', () => {
    const s = summarizeEvent({ items: [] });
    expect(s.revenue).toBe(0);
    expect(s.cost).toBe(0);
    expect(s.profit).toBe(0);
    expect(s.isProfit).toBe(true);
    expect(s.settled).toBe(true);
    expect(s.paymentStatus).toBe('settled');
  });

  it('handles a missing items array without throwing', () => {
    expect(() => summarizeEvent({})).not.toThrow();
    expect(summarizeEvent({}).revenue).toBe(0);
  });

  it('splits items into invoiceItems and costItems', () => {
    const s = summarizeEvent({ items: [invoice(100, true), cost(50, true), invoice(20, true)] });
    expect(s.invoiceItems).toHaveLength(2);
    expect(s.costItems).toHaveLength(1);
  });
});

describe('derivePaymentStatus', () => {
  it('maps the four combinations', () => {
    expect(derivePaymentStatus(0, 0)).toBe('settled');
    expect(derivePaymentStatus(10, 0)).toBe('awaiting-income');
    expect(derivePaymentStatus(0, 10)).toBe('payable');
    expect(derivePaymentStatus(10, 10)).toBe('open');
  });
});

describe('paymentStatusMeta', () => {
  it('returns a label and tone for each status', () => {
    expect(paymentStatusMeta('settled')).toEqual({ label: 'Settled', tone: 'ok' });
    expect(paymentStatusMeta('payable').tone).toBe('warn');
    expect(paymentStatusMeta('awaiting-income').tone).toBe('info');
  });

  it('falls back to "open" for an unknown status', () => {
    expect(paymentStatusMeta('nonsense').label).toBe('Open');
  });
});
