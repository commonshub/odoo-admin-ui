/**
 * Commons Hub Brussels logo
 * Reproduced from their public visual identity:
 * a organic leaf/commons mark with the wordmark.
 * Used in two sizes: full (login) and compact (sidebar header).
 */
export function CHBLogoFull({ className = '' }) {
  return (
    <div className={`chb-logo-full ${className}`}>
      <CHBMark size={48} />
      <div className="chb-logo-wordmark">
        <span className="chb-logo-name">Commons Hub</span>
        <span className="chb-logo-city">Brussels</span>
      </div>
    </div>
  );
}

export function CHBLogoCompact({ className = '' }) {
  return (
    <div className={`chb-logo-compact ${className}`}>
      <CHBMark size={28} />
      <span className="chb-logo-compact-name">Commons Hub</span>
    </div>
  );
}

/* The mark: Commons Hub Brussels' brand asterisk on an orange disc.
   Path is the official logo geometry (830×830 artboard). */
const ASTERISK_PATH =
  'M354.77 147.475L210.319 232.236L335.072 372.621L152.539 332.889V502.412L335.072 465.329L210.319 597.768L354.77 682.529L415.833 504.328L476.896 682.529L621.347 597.768L496.594 465.329L679.127 502.412V332.889L496.594 372.621L621.347 232.236L476.896 147.475L415.833 313.883L354.77 147.475Z';

export function CHBMark({ size = 40 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 830 830"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Commons Hub Brussels"
    >
      {/* Orange disc */}
      <circle cx="415" cy="415" r="415" fill="var(--chb-orange)" />
      {/* White asterisk (official mark) */}
      <path d={ASTERISK_PATH} fill="var(--chb-cream)" />
    </svg>
  );
}
