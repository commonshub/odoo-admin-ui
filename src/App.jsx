import { useEffect } from 'react';
import { useBillStore } from './store/useBillStore.js';
import { fetchBills, fetchVendors, fetchLabels } from './api/bills.js';
import { useNav } from './hooks/useNav.js';
import LoginScreen from './components/LoginScreen.jsx';
import AppShell from './components/AppShell.jsx';
import Dashboard from './pages/Dashboard.jsx';
import VerifyPage from './pages/VerifyPage.jsx';
import EventsPage from './pages/EventsPage.jsx';

export default function App() {
  const {
    isAuthenticated,
    setAuth,
    setBills, setVendors, setLabels,
    setLoading, setError,
    loading, error,
  } = useBillStore();

  const { page, navigate } = useNav();

  // Mock mode: skip the login screen and auto-authenticate immediately.
  // Runs once on mount only — store setters are stable.
  useEffect(() => {
    if (__MOCK__ && !isAuthenticated) {
      setAuth(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;

    async function loadData() {
      setLoading(true);
      setError(null);
      try {
        const [bills, vendors, labels] = await Promise.all([
          fetchBills(),
          fetchVendors(),
          fetchLabels(),
        ]);
        setBills(bills);
        setVendors(vendors);
        setLabels(labels);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadData();
    // Re-fetch only when auth changes — store setters are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  if (!isAuthenticated) return <LoginScreen />;

  if (loading) {
    return (
      <div className="app-loading">
        <div className="loading-spinner" />
        <p>Loading bills from Odoo…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app-error">
        <div className="error-icon">!</div>
        <h2>Connection error</h2>
        <p>{error}</p>
        <button className="btn-primary" onClick={() => window.location.reload()}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <AppShell page={page} navigate={navigate}>
      {__MOCK__ && <MockBanner />}
      {page === 'dashboard' && <Dashboard navigate={navigate} />}
      {page === 'verify'    && <VerifyPage />}
      {page === 'events'    && <EventsPage />}
    </AppShell>
  );
}

function MockBanner() {
  return (
    <div className="mock-banner">
      <span className="mock-banner-dot" />
      Mock mode — no Odoo connection · writes are logged to console only
    </div>
  );
}
