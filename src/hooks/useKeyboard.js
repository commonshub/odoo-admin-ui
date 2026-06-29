import { useEffect, useCallback } from 'react';
import { useBillStore } from '../store/useBillStore.js';

/**
 * useKeyboard — global shortcut handler for bill verification
 *
 * Shortcuts (only active when no input/select/textarea is focused):
 *   ↑ / K      — previous bill in queue
 *   ↓ / J      — next bill in queue
 *   Enter      — confirm bill (if ready)
 *   S          — skip current bill
 *   V          — focus vendor picker
 *   Tab        — focus first unlabelled line select (native Tab still works)
 *   ?          — toggle keyboard help overlay
 *
 * @param {object} opts
 * @param {boolean} opts.canConfirm
 * @param {boolean} [opts.canSkip]            whether S may skip the current bill
 * @param {Function} opts.onConfirm
 * @param {Function} opts.onToggleHelp
 * @param {Function} [opts.onEscape]          called on Escape (e.g. close overlays)
 * @param {React.RefObject} opts.vendorRef   ref on the vendor picker trigger element
 * @param {React.RefObject} opts.linesRef    ref on the lines table container
 */
export function useKeyboard({ canConfirm, canSkip = true, onConfirm, onToggleHelp, onEscape, vendorRef, linesRef }) {
  const { navigateBill, skipCurrentBill } = useBillStore();

  const isTyping = useCallback(() => {
    const tag = document.activeElement?.tagName?.toLowerCase();
    // Allow shortcuts when a <select> is focused (navigating options is fine)
    if (tag === 'select') return false;
    return tag === 'input' || tag === 'textarea' || document.activeElement?.isContentEditable;
  }, []);

  useEffect(() => {
    const handler = (e) => {
      // Escape works everywhere — let callers close overlays / dropdowns.
      if (e.key === 'Escape') {
        onEscape?.();
        return;
      }

      // Don't hijack keys while the user is typing (so `?` can be typed, etc.)
      if (isTyping()) return;

      if (e.key === '?' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        onToggleHelp();
        return;
      }

      switch (e.key) {
        case 'ArrowUp':
        case 'k':
        case 'K':
          e.preventDefault();
          navigateBill(-1);
          break;

        case 'ArrowDown':
        case 'j':
        case 'J':
          e.preventDefault();
          navigateBill(1);
          break;

        case 'Enter':
          if (canConfirm && !e.shiftKey) {
            e.preventDefault();
            onConfirm();
          }
          break;

        case 's':
        case 'S':
          if (canSkip) {
            e.preventDefault();
            skipCurrentBill();
          }
          break;

        case 'v':
        case 'V':
          e.preventDefault();
          // Click the vendor picker trigger to open it
          if (vendorRef?.current) {
            vendorRef.current.click();
            vendorRef.current.focus();
          }
          break;

        case 'Tab':
          // Shift+Tab always uses native (backwards) behaviour.
          if (e.shiftKey) break;
          if (linesRef?.current) {
            // Once focus is already inside the lines table, let native Tab
            // move between line selects / on to the action buttons.
            if (linesRef.current.contains(document.activeElement)) break;
            // Otherwise (coming from the vendor area), jump into the first
            // unlabelled line; if all are labelled, jump to the first line.
            const empties = linesRef.current.querySelectorAll('.label-combo-input--empty');
            const inputs = linesRef.current.querySelectorAll('.label-combo-input');
            const target = empties[0] ?? inputs[0];
            if (target) {
              e.preventDefault();
              target.focus();
            }
          }
          break;

        default:
          break;
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [canConfirm, canSkip, onConfirm, onToggleHelp, onEscape, navigateBill, skipCurrentBill, isTyping, vendorRef, linesRef]);
}
