import { useEffect, useRef, useState } from 'react';
import { useBillStore } from '../store/useBillStore.js';
import { fetchBillLines, saveBillVerification } from '../api/bills.js';
import { useKeyboard } from '../hooks/useKeyboard.js';
import { sanitizeHtml } from '../utils/sanitize.js';
import VendorPicker from './VendorPicker.jsx';
import LineItem from './LineItem.jsx';
import KeyboardHelp from './KeyboardHelp.jsx';

function formatAmount(amount, currency) {
  const symbol = currency?.[1] ?? '€';
  return `${symbol}\u00A0${Number(amount).toLocaleString('nl-BE', { minimumFractionDigits: 2 })}`;
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('nl-BE', {
    day: '2-digit', month: 'long', year: 'numeric'
  });
}

export default function BillDetail() {
  const {
    bills, currentBillId, currentLines, setCurrentLines,
    getEditForBill, confirmed, confirmBill, skipCurrentBill,
  } = useBillStore();

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [linesLoading, setLinesLoading] = useState(false);
  const [linesError, setLinesError] = useState(null);
  const [loadedBillId, setLoadedBillId] = useState(null);
  const [showHelp, setShowHelp] = useState(false);

  const vendorRef = useRef(null);
  const linesRef = useRef(null);

  const bill = bills.find((b) => b.id === currentBillId);
  const edit = getEditForBill(currentBillId);
  const isConfirmed = confirmed.has(currentBillId);

  useEffect(() => {
    if (!bill) return;
    // Guard against out-of-order resolution: if the user navigates to another
    // bill before this fetch resolves, ignore the stale response.
    let active = true;
    const billId = bill.id;
    setLinesLoading(true);
    setLinesError(null);
    fetchBillLines(bill.invoice_line_ids)
      .then((lines) => {
        if (active && billId === currentBillId) {
          setCurrentLines(lines);
          setLoadedBillId(billId);
        }
      })
      .catch((err) => {
        console.error('Failed to load lines:', err);
        if (active && billId === currentBillId) setLinesError(err.message);
      })
      .finally(() => {
        if (active) setLinesLoading(false);
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentBillId]);

  // Scroll to top when bill changes
  useEffect(() => {
    document.querySelector('.bill-detail')?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentBillId]);

  // Vendor is optional: a bill that already carries the correct vendor
  // (partner_id from PEPPOL) counts as set, so it can be confirmed without
  // re-selecting. An explicit edit still overrides the pre-filled vendor.
  const effectiveVendorId = edit.vendorId ?? bill?.partner_id?.[0] ?? null;
  const vendorOk = !!effectiveVendorId;
  const allLinesLabelled = edit.lines.length > 0 && edit.lines.every((l) => !!l.labelId);
  const canConfirm = vendorOk && allLinesLabelled && !isConfirmed && !saving;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setSaving(true);
    setSaveError(null);
    try {
      await saveBillVerification(bill.id, {
        vendorId: effectiveVendorId,
        lines: edit.lines,
      });
      confirmBill(bill.id);
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  };

  useKeyboard({
    canConfirm,
    canSkip: !saving && !isConfirmed,
    onConfirm: handleConfirm,
    onToggleHelp: () => setShowHelp((v) => !v),
    onEscape: () => setShowHelp(false),
    vendorRef,
    linesRef,
  });

  if (!bill) {
    return (
      <main className="bill-detail bill-detail--empty">
        <div className="empty-state">
          <div className="empty-icon">✦</div>
          <p>All bills verified</p>
        </div>
        {showHelp && <KeyboardHelp onClose={() => setShowHelp(false)} />}
      </main>
    );
  }

  const unlabelledCount = edit.lines.filter((l) => !l.labelId).length;

  return (
    <main className="bill-detail">
      <div className="bill-detail-inner">

        {/* Header */}
        <div className="bill-header">
          <div className="bill-header-left">
            <div className="bill-ref">{bill.name}</div>
            {bill.ref && <div className="bill-peppol-ref">PEPPOL ref: {bill.ref}</div>}
            <div className="bill-date">{formatDate(bill.invoice_date)}</div>
          </div>
          <div className="bill-header-right">
            <div className="bill-total">{formatAmount(bill.amount_total, bill.currency_id)}</div>
            <div className="bill-total-label">incl. VAT</div>
            <div className="bill-subtotal">{formatAmount(bill.amount_untaxed, bill.currency_id)} excl.</div>
          </div>
        </div>

        {/* Vendor */}
        <section className="bill-section">
          <div className="section-label">
            Vendor
            {!vendorOk && <span className="section-required">required</span>}
          </div>
          <VendorPicker
            billId={bill.id}
            currentVendorId={edit.vendorId ?? bill.partner_id?.[0]}
            suggestedVendorId={bill.partner_id?.[0]}
            suggestedVendorName={bill.partner_id?.[1]}
            triggerRef={vendorRef}
          />
        </section>

        {/* Line items */}
        <section className="bill-section">
          <div className="section-label">
            Line items
            {!allLinesLabelled && edit.lines.length > 0 && (
              <span className="section-required">{unlabelledCount} unlabelled</span>
            )}
          </div>

          <div className="lines-table" ref={linesRef}>
            <div className="lines-header">
              <div />
              <div>Description</div>
              <div>Qty</div>
              <div>Unit price</div>
              <div>Subtotal</div>
              <div>Account / label</div>
            </div>

            {linesLoading || loadedBillId !== bill.id ? (
              linesError ? (
                <div className="lines-empty">Could not load lines: {linesError}</div>
              ) : (
                <div className="lines-loading">Loading lines…</div>
              )
            ) : currentLines.length === 0 ? (
              <div className="lines-empty">
                This bill has no line items to label — skip it for now.
              </div>
            ) : (
              currentLines.map((line) => (
                <LineItem
                  key={line.id}
                  line={line}
                  billId={bill.id}
                  editLine={edit.lines.find((l) => l.id === line.id)}
                />
              ))
            )}
          </div>
        </section>

        {/* Notes */}
        {bill.narration && (
          <section className="bill-section">
            <div className="section-label">Notes from vendor</div>
            <div className="bill-narration"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(bill.narration) }}
            />
          </section>
        )}

        {/* Actions */}
        {saveError && (
          <div className="save-error">Save failed: {saveError}</div>
        )}

        {isConfirmed ? (
          <div className="bill-confirmed-banner">✓ Bill confirmed</div>
        ) : (
          <div className="bill-actions">
            <button
              className="btn-ghost"
              onClick={skipCurrentBill}
              disabled={saving}
              title="Skip (S)"
            >
              Skip for now
              <span className="btn-shortcut">S</span>
            </button>

            <div className="action-hints">
              {!vendorOk && <span className="hint">Set vendor <kbd className="hint-key">V</kbd></span>}
              {vendorOk && !allLinesLabelled && <span className="hint">Label all lines <kbd className="hint-key">Tab</kbd></span>}
            </div>

            <button
              className="btn-primary"
              onClick={handleConfirm}
              disabled={!canConfirm}
              title="Confirm bill (Enter)"
            >
              {saving ? 'Saving…' : '✓ Confirm bill'}
              {!saving && canConfirm && <span className="btn-shortcut btn-shortcut--light">↵</span>}
            </button>
          </div>
        )}

        {/* Keyboard hint footer */}
        <div className="kb-hint-bar">
          <button className="kb-hint-trigger" onClick={() => setShowHelp(true)}>
            <span className="kb-hint-key">?</span> Keyboard shortcuts
          </button>
          <span className="kb-hint-nav">
            <span className="kb-hint-key">↑↓</span> navigate bills
          </span>
        </div>
      </div>

      {showHelp && <KeyboardHelp onClose={() => setShowHelp(false)} />}
    </main>
  );
}
