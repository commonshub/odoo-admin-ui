/**
 * Shared formatting helpers (Belgian locale, euro).
 */

export function formatEUR(amount) {
  const n = Number(amount) || 0;
  return `€ ${n.toLocaleString('nl-BE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Signed euro amount, e.g. "+€ 1.540,00" / "−€ 315,00" (real minus sign). */
export function formatSignedEUR(amount) {
  const n = Number(amount) || 0;
  const sign = n < 0 ? '−' : '+';
  return `${sign}${formatEUR(Math.abs(n))}`;
}

export function formatDate(dateStr, opts = { day: '2-digit', month: 'short', year: 'numeric' }) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('nl-BE', opts);
}
