import { useBillStore } from '../store/useBillStore.js';

function fmt(n) {
  return Number(n).toLocaleString('nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtCurrency(amount) {
  return `€\u00A0${fmt(amount)}`;
}

export default function Dashboard({ navigate }) {
  const { bills, confirmed, skipped } = useBillStore();

  const total      = bills.length;
  const nConfirmed = confirmed.size;
  const nSkipped   = skipped.size;
  const nPending   = total - nConfirmed - nSkipped;
  const pct        = total > 0 ? Math.round((nConfirmed / total) * 100) : 0;

  // Financial totals
  const totalValue     = bills.reduce((s, b) => s + (b.amount_total ?? 0), 0);
  const confirmedValue = bills
    .filter((b) => confirmed.has(b.id))
    .reduce((s, b) => s + (b.amount_total ?? 0), 0);
  const pendingValue   = bills
    .filter((b) => !confirmed.has(b.id) && !skipped.has(b.id))
    .reduce((s, b) => s + (b.amount_total ?? 0), 0);

  // Most recent 4 confirmed bills
  const recentlyConfirmed = bills
    .filter((b) => confirmed.has(b.id))
    .slice(-4)
    .reverse();

  // Bills pending sorted by date
  const nextUp = bills
    .filter((b) => !confirmed.has(b.id) && !skipped.has(b.id))
    .slice(0, 5);

  return (
    <div className="dashboard">
      {/* Page header */}
      <div className="dashboard-header">
        <div>
          <h1 className="dashboard-title">Dashboard</h1>
          <p className="dashboard-sub">Commons Hub Brussels · Bill verification</p>
        </div>
        {nPending > 0 && (
          <button className="btn-primary" onClick={() => navigate('verify')}>
            Verify bills
            <span className="dash-btn-badge">{nPending}</span>
          </button>
        )}
      </div>

      {/* Stat cards */}
      <div className="dash-stats">
        <StatCard
          label="Total bills"
          value={total}
          sub={total === 1 ? '1 bill loaded' : `${total} bills loaded`}
          color="neutral"
        />
        <StatCard
          label="Confirmed"
          value={nConfirmed}
          sub={total > 0 ? `${pct}% complete` : '—'}
          color="ok"
        />
        <StatCard
          label="Pending"
          value={nPending}
          sub={nPending > 0 ? 'Awaiting review' : 'All done!'}
          color={nPending > 0 ? 'warn' : 'ok'}
        />
        <StatCard
          label="Skipped"
          value={nSkipped}
          sub={nSkipped > 0 ? 'To revisit' : 'None skipped'}
          color={nSkipped > 0 ? 'warn' : 'neutral'}
        />
      </div>

      {/* Progress bar */}
      <div className="dash-progress-card">
        <div className="dash-progress-header">
          <span className="dash-progress-label">Session progress</span>
          <span className="dash-progress-pct">{pct}%</span>
        </div>
        <div className="dash-progress-track">
          <div
            className="dash-progress-fill"
            style={{ width: `${pct}%` }}
          />
          {nSkipped > 0 && (
            <div
              className="dash-progress-skipped"
              style={{
                width: `${total > 0 ? (nSkipped / total) * 100 : 0}%`,
                left: `${pct}%`,
              }}
            />
          )}
        </div>
        <div className="dash-progress-legend">
          <span className="dash-legend-item dash-legend-item--ok">Confirmed: {fmtCurrency(confirmedValue)}</span>
          <span className="dash-legend-item dash-legend-item--pending">Pending: {fmtCurrency(pendingValue)}</span>
          <span className="dash-legend-item dash-legend-item--total">Total: {fmtCurrency(totalValue)}</span>
        </div>
      </div>

      {/* Two-column lower section */}
      <div className="dash-columns">

        {/* Next up */}
        <div className="dash-panel">
          <div className="dash-panel-header">
            <span className="dash-panel-title">Next to verify</span>
            {nextUp.length > 0 && (
              <button className="dash-panel-action" onClick={() => navigate('verify')}>
                Go to queue →
              </button>
            )}
          </div>
          {nextUp.length === 0 ? (
            <div className="dash-panel-empty">
              {total === 0 ? 'No bills loaded yet.' : '🎉 All bills verified!'}
            </div>
          ) : (
            <div className="dash-bill-list">
              {nextUp.map((bill) => (
                <BillRow key={bill.id} bill={bill} onClick={() => navigate('verify')} />
              ))}
            </div>
          )}
        </div>

        {/* Recently confirmed */}
        <div className="dash-panel">
          <div className="dash-panel-header">
            <span className="dash-panel-title">Recently confirmed</span>
          </div>
          {recentlyConfirmed.length === 0 ? (
            <div className="dash-panel-empty">No bills confirmed yet this session.</div>
          ) : (
            <div className="dash-bill-list">
              {recentlyConfirmed.map((bill) => (
                <BillRow key={bill.id} bill={bill} status="confirmed" />
              ))}
            </div>
          )}
        </div>

      </div>

      {/* Feature placeholder cards */}
      <div className="dash-future">
        <div className="dash-future-label">Coming soon</div>
        <div className="dash-future-cards">
          <FutureCard
            icon="📊"
            title="Reports"
            desc="Export verified bills by vendor, account, or date range."
          />
          <FutureCard
            icon="🔔"
            title="Notifications"
            desc="Get alerts when new PEPPOL bills arrive in Odoo."
          />
          <FutureCard
            icon="⚡"
            title="Auto-label rules"
            desc="Set rules to pre-fill accounts based on vendor or description."
          />
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, color }) {
  return (
    <div className={`dash-stat dash-stat--${color}`}>
      <div className="dash-stat-value">{value}</div>
      <div className="dash-stat-label">{label}</div>
      <div className="dash-stat-sub">{sub}</div>
    </div>
  );
}

function BillRow({ bill, status, onClick }) {
  const amount = `€\u00A0${fmt(bill.amount_total ?? 0)}`;
  const date   = bill.invoice_date
    ? new Date(bill.invoice_date).toLocaleDateString('nl-BE', { day: '2-digit', month: 'short' })
    : '—';

  return (
    <button
      className={`dash-bill-row ${onClick ? 'dash-bill-row--clickable' : ''} ${status === 'confirmed' ? 'dash-bill-row--confirmed' : ''}`}
      onClick={onClick}
    >
      <div className="dash-bill-info">
        <span className="dash-bill-name">{bill.name}</span>
        <span className="dash-bill-vendor">{bill.partner_id?.[1] ?? 'Unknown vendor'}</span>
      </div>
      <div className="dash-bill-meta">
        <span className="dash-bill-amount">{amount}</span>
        <span className="dash-bill-date">{date}</span>
      </div>
      {status === 'confirmed' && <span className="dash-bill-check">✓</span>}
    </button>
  );
}

function FutureCard({ icon, title, desc }) {
  return (
    <div className="dash-future-card">
      <div className="dash-future-icon">{icon}</div>
      <div className="dash-future-title">{title}</div>
      <div className="dash-future-desc">{desc}</div>
    </div>
  );
}
