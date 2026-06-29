import { CHBMark } from './CHBLogo.jsx';

const NAV_ITEMS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <rect x="1" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
        <rect x="11" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
        <rect x="1" y="11" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
        <rect x="11" y="11" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
      </svg>
    ),
  },
  {
    id: 'verify',
    label: 'Verify Bills',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <rect x="2" y="1" width="14" height="16" rx="2" stroke="currentColor" strokeWidth="1.5"/>
        <path d="M5 6h8M5 9h8M5 12h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
  },
  {
    id: 'events',
    label: 'Events',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <rect x="2" y="3" width="14" height="13" rx="2" stroke="currentColor" strokeWidth="1.5"/>
        <path d="M2 7h14M6 1.5v3M12 1.5v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
  },
];

// Placeholder nav items — shown greyed out to signal future growth
const FUTURE_ITEMS = [
  {
    id: 'reports',
    label: 'Reports',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <path d="M2 14l4-5 3 3 3-4 4 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        <rect x="1" y="1" width="16" height="16" rx="2" stroke="currentColor" strokeWidth="1.5"/>
      </svg>
    ),
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <circle cx="9" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.5"/>
        <path d="M9 1v2M9 15v2M1 9h2M15 9h2M3.22 3.22l1.41 1.41M13.37 13.37l1.41 1.41M3.22 14.78l1.41-1.41M13.37 4.63l1.41-1.41" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
  },
];

export default function AppShell({ page, navigate, children }) {
  return (
    <div className="shell">
      <nav className="shell-nav">
        {/* Logo */}
        <div className="shell-nav-logo">
          <CHBMark size={32} />
        </div>

        {/* Primary pages */}
        <div className="shell-nav-section">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              className={`shell-nav-item ${page === item.id ? 'shell-nav-item--active' : ''}`}
              onClick={() => navigate(item.id)}
              title={item.label}
            >
              {item.icon}
              <span className="shell-nav-label">{item.label}</span>
            </button>
          ))}
        </div>

        {/* Future pages — visually distinct */}
        <div className="shell-nav-section shell-nav-section--future">
          <div className="shell-nav-divider" />
          {FUTURE_ITEMS.map((item) => (
            <button
              key={item.id}
              className="shell-nav-item shell-nav-item--future"
              title={`${item.label} (coming soon)`}
              disabled
            >
              {item.icon}
              <span className="shell-nav-label">{item.label}</span>
            </button>
          ))}
        </div>

        {/* Spacer + session info */}
        <div className="shell-nav-footer">
          <div className="shell-nav-org">CHB</div>
        </div>
      </nav>

      <div className="shell-content">
        {children}
      </div>
    </div>
  );
}
