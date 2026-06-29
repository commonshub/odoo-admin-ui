import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { groupBills, orderedBills } from './billGroups.js';

// localStorage is unavailable in the test (node) environment — fall back to a
// no-op storage so persist degrades gracefully instead of throwing.
const noopStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};
const sessionStorage = createJSONStorage(() =>
  typeof localStorage !== 'undefined' ? localStorage : noopStorage
);

export const useBillStore = create(persist((set, get) => ({
  // Auth
  isAuthenticated: false,
  authError: null,

  // Data
  bills: [],
  vendors: [],
  labels: [],
  loading: false,
  error: null,

  // Current bill being verified
  currentBillId: null,
  currentLines: [],

  // Local edits (not yet saved)
  // { billId: { vendorId, lines: [{ id, labelId }] } }
  edits: {},

  // Confirmed bill ids
  confirmed: new Set(),
  skipped: new Set(),

  // ── Actions ──────────────────────────────────────────────

  setAuth: (val) => set({ isAuthenticated: val, authError: null }),
  setAuthError: (msg) => set({ authError: msg }),

  setBills: (bills) => {
    const { currentBillId } = get();
    const firstId = bills[0]?.id ?? null;
    set({
      bills,
      currentBillId: currentBillId ?? firstId,
    });
  },

  setVendors: (vendors) => set({ vendors }),
  setLabels: (labels) => set({ labels }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),

  selectBill: (billId) => set({ currentBillId: billId }),

  setCurrentLines: (lines) => {
    const { currentBillId, edits } = get();
    const existing = edits[currentBillId];
    set({
      currentLines: lines,
      edits: {
        ...edits,
        [currentBillId]: {
          vendorId: existing?.vendorId ?? null,
          lines: existing?.lines ?? lines.map((l) => ({ id: l.id, labelId: l.account_id?.[0] ?? null })),
        },
      },
    });
  },

  setEditVendor: (billId, vendorId) => {
    const { edits } = get();
    set({
      edits: {
        ...edits,
        [billId]: { ...edits[billId], vendorId },
      },
    });
  },

  setEditLineLabel: (billId, lineId, labelId) => {
    const { edits } = get();
    const billEdit = edits[billId] ?? { vendorId: null, lines: [] };
    const updatedLines = billEdit.lines.map((l) =>
      l.id === lineId ? { ...l, labelId } : l
    );
    set({
      edits: {
        ...edits,
        [billId]: { ...billEdit, lines: updatedLines },
      },
    });
  },

  confirmBill: (billId) => {
    const { confirmed, skipped, bills } = get();
    const newConfirmed = new Set(confirmed);
    newConfirmed.add(billId);
    // Confirming clears any earlier "skipped" flag so the bill can't appear in
    // both groups (the two Sets are kept mutually exclusive).
    const newSkipped = new Set(skipped);
    newSkipped.delete(billId);

    // Move to next pending bill
    const nextId = groupBills(bills, newConfirmed, newSkipped).pending[0]?.id ?? null;

    set({ confirmed: newConfirmed, skipped: newSkipped, currentBillId: nextId });
  },

  skipCurrentBill: () => {
    const { currentBillId, bills, confirmed, skipped } = get();
    const newSkipped = new Set(skipped);
    newSkipped.add(currentBillId);
    // Skipping clears any earlier "confirmed" flag (keep the Sets exclusive).
    const newConfirmed = new Set(confirmed);
    newConfirmed.delete(currentBillId);

    const nextId = groupBills(bills, newConfirmed, newSkipped).pending[0]?.id ?? null;

    set({ confirmed: newConfirmed, skipped: newSkipped, currentBillId: nextId });
  },

  getEditForBill: (billId) => {
    return get().edits[billId] ?? { vendorId: null, lines: [] };
  },

  getPendingBills: () => {
    const { bills, confirmed, skipped } = get();
    return groupBills(bills, confirmed, skipped).pending;
  },

  // Navigate to prev/next bill following the queue's visual order
  // (pending → skipped → confirmed), so ↑/↓ doesn't appear to jump between
  // the on-screen groups. Shares its ordering with BillQueue via billGroups.js.
  navigateBill: (direction) => {
    const { bills, currentBillId, confirmed, skipped } = get();
    if (bills.length === 0) return;
    const ordered = orderedBills(bills, confirmed, skipped);
    const idx = ordered.findIndex((b) => b.id === currentBillId);
    if (idx === -1) return;
    const next = idx + direction;
    if (next >= 0 && next < ordered.length) {
      set({ currentBillId: ordered[next].id });
    }
  },
}), {
  name: 'odoo-admin-ui-session',
  storage: sessionStorage,
  // Persist only per-session verification progress, not transient/auth state.
  // Sets are stored as arrays since JSON can't represent a Set.
  partialize: (s) => ({
    edits: s.edits,
    confirmed: [...s.confirmed],
    skipped: [...s.skipped],
  }),
  merge: (persisted, current) => ({
    ...current,
    ...persisted,
    confirmed: new Set(persisted?.confirmed ?? []),
    skipped: new Set(persisted?.skipped ?? []),
  }),
}));
