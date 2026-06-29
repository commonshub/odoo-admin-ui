/**
 * Odoo JSON-RPC client
 * Communicates with Odoo via /web/dataset/call_kw
 *
 * In mock mode (__MOCK__ = true), all calls are routed to src/api/mock.js
 * instead of hitting a real Odoo server.
 */

import { mockAuthenticate, mockCallKw } from './mock.js';

let _baseUrl = '';
let _uid = null;
let _db = null;

export function configure({ baseUrl, db }) {
  _baseUrl = baseUrl.replace(/\/$/, '');
  _db = db;
}

async function rpc(url, params) {
  const response = await fetch(`${_baseUrl}${url}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      jsonrpc: '2.0',
      method: 'call',
      id: Math.floor(Math.random() * 1e9),
      params,
    }),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  const data = await response.json();

  if (data.error) {
    throw new Error(data.error.data?.message || data.error.message || 'Odoo RPC error');
  }

  return data.result;
}

export async function authenticate(db, login, password) {
  if (__MOCK__) {
    const result = await mockAuthenticate(db, login, password);
    _uid = result.uid;
    _db = db;
    return result;
  }

  const result = await rpc('/web/session/authenticate', { db, login, password });
  if (!result || !result.uid) throw new Error('Invalid credentials');
  _uid = result.uid;
  _db = db;
  return result;
}

export async function callKw(model, method, args = [], kwargs = {}) {
  if (__MOCK__) {
    return mockCallKw(model, method, args, kwargs);
  }

  return rpc('/web/dataset/call_kw', {
    model,
    method,
    args,
    kwargs: {
      context: { lang: 'nl_BE', tz: 'Europe/Brussels' },
      ...kwargs,
    },
  });
}

export function getUid() { return _uid; }
export function isAuthenticated() { return _uid !== null; }
