const shortcuts = [
  { keys: ['↑', 'K'], label: 'Previous bill' },
  { keys: ['↓', 'J'], label: 'Next bill' },
  { keys: ['V'], label: 'Open vendor picker' },
  { keys: ['↑', '↓'], label: 'Highlight vendor (in picker)' },
  { keys: ['Enter'], label: 'Select vendor / confirm bill' },
  { keys: ['Tab'], label: 'Vendor → lines, then between lines' },
  { keys: ['type'], label: 'Filter accounts in a label field' },
  { keys: ['S'], label: 'Skip bill' },
  { keys: ['Esc'], label: 'Close dropdown / help' },
  { keys: ['?'], label: 'Toggle this help' },
];

export default function KeyboardHelp({ onClose }) {
  return (
    <div className="kb-overlay" onClick={onClose}>
      <div className="kb-panel" onClick={(e) => e.stopPropagation()}>
        <div className="kb-header">
          <span className="kb-title">Keyboard shortcuts</span>
          <button className="kb-close" onClick={onClose}>✕</button>
        </div>
        <div className="kb-list">
          {shortcuts.map(({ keys, label }) => (
            <div key={label} className="kb-row">
              <div className="kb-keys">
                {keys.map((k) => (
                  <kbd key={k} className="kb-key">{k}</kbd>
                ))}
              </div>
              <span className="kb-label">{label}</span>
            </div>
          ))}
        </div>
        <div className="kb-footer">Press <kbd className="kb-key">?</kbd> anytime to show this</div>
      </div>
    </div>
  );
}
