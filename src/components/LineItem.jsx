import { useBillStore } from '../store/useBillStore.js';
import LabelCombobox from './LabelCombobox.jsx';

function formatCurrency(amount) {
  return Number(amount).toLocaleString('nl-BE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function LineItem({ line, billId, editLine }) {
  const { labels, setEditLineLabel } = useBillStore();

  const labelId = editLine?.labelId ?? null;
  const hasLabel = !!labelId;

  return (
    <div className={`line-item ${hasLabel ? 'line-item--labelled' : 'line-item--unlabelled'}`}>
      <div className="line-item-status">
        {hasLabel
          ? <span className="line-status-dot line-status-dot--ok" title="Label set" />
          : <span className="line-status-dot line-status-dot--missing" title="Label missing" />
        }
      </div>

      <div className="line-item-desc">
        <span className="line-name">{line.name || '—'}</span>
        {line.product_id && (
          <span className="line-product">{line.product_id[1]}</span>
        )}
      </div>

      <div className="line-item-qty">
        {line.quantity} ×
      </div>

      <div className="line-item-price">
        {formatCurrency(line.price_unit)}
      </div>

      <div className="line-item-subtotal">
        {formatCurrency(line.price_subtotal)}
      </div>

      <div className="line-item-label">
        <LabelCombobox
          labels={labels}
          value={labelId}
          onChange={(id) => setEditLineLabel(billId, line.id, id)}
        />
      </div>
    </div>
  );
}
