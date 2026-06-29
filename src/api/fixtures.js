/**
 * Mock fixtures for development without a live Odoo instance.
 *
 * Field shapes mirror exactly what Odoo's JSON-RPC returns:
 *  - many2one fields → [id, display_name]  e.g. partner_id: [42, 'Acme']
 *  - many2many fields → [id, ...]           e.g. tax_ids: [1]
 *  - unset fields → false                   (Odoo never returns null)
 *
 * Bills cover the interesting edge cases:
 *   1. Normal bill — vendor pre-matched, lines need labelling
 *   2. Unknown vendor — partner_id is false (PEPPOL sender not in Odoo yet)
 *   3. Many lines — stress-tests the line table layout
 *   4. Single line, already labelled — should be confirmable immediately
 *   5. Large amount — tests number formatting
 *   6. No lines — edge case (header-only bill)
 */

// ── Vendors ──────────────────────────────────────────────────────────────────
export const VENDORS = [
  { id: 1,  name: 'Proximus NV',            vat: 'BE0202239951', country_id: [21, 'Belgium'] },
  { id: 2,  name: 'Bpost SA',               vat: 'BE0214928835', country_id: [21, 'Belgium'] },
  { id: 3,  name: 'Engie Electrabel',       vat: 'BE0403170701', country_id: [21, 'Belgium'] },
  { id: 4,  name: 'Sodexo Belgium SA',      vat: 'BE0401728575', country_id: [21, 'Belgium'] },
  { id: 5,  name: 'Cleanfix BVBA',          vat: 'BE0476123456', country_id: [21, 'Belgium'] },
  { id: 6,  name: 'Avocats & Partners',     vat: 'BE0542987654', country_id: [21, 'Belgium'] },
  { id: 7,  name: 'Regie der Gebouwen',     vat: 'BE0308357159', country_id: [21, 'Belgium'] },
  { id: 8,  name: 'Securitas Belgium NV',   vat: 'BE0418755093', country_id: [21, 'Belgium'] },
  { id: 9,  name: 'Telenet Business',       vat: 'BE0473416418', country_id: [21, 'Belgium'] },
  { id: 10, name: 'Office World Belgium',   vat: 'BE0899123456', country_id: [21, 'Belgium'] },
  { id: 11, name: 'Krefel NV',              vat: 'BE0426112233', country_id: [21, 'Belgium'] },
  { id: 12, name: 'Liantis VZW',            vat: 'BE0411528657', country_id: [21, 'Belgium'] },
];

// ── Labels (expense accounts — Belgian COA 6xxx) ──────────────────────────
export const LABELS = [
  { id: 601, code: '600000', name: 'Aankopen handelsgoederen' },
  { id: 602, code: '610000', name: 'Diensten en diverse goederen' },
  { id: 603, code: '611000', name: 'Huur en huurlasten' },
  { id: 604, code: '612000', name: 'Water, gas en elektriciteit' },
  { id: 605, code: '613000', name: 'Onderhoud en herstellingen' },
  { id: 606, code: '614000', name: 'Verzekeringen' },
  { id: 607, code: '615000', name: 'Kantoorbenodigdheden' },
  { id: 608, code: '616000', name: 'Publiciteit en reclame' },
  { id: 609, code: '617000', name: 'Erelonen en eregelden' },
  { id: 610, code: '618000', name: 'Telefoon en internet' },
  { id: 611, code: '619000', name: 'Diverse bedrijfskosten' },
  { id: 612, code: '620000', name: 'Bezoldigingen en sociale lasten' },
  { id: 613, code: '630000', name: 'Afschrijvingen' },
  { id: 614, code: '640000', name: 'Financiële kosten' },
];

