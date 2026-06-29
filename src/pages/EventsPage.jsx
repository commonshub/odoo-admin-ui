import { useEffect, useState } from 'react';
import { fetchEvents } from '../api/events.js';
import { summarizeEvent, paymentStatusMeta } from '../utils/eventSummary.js';
import { formatEUR, formatSignedEUR, formatDate } from '../utils/format.js';
import { Queue, QueueHeader, QueueList, QueueItem } from '../components/Queue.jsx';

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentId, setCurrentId] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchEvents()
      .then((evs) => {
        if (!active) return;
        setEvents(evs);
        setCurrentId((id) => id ?? evs[0]?.id ?? null);
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  // ↑/↓ (and k/j) move the selection through the events list, mirroring the
  // bill queue's keyboard navigation. Ignored while typing in a field.
  useEffect(() => {
    const handler = (e) => {
      const dir =
        e.key === 'ArrowDown' || e.key === 'j' || e.key === 'J' ? 1 :
        e.key === 'ArrowUp'   || e.key === 'k' || e.key === 'K' ? -1 : 0;
      if (dir === 0 || events.length === 0) return;

      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || document.activeElement?.isContentEditable) return;

      e.preventDefault();
      setCurrentId((id) => {
        const idx = events.findIndex((ev) => ev.id === id);
        const next = (idx === -1 ? 0 : idx) + dir;
        return next >= 0 && next < events.length ? events[next].id : id;
      });
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [events]);

  if (loading) {
    return (
      <div className="app-loading">
        <div className="loading-spinner" />
        <p>Loading events…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="events-page">
        <div className="event-detail">
          <div className="event-detail-inner">
            <div className="save-error">Could not load events: {error}</div>
          </div>
        </div>
      </div>
    );
  }

  const summaries = events.map((event) => ({ event, ...summarizeEvent(event) }));
  const totals = summaries.reduce(
    (acc, s) => ({ profit: acc.profit + s.profit }),
    { profit: 0 }
  );
  const current = summaries.find((s) => s.event.id === currentId) ?? summaries[0] ?? null;

  return (
    <div className="events-page">
      <EventQueue
        summaries={summaries}
        netProfit={totals.profit}
        currentId={current?.event.id ?? null}
        onSelect={setCurrentId}
      />
      <EventDetail summary={current} />
    </div>
  );
}

/* ── Left panel: list of events (shares the Queue components with Bills) ──── */
function EventQueue({ summaries, netProfit, currentId, onSelect }) {
  return (
    <Queue>
      <QueueHeader>
        <div className="queue-title">Events</div>
        <div className={`queue-net ${netProfit >= 0 ? 'is-ok' : 'is-loss'}`}>
          <span className="queue-net-value">{formatSignedEUR(netProfit)}</span>
          <span className="queue-net-label">
            net across {summaries.length} {summaries.length === 1 ? 'event' : 'events'}
          </span>
        </div>
      </QueueHeader>

      <QueueList>
        {summaries.length === 0 && <div className="queue-empty">No events yet</div>}
        {summaries.map((s) => (
          <QueueItem
            key={s.event.id}
            active={s.event.id === currentId}
            tone={s.settled ? 'green' : 'gold'}
            name={s.event.name}
            sub={formatDate(s.event.date)}
            value={formatSignedEUR(s.profit)}
            valueTone={s.isProfit ? 'ok' : 'loss'}
            secondary={paymentStatusMeta(s.paymentStatus).label}
            onClick={() => onSelect(s.event.id)}
          />
        ))}
      </QueueList>
    </Queue>
  );
}

/* ── Right panel: selected event detail ──────────────────────────────────── */
function EventDetail({ summary }) {
  if (!summary) {
    return (
      <main className="event-detail event-detail--empty">
        <div className="empty-state">
          <div className="empty-icon">✦</div>
          <p>Select an event</p>
        </div>
      </main>
    );
  }

  const { event, revenue, cost, profit, isProfit, outstandingIn, outstandingOut } = summary;
  const status = paymentStatusMeta(summary.paymentStatus);

  return (
    <main className="event-detail">
      <div className="event-detail-inner">
        <div className="ev-detail-header">
          <div>
            <h1 className="ev-detail-title">{event.name}</h1>
            <p className="ev-detail-date">{formatDate(event.date)}</p>
          </div>
          <span className={`ev-status ev-status--${status.tone}`}>{status.label}</span>
        </div>

        <div className="dash-stats ev-detail-stats">
          <StatCard label="Net result" value={formatSignedEUR(profit)} sub={isProfit ? 'Profit' : 'Loss'} color={isProfit ? 'ok' : 'danger'} />
          <StatCard label="Revenue" value={formatEUR(revenue)} sub="Invoiced" color="neutral" />
          <StatCard label="Costs" value={formatEUR(cost)} sub="Billed" color="neutral" />
          <StatCard label="To collect" value={formatEUR(outstandingIn)} sub="Income outstanding" color={outstandingIn > 0 ? 'warn' : 'ok'} />
          <StatCard label="To pay" value={formatEUR(outstandingOut)} sub="Bills outstanding" color={outstandingOut > 0 ? 'warn' : 'ok'} />
        </div>

        <div className="ev-chips ev-chips--detail">
          {outstandingIn > 0 && (
            <span className="ev-chip ev-chip--in" title="Invoiced income not yet received">
              ↓ {formatEUR(outstandingIn)} to collect
            </span>
          )}
          {outstandingOut > 0 && (
            <span className="ev-chip ev-chip--out" title="Billed costs not yet paid">
              ↑ {formatEUR(outstandingOut)} to pay
            </span>
          )}
          {outstandingIn === 0 && outstandingOut === 0 && (
            <span className="ev-chip ev-chip--settled">✓ All payments settled</span>
          )}
        </div>

        <div className="ev-detail-cols">
          <ItemColumn title="Invoice items" subtitle="Revenue" items={summary.invoiceItems} kind="invoice" />
          <ItemColumn title="Cost items" subtitle="Expenses" items={summary.costItems} kind="cost" />
        </div>
      </div>
    </main>
  );
}

function StatCard({ label, value, sub, color }) {
  return (
    <div className={`dash-stat dash-stat--${color}`}>
      <div className="dash-stat-value dash-stat-value--sm">{value}</div>
      <div className="dash-stat-label">{label}</div>
      <div className="dash-stat-sub">{sub}</div>
    </div>
  );
}

function ItemColumn({ title, subtitle, items, kind }) {
  return (
    <div className="ev-col">
      <div className="ev-col-head">
        <span className="ev-col-title">{title}</span>
        <span className="ev-col-sub">{subtitle}</span>
      </div>
      {items.length === 0 ? (
        <div className="ev-col-empty">No {kind === 'invoice' ? 'invoice' : 'cost'} items.</div>
      ) : (
        items.map((item) => (
          <div key={item.id} className="ev-item">
            <span className={`ev-item-dot ${item.paid ? 'ev-item-dot--ok' : 'ev-item-dot--due'}`} />
            <div className="ev-item-body">
              <span className="ev-item-name">{item.name}</span>
              <span className="ev-item-partner">{item.partner} · {item.move_name}</span>
            </div>
            <div className="ev-item-right">
              <span className="ev-item-amount">{formatEUR(item.amount)}</span>
              <span className={`ev-item-state ${item.paid ? 'ev-item-state--ok' : 'ev-item-state--due'}`}>
                {item.paid ? 'paid' : `${formatEUR(item.residual ?? item.amount)} due`}
              </span>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
