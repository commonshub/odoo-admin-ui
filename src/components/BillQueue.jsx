import { useBillStore } from '../store/useBillStore.js';
import { groupBills } from '../store/billGroups.js';
import { Queue, QueueHeader, QueueList, QueueItem } from './Queue.jsx';

function formatAmount(amount, currency) {
  const symbol = currency?.[1] ?? '€';
  return `${symbol} ${Number(amount).toLocaleString('nl-BE', { minimumFractionDigits: 2 })}`;
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('nl-BE', { day: '2-digit', month: 'short' });
}

const STATUS_TONE = { pending: 'gold', done: 'green', skipped: 'muted' };

export default function BillQueue() {
  const { bills, currentBillId, confirmed, skipped, selectBill } = useBillStore();

  const groups = groupBills(bills, confirmed, skipped);

  const total = bills.length;
  const doneCount = confirmed.size;

  const row = (bill, status) => (
    <QueueItem
      key={bill.id}
      active={bill.id === currentBillId}
      tone={STATUS_TONE[status]}
      name={bill.name || `#${bill.id}`}
      sub={bill.partner_id?.[1] ?? 'Unknown vendor'}
      value={formatAmount(bill.amount_total, bill.currency_id)}
      secondary={formatDate(bill.invoice_date)}
      onClick={() => selectBill(bill.id)}
    />
  );

  return (
    <Queue>
      <QueueHeader>
        <div className="queue-title">Bill verification</div>
        <div className="queue-progress">
          <div className="queue-progress-bar">
            <div
              className="queue-progress-fill"
              style={{ width: total > 0 ? `${(doneCount / total) * 100}%` : '0%' }}
            />
          </div>
          <span className="queue-progress-label">{doneCount}/{total}</span>
        </div>
      </QueueHeader>

      <QueueList>
        {groups.pending.length === 0 && groups.done.length === 0 && (
          <div className="queue-empty">No bills to verify</div>
        )}

        {groups.pending.map((bill) => row(bill, 'pending'))}

        {groups.skipped.length > 0 && (
          <>
            <div className="queue-section-label">Skipped</div>
            {groups.skipped.map((bill) => row(bill, 'skipped'))}
          </>
        )}

        {groups.done.length > 0 && (
          <>
            <div className="queue-section-label">Confirmed</div>
            {groups.done.map((bill) => row(bill, 'done'))}
          </>
        )}
      </QueueList>
    </Queue>
  );
}
