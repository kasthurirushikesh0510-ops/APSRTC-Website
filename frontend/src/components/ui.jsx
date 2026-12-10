import React, { useEffect, useRef, useState } from 'react';
import { I } from './icons.js';
import { Link, statusTone, humanize } from '../lib/core.jsx';
import { useLang } from '../lib/i18n.jsx';

export { I };

export function Button({ variant = 'primary', size, block, loading, children, className = '', ...p }) {
  return (
    <button className={['btn', 'btn-' + variant, size && 'btn-' + size, block && 'btn-block', className].filter(Boolean).join(' ')} disabled={loading || p.disabled} {...p}>
      {loading ? <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> : null}
      {children}
    </button>
  );
}
export const ButtonLink = ({ to, variant = 'primary', size, block, children, className = '', ...p }) => (
  <Link to={to} className={['btn', 'btn-' + variant, size && 'btn-' + size, block && 'btn-block', className].filter(Boolean).join(' ')} {...p}>{children}</Link>
);

export function Field({ label, error, hint, children, className = '', htmlFor }) {
  return (
    <div className={'field ' + className}>
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {error ? <span className="field-error" role="alert">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}
let uid = 0;
export function Input({ label, error, hint, className = '', fieldClass = '', textarea, ...p }) {
  const id = useRef('f' + ++uid).current;
  const Tag = textarea ? 'textarea' : 'input';
  return (
    <Field label={label} error={error} hint={hint} className={fieldClass} htmlFor={id}>
      <Tag id={id} className={(textarea ? 'textarea ' : 'input ') + (error ? 'invalid ' : '') + className} aria-invalid={!!error} {...p} />
    </Field>
  );
}
export function Select({ label, error, hint, options = [], placeholder, fieldClass = '', ...p }) {
  const id = useRef('f' + ++uid).current;
  return (
    <Field label={label} error={error} hint={hint} className={fieldClass} htmlFor={id}>
      <select id={id} className={'select ' + (error ? 'invalid' : '')} {...p}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
    </Field>
  );
}
export const Badge = ({ tone = '', children, icon }) => <span className={'badge ' + tone}>{icon}{children}</span>;
export const StatusBadge = ({ status }) => {
  const { tx } = useLang();
  return <Badge tone={statusTone(status)}>{tx(humanize(status))}</Badge>;
};
export const DemoTag = ({ children }) => {
  const { t } = useLang();
  return <span className="demo-tag"><I.LuFlaskConical size={12} />{children || t('demo')}</span>;
};

export function Notice({ tone = '', icon, title, children, className = '' }) {
  const Ico = icon || (tone === 'warn' ? I.LuTriangleAlert : tone === 'error' ? I.LuCircleX : tone === 'ok' ? I.LuCircleCheck : I.LuInfo);
  return (
    <div className={`notice ${tone} ${className}`}>
      <Ico size={18} />
      <div>{title && <div className="bold" style={{ marginBottom: 2 }}>{title}</div>}{children}</div>
    </div>
  );
}
export const Spinner = ({ label }) => <div className="row" style={{ justifyContent: 'center', padding: 32 }}><div className="spinner" />{label && <span className="muted">{label}</span>}</div>;
export const Empty = ({ icon: Ico = I.LuInbox, title, children }) => (
  <div className="empty"><Ico size={40} /><div className="bold" style={{ color: 'var(--navy)' }}>{title}</div>{children && <div className="small mt">{children}</div>}</div>
);
export const ErrorBox = ({ error, retry }) => {
  const { t } = useLang();
  return error ? <Notice tone="error" title={t('somethingWrong')}>{error.message} {retry && <button className="link-btn" onClick={retry}>{t('tryAgain')}</button>}</Notice> : null;
};

export function Modal({ open, onClose, title, children, footer, wide }) {
  const { t } = useLang();
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose?.();
    addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label={t('close')}><I.LuX size={18} /></button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}
export function Segmented({ value, onChange, options }) {
  return (
    <div className="segmented" role="tablist">
      {options.map((o) => <button key={o.value} type="button" role="tab" aria-selected={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  );
}
export function Accordion({ items }) {
  const { tx } = useLang();
  return (
    <div className="accordion">
      {items.map((it, i) => (
        <details key={i}><summary>{tx(it.q)}<I.LuChevronDown size={18} /></summary><div className="ans">{tx(it.a)}</div></details>
      ))}
    </div>
  );
}
export function PageHero({ title, subtitle, crumbs = [], children, tag }) {
  const { t } = useLang();
  return (
    <section className="page-hero">
      <div className="container">
        <div className="crumbs"><Link to="/">{t('home')}</Link>{crumbs.map((c, i) => <span key={i}> / {c.to ? <Link to={c.to}>{c.label}</Link> : c.label}</span>)}</div>
        <div className="row wrap" style={{ gap: 10 }}><h1>{title}</h1>{tag}</div>
        {subtitle && <p>{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}
export function Steps({ steps, current }) {
  return (
    <div className="steps">
      {steps.map((s, i) => (
        <React.Fragment key={s}>
          {i > 0 && <span className="sep" />}
          <span className={'st ' + (i < current ? 'done' : i === current ? 'on' : '')}>{s}</span>
        </React.Fragment>
      ))}
    </div>
  );
}
export function Pager({ page, pages, total, onPage }) {
  const { t } = useLang();
  return (
    <div className="pager">
      <span>{t('pagerText', { total: total.toLocaleString('en-IN'), page, pages })}</span>
      <div className="row" style={{ gap: 6 }}>
        <button className="icon-btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={t('prevPage')}><I.LuChevronLeft size={16} /></button>
        <button className="icon-btn" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label={t('nextPage')}><I.LuChevronRight size={16} /></button>
      </div>
    </div>
  );
}
export function useForm(initial) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const bind = (name, extra = {}) => ({
    name, value: values[name] ?? '', error: errors[name],
    onChange: (e) => { const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; setValues((s) => ({ ...s, [name]: v })); if (errors[name]) setErrors((s) => ({ ...s, [name]: undefined })); },
    ...extra,
  });
  return { values, setValues, errors, setErrors, bind };
}
export const req = (v, msg = 'Required') => (!v || !String(v).trim() ? msg : null);
export const isMobile = (v) => (/^[6-9]\d{9}$/.test(v || '') ? null : 'Enter a valid 10-digit mobile number');

function ChunkErrFallback({ err, onRetry }) {
  const { t } = useLang();
  return (
    <div className="card-pad">
      <Notice tone="error" title={t('failedLoadComp')}>
        {String(err.message || err)}{' '}
        <Button size="sm" variant="outline" onClick={onRetry}>{t('retry')}</Button>
      </Notice>
    </div>
  );
}

export class ChunkErrorBoundary extends React.Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(e) { console.error(e); }
  retry = () => this.setState({ err: null });
  render() {
    if (!this.state.err) return this.props.children;
    return <ChunkErrFallback err={this.state.err} onRetry={this.retry} />;
  }
}
