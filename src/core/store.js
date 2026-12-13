// Everything lives in this browser's localStorage for now (no account, nothing leaves the device
// except Open Library lookups). Moves to D1 behind sign-in once the app is deployed.
import { useEffect, useState } from 'react';

const PREFIX = 'riffle:';
export const load = (k, fallback) => { try { const v = localStorage.getItem(PREFIX + k); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } };
export const save = (k, v) => { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) { console.warn('riffle: could not save', k, e); } };
export const clearAll = () => Object.keys(localStorage).filter(k => k.startsWith(PREFIX)).forEach(k => localStorage.removeItem(k));

export function usePersistent(key, fallback) {
  const [v, setV] = useState(() => load(key, fallback));
  useEffect(() => { save(key, v); }, [key, v]);
  return [v, setV];
}