// ── Bill line sets (keyed by bill id) ────────────────────────────────────────
export const BILL_LINES = {
  // Bill 1 — normal: some lines unlabelled
  1: [
    { id: 101, name: 'Maandelijks abonnement telefonie — juni 2024', quantity: 1, price_unit: 89.00, price_subtotal: 89.00, tax_ids: [1], account_id: [610, '618000 Telefoon en internet'], product_id: false, display_type: 'product' },
    { id: 102, name: 'Mobiel data bundle 10GB',                       quantity: 3, price_unit: 15.00, price_subtotal: 45.00, tax_ids: [1], account_id: false,                                   product_id: false, display_type: 'product' },
    { id: 103, name: 'Installatie kosten',                            quantity: 1, price_unit: 35.00, price_subtotal: 35.00, tax_ids: [1], account_id: false,                                   product_id: false, display_type: 'product' },
  ],

  // Bill 2 — unknown vendor: needs manual vendor selection
  2: [
    { id: 201, name: 'Levering elektriciteit — mei/jun 2024',   quantity: 1, price_unit: 312.40, price_subtotal: 312.40, tax_ids: [1], account_id: false, product_id: false, display_type: 'product' },
    { id: 202, name: 'Netbeheer en distributiekosten',           quantity: 1, price_unit: 48.20,  price_subtotal: 48.20,  tax_ids: [1], account_id: false, product_id: false, display_type: 'product' },
    { id: 203, name: 'Heffingen en bijdragen',                   quantity: 1, price_unit: 22.15,  price_subtotal: 22.15,  tax_ids: [1], account_id: false, product_id: false, display_type: 'product' },
  ],

  // Bill 3 — many lines: layout stress test
  3: [
    { id: 301, name: 'Dagelijkse schoonmaak kantoorruimtes',  quantity: 20, price_unit: 45.00, price_subtotal: 900.00,  tax_ids: [1], account_id: false, product_id: false, display_type: 'product' },
    { id: 302, name: 'Ramen wassen — maandelijks',            quantity: 1,  price_unit: 120.00,price_subtotal: 120.00,  tax_ids: [1], account_id: false, product_id: false, display_type: 'product' },
    { id: 303, name: 'Dieptereinig keuken',                   quantity: 2,  price_unit: 85.00, price_subtotal: 170.00,  tax_ids: [1], account_id: false, product_id: false, display_type: 'product' },
    { id: 304, name: 'Sanitaire reiniging',                   quantity: 20, price_unit: 12.00, price_subtotal: 240.00,  tax_ids: [1], account_id: false, product_id: false, display_type: 'product' },
    { id: 305, name: 'Verbruiksartikelen (zeep, papier)',     quantity: 1,  price_unit: 67.50, price_subtotal: 67.50,   tax_ids: [1], account_id: false, product_id: false, display_type: 'product' },
    { id: 306, name: 'Groenbeheer binnentuin',                quantity: 4,  price_unit: 55.00, price_subtotal: 220.00,  tax_ids: [1], account_id: false, product_id: false, display_type: 'product' },
    { id: 307, name: 'Toeslag weekendwerk 3 jun',             quantity: 1,  price_unit: 95.00, price_subtotal: 95.00,   tax_ids: [1], account_id: false, product_id: false, display_type: 'product' },
  ],

  // Bill 4 — already labelled: ready to confirm immediately
  4: [
    { id: 401, name: 'Juridisch advies — gemeenschap governance', quantity: 2, price_unit: 175.00, price_subtotal: 350.00, tax_ids: [1], account_id: [609, '617000 Erelonen en eregelden'], product_id: false, display_type: 'product' },
    { id: 402, name: 'Dossierkosten',                              quantity: 1, price_unit: 45.00,  price_subtotal: 45.00,  tax_ids: [1], account_id: [609, '617000 Erelonen en eregelden'], product_id: false, display_type: 'product' },
  ],

  // Bill 5 — large amount: tests number formatting
  5: [
    { id: 501, name: 'Q2 2024 huurprijs Rue de la Madeleine 51', quantity: 1, price_unit: 4750.00, price_subtotal: 4750.00, tax_ids: [1], account_id: false, product_id: false, display_type: 'product' },
    { id: 502, name: 'Gemeenschappelijke lasten Q2',               quantity: 1, price_unit: 620.00,  price_subtotal: 620.00,  tax_ids: [1], account_id: false, product_id: false, display_type: 'product' },
    { id: 503, name: 'Herstellingen — airco unit 2e verdieping',   quantity: 1, price_unit: 385.00,  price_subtotal: 385.00,  tax_ids: [1], account_id: false, product_id: false, display_type: 'product' },
  ],

  // Bill 6 — no product lines (header-only edge case)
  6: [],
};

// ── Events ────────────────────────────────────────────────────────────────────
// An event aggregates invoice items (revenue) and cost items (expenses) tagged
// to it. `paid` flags whether the item is settled; unpaid items are outstanding
// (residual defaults to the full amount). The set covers the interesting cases:
//   1. Profit, owes money out (one cost unpaid)
//   2. Profit, but waiting on a large grant (income outstanding)
//   3. Loss, owes money out
//   4. Loss, fully settled
//   5. Profit, both income and cost outstanding
//   6. No items yet (upcoming event — break-even)

