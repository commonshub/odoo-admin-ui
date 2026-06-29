import { useState, useRef, useEffect } from 'react';
import { useBillStore } from '../store/useBillStore.js';

export default function VendorPicker({ billId, currentVendorId, suggestedVendorId, suggestedVendorName, triggerRef }) {
  const { vendors, setEditVendor } = useBillStore();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef(null);
  const containerRef = useRef(null);

  const selectedVendor = vendors.find((v) => v.id === currentVendorId);

  const filtered = query.length > 0
    ? vendors.filter((v) => v.name.toLowerCase().includes(query.toLowerCase()))
    : vendors.slice(0, 20);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Reset the highlighted option whenever the result set changes.
  useEffect(() => {
    setHighlight(0);
  }, [query, open]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  const onSearchKeyDown = (e) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlight((i) => Math.min(i + 1, filtered.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlight((i) => Math.max(i - 1, 0));
        break;
      case 'Enter':
        e.preventDefault();
        if (filtered[highlight]) select(filtered[highlight]);
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        close();
        break;
      default:
        break;
    }
  };

  useEffect(() => {
    function handleClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const select = (vendor) => {
    setEditVendor(billId, vendor.id);
    close();
    // Return focus to the trigger so the next Tab flows into the line list.
    triggerRef?.current?.focus();
  };

  const isSuggestionActive = currentVendorId === suggestedVendorId;

  return (
    <div className="vendor-picker" ref={containerRef}>
      <div className="vendor-picker-display" ref={triggerRef} onClick={() => setOpen((o) => !o)} tabIndex={0}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen((o) => !o); }
      else if (e.key === 'Escape' && open) { e.preventDefault(); close(); }
    }}>
        <div className="vendor-picker-value">
          {selectedVendor
            ? <>
                <span className="vendor-name">{selectedVendor.name}</span>
                {selectedVendor.vat && <span className="vendor-vat">{selectedVendor.vat}</span>}
              </>
            : <span className="vendor-placeholder">Select vendor…</span>
          }
        </div>
        <div className="vendor-picker-actions">
          {isSuggestionActive && (
            <span className="vendor-match-badge">matched</span>
          )}
          {!isSuggestionActive && suggestedVendorName && (
            <button
              className="vendor-suggest-btn"
              onClick={(e) => { e.stopPropagation(); setEditVendor(billId, suggestedVendorId); }}
            >
              Use "{suggestedVendorName}"
            </button>
          )}
          <span className="vendor-chevron">{open ? '▲' : '▼'}</span>
        </div>
      </div>

      {open && (
        <div className="vendor-dropdown">
          <input
            ref={inputRef}
            className="vendor-search"
            type="text"
            placeholder="Search vendors…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onSearchKeyDown}
          />
          <div className="vendor-options">
            {filtered.length === 0 && (
              <div className="vendor-option vendor-option--empty">No vendors found</div>
            )}
            {filtered.map((v, i) => (
              <button
                key={v.id}
                className={`vendor-option ${v.id === currentVendorId ? 'vendor-option--selected' : ''} ${i === highlight ? 'vendor-option--highlight' : ''}`}
                onMouseEnter={() => setHighlight(i)}
                onClick={() => select(v)}
              >
                <span className="vendor-option-name">{v.name}</span>
                {v.vat && <span className="vendor-option-vat">{v.vat}</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
