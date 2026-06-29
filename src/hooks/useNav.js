/**
 * useNav — tiny hash-based router, no extra dependency needed.
 *
 * Pages are identified by a string key.
 * Usage:  const { page, navigate } = useNav();
 */
import { useState, useEffect } from 'react';

const PAGES = ['dashboard', 'verify', 'events'];
const DEFAULT = 'dashboard';

function getPage() {
  const hash = window.location.hash.replace('#', '');
  return PAGES.includes(hash) ? hash : DEFAULT;
}

export function useNav() {
  const [page, setPage] = useState(getPage);

  useEffect(() => {
    const handler = () => setPage(getPage());
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);

  function navigate(p) {
    window.location.hash = p;
  }

  return { page, navigate };
}
