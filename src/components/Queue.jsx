/**
 * Shared left-hand "queue" panel used by both the Verify Bills and Events
 * pages, so their list styling stays identical.
 *
 *   <Queue>
 *     <QueueHeader> … title / progress / totals … </QueueHeader>
 *     <QueueList>
 *       <QueueItem … />
 *     </QueueList>
 *   </Queue>
 */

export function Queue({ children }) {
  return <aside className="queue">{children}</aside>;
}

export function QueueHeader({ children }) {
  return <div className="queue-header">{children}</div>;
}

export function QueueList({ children }) {
  return <div className="queue-list">{children}</div>;
}

/**
 * A single row: status dot · name + sub · value + secondary.
 *
 * @param {boolean} active        highlight as the selected row
 * @param {string}  tone          indicator dot colour: gold | green | muted | red
 * @param {string}  name          primary label
 * @param {string}  [sub]         secondary label under the name
 * @param {string}  value         right-aligned primary value (e.g. amount)
 * @param {string}  [valueTone]   value colour: ok | loss (default cream)
 * @param {string}  [secondary]   small right-aligned label under the value
 * @param {Function} onClick
 */
export function QueueItem({ active, tone = 'muted', name, sub, value, valueTone, secondary, onClick }) {
  return (
    <button className={`queue-item ${active ? 'queue-item--active' : ''}`} onClick={onClick}>
      <span className={`queue-item-indicator queue-item-indicator--${tone}`} />
      <div className="queue-item-body">
        <div className="queue-item-name">{name}</div>
        {sub != null && <div className="queue-item-vendor">{sub}</div>}
      </div>
      <div className="queue-item-meta">
        <div className={`queue-item-amount ${valueTone ? `queue-item-amount--${valueTone}` : ''}`}>
          {value}
        </div>
        {secondary != null && <div className="queue-item-date">{secondary}</div>}
      </div>
    </button>
  );
}
