import { useState } from 'react';
import { authenticate, configure } from '../api/odoo.js';
import { useBillStore } from '../store/useBillStore.js';
import { CHBLogoFull } from './CHBLogo.jsx';

export default function LoginScreen() {
  const [form, setForm] = useState({
    baseUrl: '',
    db: '',
    login: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const { setAuth, setAuthError, authError } = useBillStore();

  const handle = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    setLoading(true);
    setAuthError(null);
    try {
      configure({ baseUrl: form.baseUrl, db: form.db });
      await authenticate(form.db, form.login, form.password);
      setAuth(true);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen">
      <div className="login-card">
        <CHBLogoFull />
        <p className="login-sub">Bill verification · Connect to Odoo</p>

        <div className="field-group">
          <label>Odoo URL</label>
          <input
            type="url"
            value={form.baseUrl}
            onChange={handle('baseUrl')}
            placeholder="https://yourcompany.odoo.com"
            autoComplete="off"
          />
        </div>
        <div className="field-group">
          <label>Database</label>
          <input
            type="text"
            value={form.db}
            onChange={handle('db')}
            placeholder="your-database"
            autoComplete="off"
          />
        </div>
        <div className="field-row">
          <div className="field-group">
            <label>Login</label>
            <input
              type="text"
              value={form.login}
              onChange={handle('login')}
              autoComplete="username"
            />
          </div>
          <div className="field-group">
            <label>Password</label>
            <input
              type="password"
              value={form.password}
              onChange={handle('password')}
              autoComplete="current-password"
            />
          </div>
        </div>

        {authError && <div className="login-error">{authError}</div>}

        <button
          className="btn-primary btn-full"
          onClick={submit}
          disabled={loading || !form.baseUrl || !form.db || !form.login || !form.password}
        >
          {loading ? 'Connecting…' : 'Connect'}
        </button>
      </div>
    </div>
  );
}