export const EVENTS = [
  { id: 201, name: 'Stacks Builders Meetup — June', date: '2024-06-12' },
  { id: 202, name: 'Hackathon Weekend',             date: '2024-05-25' },
  { id: 203, name: 'Governance Workshop',           date: '2024-06-03' },
  { id: 204, name: 'Summer BBQ — Community',        date: '2024-06-21' },
  { id: 205, name: 'Coworking Memberships — Q2',    date: '2024-04-01' },
  { id: 206, name: 'Lightning Dev Day (upcoming)',  date: '2024-07-09' },
];

// Items keyed by event id. kind: 'invoice' (revenue) | 'cost' (expense).
export const EVENT_ITEMS = {
  // 1 — profitable, one cost still to pay
  201: [
    { id: 2011, kind: 'invoice', name: 'Sponsorship package', partner: 'Proximus NV',  amount: 1500, paid: true,  residual: 0,   date: '2024-06-01', move_name: 'INV/2024/0301' },
    { id: 2012, kind: 'invoice', name: 'Ticket sales (32×)',  partner: 'Eventbrite',    amount: 640,  paid: true,  residual: 0,   date: '2024-06-12', move_name: 'INV/2024/0302' },
    { id: 2013, kind: 'cost',    name: 'Catering & drinks',   partner: 'Sodexo Belgium SA', amount: 420, paid: true, residual: 0, date: '2024-06-12', move_name: 'BILL/2024/0401' },
    { id: 2014, kind: 'cost',    name: 'AV equipment rental', partner: 'Krefel NV',     amount: 180,  paid: false, residual: 180, date: '2024-06-12', move_name: 'BILL/2024/0402' },
  ],

  // 2 — profitable on paper, but the grant income is outstanding
  202: [
    { id: 2021, kind: 'invoice', name: 'Innovation grant',    partner: 'Regie der Gebouwen', amount: 5000, paid: false, residual: 5000, date: '2024-05-20', move_name: 'INV/2024/0303' },
    { id: 2022, kind: 'invoice', name: 'Participant tickets', partner: 'Eventbrite',    amount: 1200, paid: true,  residual: 0,   date: '2024-05-25', move_name: 'INV/2024/0304' },
    { id: 2023, kind: 'cost',    name: 'Catering (weekend)',  partner: 'Sodexo Belgium SA', amount: 1800, paid: true, residual: 0, date: '2024-05-25', move_name: 'BILL/2024/0403' },
    { id: 2024, kind: 'cost',    name: 'Prize pool',          partner: 'Office World Belgium', amount: 2000, paid: true, residual: 0, date: '2024-05-26', move_name: 'BILL/2024/0404' },
    { id: 2025, kind: 'cost',    name: 'Deep clean',          partner: 'Cleanfix BVBA', amount: 350,  paid: true,  residual: 0,   date: '2024-05-27', move_name: 'BILL/2024/0405' },
  ],

  // 3 — loss, with a legal bill still to pay
  203: [
    { id: 2031, kind: 'invoice', name: 'Workshop fees (12×)', partner: 'Various attendees', amount: 480, paid: true, residual: 0, date: '2024-06-03', move_name: 'INV/2024/0305' },
    { id: 2032, kind: 'cost',    name: 'Legal facilitation',  partner: 'Avocats & Partners', amount: 700, paid: false, residual: 700, date: '2024-06-03', move_name: 'BILL/2024/0406' },
    { id: 2033, kind: 'cost',    name: 'Coffee & supplies',   partner: 'Office World Belgium', amount: 95, paid: true, residual: 0, date: '2024-06-03', move_name: 'BILL/2024/0407' },
  ],

  // 4 — loss, fully settled
  204: [
    { id: 2041, kind: 'invoice', name: 'Community donations', partner: 'Various donors', amount: 350, paid: true, residual: 0, date: '2024-06-21', move_name: 'INV/2024/0306' },
    { id: 2042, kind: 'invoice', name: 'Drinks at the bar',   partner: 'Cash sales',     amount: 220, paid: true, residual: 0, date: '2024-06-21', move_name: 'INV/2024/0307' },
    { id: 2043, kind: 'cost',    name: 'Food & BBQ supplies', partner: 'Sodexo Belgium SA', amount: 600, paid: true, residual: 0, date: '2024-06-20', move_name: 'BILL/2024/0408' },
    { id: 2044, kind: 'cost',    name: 'Live music',          partner: 'Local act',      amount: 250, paid: true, residual: 0, date: '2024-06-21', move_name: 'BILL/2024/0409' },
  ],

  // 5 — profitable, both an unpaid membership and an unpaid cost
  205: [
    { id: 2051, kind: 'invoice', name: 'Memberships (paid)',   partner: '18 members',    amount: 3000, paid: true,  residual: 0,    date: '2024-04-05', move_name: 'INV/2024/0308' },
    { id: 2052, kind: 'invoice', name: 'Memberships (overdue)', partner: '6 members',    amount: 1200, paid: false, residual: 1200, date: '2024-04-05', move_name: 'INV/2024/0309' },
    { id: 2053, kind: 'cost',    name: 'Electricity Q2',       partner: 'Engie Electrabel', amount: 620, paid: true,  residual: 0,  date: '2024-04-30', move_name: 'BILL/2024/0410' },
    { id: 2054, kind: 'cost',    name: 'Internet & telephony', partner: 'Telenet Business', amount: 180, paid: true,  residual: 0,  date: '2024-04-30', move_name: 'BILL/2024/0411' },
    { id: 2055, kind: 'cost',    name: 'Cleaning Q2',          partner: 'Cleanfix BVBA', amount: 480,  paid: false, residual: 480,  date: '2024-04-30', move_name: 'BILL/2024/0412' },
  ],

  // 6 — upcoming, nothing booked yet
  206: [],
};

