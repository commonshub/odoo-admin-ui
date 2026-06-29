import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

/**
 * LabelCombobox — a searchable account picker for a bill line.
 *
 * Focus the field and start typing to filter the account list (by code or
 * name); ArrowUp/Down move the highlight, Enter confirms, Escape closes.
 * Confirming advances focus to the next unlabelled line for a fast keyboard
 * flow (type → Enter → type → Enter …).
 *
 * The dropdown is rendered in a portal (positioned against the input) so it is
 * never clipped by the lines table's `overflow: hidden` or the scroll area.
 */
const MENU_MAX_H = 248;

export default function LabelCombobox({ labels, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const [pos, setPos] = useState(null);
  const inputRef = useRef(null);
  const wrapRef = useRef(null);
  const blurTimer = useRef(null);

  const selected = labels.find((l) => l.id === value) || null;
  const hasLabel = !!value;

  const q = query.trim().toLowerCase();
  const filtered = q
    ? labels.filter((l) => `${l.code} ${l.name}`.toLowerCase().includes(q))
    : labels;

  // Position the portal menu against the input, flipping up near the viewport bottom.
  const updatePos = useCallback(() => {
    const r = inputRef.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom;
    const flip = below < MENU_MAX_H + 12 && r.top > below;
    setPos({
      left: r.left,
      width: r.width,
      top: flip ? r.top - 4 : r.bottom + 4,
      flip,
    });
  }, []);

  // Keep the menu glued to the input while open (scroll/resize), and reset highlight.
  useEffect(() => {
    if (!open) return;
    updatePos();
    const handler = () => updatePos();
    window.addEventListener('scroll', handler, true);
    window.addEventListener('resize', handler);
    return () => {
      window.removeEventListener('scroll', handler, true);
      window.removeEventListener('resize', handler);
    };
  }, [open, updatePos]);

  useEffect(() => { setHighlight(0); }, [query, open]);
  useEffect(() => () => clearTimeout(blurTimer.current), []);

  // While open the field shows what you're typing; closed it shows the choice.
  const display = open ? query : (selected ? `${selected.code} · ${selected.name}` : '');

  const choose = (label) => {
    onChange(label ? label.id : null);
    setOpen(false);
    setQuery('');
    // Advance to the next unlabelled line once the DOM reflects this choice.
    requestAnimationFrame(() => {
      const root = wrapRef.current?.closest('.lines-table');
      const empties = root
        ? [...root.querySelectorAll('.label-combo-input--empty')].filter((el) => el !== inputRef.current)
        : [];
      if (empties[0]) empties[0].focus();
      else inputRef.current?.blur();
    });
  };

  const onKeyDown = (e) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setOpen(true);
        setHighlight((h) => Math.min(h + 1, filtered.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlight((h) => Math.max(h - 1, 0));
        break;
      case 'Enter':
        if (open && filtered[highlight]) {
          e.preventDefault();
          choose(filtered[highlight]);
        }
        break;
      case 'Escape':
        if (open) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
          setQuery('');
        }
        break;
      default:
        break;
    }
  };

  const menu = open && pos && (
    <div
      className="label-combo-menu"
      style={{
        position: 'fixed',
        left: pos.left,
        top: pos.top,
        width: pos.width,
        maxHeight: MENU_MAX_H,
        transform: pos.flip ? 'translateY(-100%)' : 'none',
      }}
      onMouseDown={() => clearTimeout(blurTimer.current)}
    >
      {filtered.length === 0 ? (
        <div className="label-combo-option label-combo-option--empty">No accounts found</div>
      ) : (
        filtered.map((l, i) => (
          <button
            type="button"
            key={l.id}
            tabIndex={-1}
            className={`label-combo-option ${i === highlight ? 'label-combo-option--active' : ''} ${l.id === value ? 'label-combo-option--selected' : ''}`}
            onMouseEnter={() => setHighlight(i)}
            onMouseDown={(e) => { e.preventDefault(); choose(l); }}
          >
            <span className="label-combo-code">{l.code}</span>
            <span className="label-combo-name">{l.name}</span>
          </button>
        ))
      )}
    </div>
  );

  return (
    <div className="label-combo" ref={wrapRef}>
      <input
        ref={inputRef}
        className={`label-combo-input ${hasLabel ? '' : 'label-combo-input--empty'}`}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        placeholder="— assign account —"
        value={display}
        onFocus={() => { setOpen(true); setQuery(''); }}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onKeyDown={onKeyDown}
        onBlur={() => {
          blurTimer.current = setTimeout(() => { setOpen(false); setQuery(''); }, 120);
        }}
      />
      {menu && createPortal(menu, document.body)}
    </div>
  );
}
