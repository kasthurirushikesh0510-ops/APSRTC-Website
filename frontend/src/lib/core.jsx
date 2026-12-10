// Router, API client, auth/session context, toasts and formatting helpers
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

// ---------------- router (History API) ----------------
const RouterCtx = createContext(null);
const parse = () => ({ path: decodeURI(location.pathname).replace(/\/+$/, '') || '/', query: Object.fromEntries(new URLSearchParams(location.search)), hash: location.hash });
export function RouterProvider({ children }) {
  const [loc, setLoc] = useState(parse);
  useEffect(() => { const f = () => setLoc(parse()); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  const navigate = useCallback((to, { replace = false } = {}) => {
    if (/^https?:/.test(to)) { location.href = to; return; }
    history[replace ? 'replaceState' : 'pushState'](null, '', to);
    setLoc(parse());
    if (!to.includes('#')) window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }, []);
  return <RouterCtx.Provider value={{ ...loc, navigate }}>{children}</RouterCtx.Provider>;
}
export const useRouter = () => useContext(RouterCtx);
export function Link({ to, children, className, onClick, ...rest }) {
  const { navigate, path } = useRouter();
  const active = to === path || (to !== '/' && path.startsWith(to.split('?')[0]) && to.split('?')[0].length > 1);
  return (
    <a href={to} className={[className, active ? 'active' : ''].filter(Boolean).join(' ')} {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || /^(https?:|mailto:|tel:)/.test(to) || rest.target) return;
        e.preventDefault(); navigate(to);
      }}>{children}</a>
  );
}
export function match(pattern, path) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  const m = re.exec(path);
  if (!m) return null;
  return Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
}
export const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();

// ---------------- API ----------------
export class ApiError extends Error { constructor(msg, status, details) { super(msg); this.status = status; this.details = details || {}; } }
const csrfToken = () => (document.cookie.match(/(?:^|; )csrf_token=([^;]+)/) || [])[1];
let csrfPrimed = null;
export async function api(
  path,
  { method = 'GET', body, raw, signal } = {}
) {
  if (method !== 'GET' && !csrfToken()) {
    csrfPrimed ||= fetch('/api/health', {
      credentials: 'same-origin'
    });

    await csrfPrimed;
  }

  const res = await fetch(path, {
    method,

    credentials: 'same-origin',

    headers: {
      ...(body
        ? { 'Content-Type': 'application/json' }
        : {}),

      ...(method !== 'GET'
        ? {
            'X-CSRF-Token':
              decodeURIComponent(csrfToken() || '')
          }
        : {})
    },

    body: body ? JSON.stringify(body) : undefined,

    signal
  });

  if (raw) return res;

  const data = res.headers
    .get('content-type')
    ?.includes('json')
      ? await res.json()
      : await res.text();

  if (!res.ok) {
    throw new ApiError(
      data?.error || `Request failed (${res.status})`,
      res.status,
      data?.details
    );
  }

  return data;
}
export function useApi(path, deps = []) {
  const [state, set] = useState({ data: null, loading: !!path, error: null });
  const reload = useCallback(() => {
    if (!path) { set({ data: null, loading: false, error: null }); return; }
    set((s) => ({ ...s, loading: true, error: null }));
    api(path).then((data) => set({ data, loading: false, error: null })).catch((error) => set({ data: null, loading: false, error }));
  }, [path]);
  useEffect(reload, [reload, ...deps]);
  return { ...state, reload, setData: (data) => set((s) => ({ ...s, data })) };
}

// ---------------- sessions (passenger / business / staff) ----------------
const SessionCtx = createContext(null);
export function SessionProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [business, setBusiness] = useState(undefined);
  const [staff, setStaff] = useState(undefined);
  const refresh = useCallback(async (which = 'all') => {
    if (which === 'all' || which === 'user') api('/api/auth/me').then(setUser).catch(() => setUser(null));
    if (which === 'all' || which === 'business') api('/api/logistics/auth/me').then(setBusiness).catch(() => setBusiness(null));
    if (which === 'all' || which === 'staff') api('/api/admin/auth/me').then(setStaff).catch(() => setStaff(null));
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  return <SessionCtx.Provider value={{ user, setUser, business, setBusiness, staff, setStaff, refresh }}>{children}</SessionCtx.Provider>;
}
export const useSession = () => useContext(SessionCtx);

// ---------------- toasts ----------------
const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, kind = 'info') => {
    const id = Math.random();
    setItems((l) => [...l, { id, text, kind }]);
    setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toast-host" role="status" aria-live="polite">{items.map((t) => <div key={t.id} className={'toast ' + t.kind}>{t.text}</div>)}</div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ---------------- helpers ----------------
export const money = (n) => (n == null ? '-' : '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 }));
export const dur = (min) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`; };
export const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const fmtDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => (d ? new Date(d.length === 10 ? d + 'T00:00:00Z' : d).toLocaleDateString('en-IN', { timeZone: d.length === 10 ? 'UTC' : 'Asia/Kolkata', ...opts }) : '-');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-');
export const weekday = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
export const statusTone = (s = '') => {
  const k = String(s).toUpperCase();
  if (/CONFIRMED|SUCCESS|DELIVERED|RESOLVED|PROCESSED|CREDITED|IN SERVICE|ACTIVE|ANSWERED|RUNNING/.test(k)) return 'green';
  if (/CANCEL|FAIL|INVALID|EXPIRED|CLOSED/.test(k)) return 'red';
  if (/WAIT|PENDING|PROGRESS|INITIATED|OPEN|TRANSIT|DISPATCH|MAINT|PARTIAL/.test(k)) return 'amber';
  return 'blue';
};
export const humanize = (s = '') => String(s).replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
export function useDebounced(value, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
export function useLocalState(key, initial) {
  const [v, setV] = useState(() => { try { const s = sessionStorage.getItem(key); return s ? JSON.parse(s) : initial; } catch { return initial; } });
  useEffect(() => { try { sessionStorage.setItem(key, JSON.stringify(v)); } catch {} }, [key, v]);
  return [v, setV];
}
export function useOutside(ref, fn) {
  useEffect(() => { const h = (e) => { if (ref.current && !ref.current.contains(e.target)) fn(); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, [ref, fn]);
}
export const useTitle = (t) => useEffect(() => { document.title = t ? `${t} · APSRTC` : 'APSRTC — Andhra Pradesh State Road Transport Corporation'; }, [t]);
export { useRef, useMemo };