// ── Bills ─────────────────────────────────────────────────────────────────────
export const BILLS = [
  {
    id: 1,
    name: 'INV/2024/00234',
    ref: 'BEL-PEPPOL-2024-06-PRX-0089',
    invoice_date: '2024-06-03',
    partner_id: [1, 'Proximus NV'],
    amount_untaxed: 169.00,
    amount_total: 204.49,
    currency_id: [1, '€'],
    state: 'draft',
    invoice_line_ids: [101, 102, 103],
    x_verified: false,
    invoice_origin: 'PEPPOL',
    narration: false,
  },
  {
    id: 2,
    name: 'INV/2024/00235',
    ref: 'BEL-PEPPOL-2024-06-ENG-0042',
    invoice_date: '2024-06-05',
    partner_id: false,   // ← unknown vendor, not yet in Odoo
    amount_untaxed: 382.75,
    amount_total: 463.13,
    currency_id: [1, '€'],
    state: 'draft',
    invoice_line_ids: [201, 202, 203],
    x_verified: false,
    invoice_origin: 'PEPPOL',
    narration: '<p>Referentienummer klant: CHB-2024-06-ENER</p>',
  },
  {
    id: 3,
    name: 'INV/2024/00236',
    ref: 'BEL-PEPPOL-2024-06-CLN-0017',
    invoice_date: '2024-06-07',
    partner_id: [5, 'Cleanfix BVBA'],
    amount_untaxed: 1812.50,
    amount_total: 2193.13,
    currency_id: [1, '€'],
    state: 'draft',
    invoice_line_ids: [301, 302, 303, 304, 305, 306, 307],
    x_verified: false,
    invoice_origin: 'PEPPOL',
    narration: false,
  },
  {
    id: 4,
    name: 'INV/2024/00237',
    ref: 'BEL-PEPPOL-2024-06-AVP-0003',
    invoice_date: '2024-06-10',
    partner_id: [6, 'Avocats & Partners'],
    amount_untaxed: 395.00,
    amount_total: 477.95,
    currency_id: [1, '€'],
    state: 'draft',
    invoice_line_ids: [401, 402],
    x_verified: false,
    invoice_origin: 'PEPPOL',
    narration: false,
  },
  {
    id: 5,
    name: 'INV/2024/00238',
    ref: 'BEL-PEPPOL-2024-06-RDG-0001',
    invoice_date: '2024-06-12',
    partner_id: [7, 'Regie der Gebouwen'],
    amount_untaxed: 5755.00,
    amount_total: 6963.55,
    currency_id: [1, '€'],
    state: 'draft',
    invoice_line_ids: [501, 502, 503],
    x_verified: false,
    invoice_origin: 'PEPPOL',
    narration: '<p>Betalingstermijn: 30 dagen. Referentie: CHB/Q2/2024</p>',
  },
  {
    id: 6,
    name: 'INV/2024/00239',
    ref: 'BEL-PEPPOL-2024-06-LNT-0028',
    invoice_date: '2024-06-14',
    partner_id: [12, 'Liantis VZW'],
    amount_untaxed: 843.20,
    amount_total: 1020.27,
    currency_id: [1, '€'],
    state: 'draft',
    invoice_line_ids: [],   // ← no product lines
    x_verified: false,
    invoice_origin: 'PEPPOL',
    narration: false,
  },
];
