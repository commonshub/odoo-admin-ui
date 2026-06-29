import { callKw } from './odoo.js';

const BILL_FIELDS = [
  'id', 'name', 'ref', 'invoice_date', 'partner_id',
  'amount_total', 'amount_untaxed', 'currency_id',
  'state', 'invoice_line_ids', 'x_verified', 'invoice_origin',
  'narration',
];

const LINE_FIELDS = [
  'id', 'name', 'quantity', 'price_unit', 'price_subtotal',
  'tax_ids', 'account_id', 'product_id', 'x_label_id',
];

/**
 * Fetch all draft vendor bills (PEPPOL-sourced) that have not been verified yet.
 * Excluding x_verified keeps confirmed bills from reappearing in the queue on reload.
 */
export async function fetchBills() {
  const domain = [
    ['move_type', '=', 'in_invoice'],
    ['state', '=', 'draft'],
    ['x_verified', '=', false],
  ];

  const bills = await callKw('account.move', 'search_read', [domain], {
    fields: BILL_FIELDS,
    order: 'invoice_date asc, id asc',
    limit: 100,
  });

  return bills;
}

/**
 * Fetch line items for a specific bill
 */
export async function fetchBillLines(lineIds) {
  if (!lineIds || lineIds.length === 0) return [];

  return callKw('account.move.line', 'search_read', [
    [['id', 'in', lineIds], ['display_type', '=', 'product']],
  ], {
    fields: LINE_FIELDS,
  });
}

/**
 * Fetch all supplier partners for the vendor picker
 */
export async function fetchVendors() {
  return callKw('res.partner', 'search_read', [
    [['supplier_rank', '>', 0], ['active', '=', true]],
  ], {
    fields: ['id', 'name', 'vat', 'country_id'],
    order: 'name asc',
    limit: 500,
  });
}

/**
 * Fetch labels - uses account.account (expense accounts) as labels
 * Adjust domain to match your chart of accounts structure
 */
export async function fetchLabels() {
  return callKw('account.account', 'search_read', [
    [
      ['account_type', 'in', ['expense', 'expense_depreciation', 'expense_direct_cost']],
      ['deprecated', '=', false],
    ],
  ], {
    fields: ['id', 'name', 'code'],
    order: 'code asc',
    limit: 200,
  });
}

/**
 * Save verification data back to Odoo.
 *
 * Lines are written FIRST (batched — one write per distinct account, since
 * Odoo's write applies the same values to every id in the list), and the bill
 * header — including x_verified — is written LAST. This way a mid-save failure
 * never leaves a bill marked verified while its lines are only partially
 * labelled: x_verified is only set once every line write has succeeded.
 */
export async function saveBillVerification(billId, { vendorId, lines }) {
  // Group line ids by the account they should be written to.
  const idsByAccount = new Map();
  for (const line of lines) {
    if (!line.labelId) continue;
    const group = idsByAccount.get(line.labelId);
    if (group) {
      group.push(line.id);
    } else {
      idsByAccount.set(line.labelId, [line.id]);
    }
  }

  // Write line labels first — one batched call per distinct account.
  for (const [accountId, ids] of idsByAccount) {
    await callKw('account.move.line', 'write', [
      ids,
      { account_id: accountId },
    ]);
  }

  // Only now mark the bill as verified.
  await callKw('account.move', 'write', [
    [billId],
    {
      partner_id: vendorId,
      x_verified: true,
    },
  ]);

  return true;
}

/**
 * Skip a bill (mark it for later without verifying)
 */
export async function skipBill(billId) {
  // Just a no-op in terms of API — we track skipped state locally
  return billId;
}
