// Scan history for the logged-in user, saved on this device (AsyncStorage).
// With the backend connected, real scans also live in Supabase: they are
// merged in on login, and tip/delete changes are sent to the backend.
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './authStore';
import { fetchSavedScans, syncDelete, syncTip } from '../services/scanService';

const ScanContext = createContext(null);

export function ScanProvider({ children }) {
  const { user } = useAuth();
  const storageKey = user ? `cybertrace:scans:${user.id}` : null;
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    if (!storageKey) { setScans([]); setLoading(false); return; }
    AsyncStorage.getItem(storageKey)
      .then((raw) => setScans(raw ? JSON.parse(raw) : []))
      .catch(() => setScans([]))
      .finally(() => {
        setLoading(false);
        mergeSavedScans();
      });

    // After the device copy loads, bring in real scans saved in Supabase
    // (e.g. from another device). The server copy wins.
    const mergeSavedScans = () => fetchSavedScans()
      .then((remote) => {
        if (!remote?.length) return;
        setScans((prev) => {
          const ids = new Set(remote.map((s) => s.scan_id));
          const next = [...remote, ...prev.filter((s) => !ids.has(s.scan_id))]
            .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
          AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => {});
          return next;
        });
      })
      .catch(() => {});
  }, [storageKey]);

  const save = useCallback((updater) => {
    setScans((prev) => {
      const next = updater(prev);
      if (storageKey) AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, [storageKey]);

  const value = useMemo(() => ({
    scans, // newest first
    loading,
    latest: scans[0] ?? null,
    getScan: (id) => scans.find((s) => s.scan_id === id) ?? null,
    addScan: (scan) => save((prev) => [scan, ...prev]),
    // These return promises that reject with a message for the user if the
    // server couldn't save the change; the device copy then stays as it was.
    deleteScan: async (id) => {
      const scan = scans.find((s) => s.scan_id === id);
      if (scan) await syncDelete(scan); // delete on the server first
      save((prev) => prev.filter((s) => s.scan_id !== id));
    },
    clearScans: async () => {
      const outcome = await Promise.allSettled(scans.map(syncDelete));
      const deleted = new Set(scans.filter((_, i) => outcome[i].status === 'fulfilled').map((s) => s.scan_id));
      save((prev) => prev.filter((s) => !deleted.has(s.scan_id)));
      const failed = scans.length - deleted.size;
      if (failed) throw new Error(`${failed} ${failed === 1 ? 'scan' : 'scans'} couldn’t be deleted. Please try again.`);
    },
    toggleTip: async (scanId, tipKey) => {
      const scan = scans.find((s) => s.scan_id === scanId);
      if (!scan) return;
      const flip = () => save((prev) => prev.map((s) => {
        if (s.scan_id !== scanId) return s;
        const done = new Set(s.completedTips);
        if (done.has(tipKey)) done.delete(tipKey); else done.add(tipKey);
        return { ...s, completedTips: [...done] };
      }));
      flip(); // show it straight away
      try {
        await syncTip(scan, tipKey, !scan.completedTips.includes(tipKey));
      } catch (e) {
        flip(); // undo: the server didn't save it
        throw new Error(`Couldn’t save that tip: ${e.message}`);
      }
    },
  }), [scans, loading, save]);

  return createElement(ScanContext.Provider, { value }, children);
}

export function useScans() {
  return useContext(ScanContext);
}
