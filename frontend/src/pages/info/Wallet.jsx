import React, { useState } from 'react';
import { api, useApi, useSession, useToast, money, fmtDateTime, useTitle } from '../../lib/core.jsx';
import { I, Button, ButtonLink, Notice, Spinner, Empty, Input, Select, PageHero } from '../../components/ui.jsx';

export function WalletPage() {
  useTitle('e-Wallet');
  const { user } = useSession();
  const toast = useToast();
  const { data, reload } = useApi(user ? '/api/wallet' : null, [user]);
  const [amt, setAmt] = useState(500);
  const [method, setMethod] = useState('UPI');
  const [busy, setBusy] = useState(false);
  const topup = async () => {
    setBusy(true);
    try { await new Promise((r) => setTimeout(r, 900)); await api('/api/wallet/topup', { method: 'POST', body: { amount: +amt, method } }); toast(`₹${amt} added (demo)`, 'ok'); reload(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHero title="APSRTC e-Wallet" subtitle="A prepaid balance for faster bookings, refunds and cashback." crumbs={[{ label: 'Wallet' }]} />
      <div className="container page-body">
        <Notice tone="warn" className="mb" title="Not the official APSRTC Wallet">No real money is processed. Balances and transactions are mock records for demonstration and no payment credentials are stored.</Notice>
        {user === undefined ? <Spinner /> : !user ? (
          <div className="card card-pad-lg center" style={{ maxWidth: 560, margin: '0 auto' }}><I.LuWallet size={44} color="var(--red)" /><h2 className="mt">Sign in to use the e-Wallet</h2><p className="muted">The wallet is linked to your passenger account. Demo account: ravi@apsrtc2.demo / Demo@1234</p><ButtonLink to="/account?next=/wallet">Sign in or register</ButtonLink></div>
        ) : !data ? <Spinner /> : (
          <div className="grid" style={{ gridTemplateColumns: 'minmax(0,380px) minmax(0,1fr)', gap: 22, alignItems: 'start' }}>
            <div className="stack">
              <div className="wallet-card"><div className="small" style={{ opacity: .8 }}>Available balance (demo)</div><div className="bal">{money(data.balance)}</div><div className="small mt" style={{ opacity: .8 }}>{user.name}</div></div>
              <div className="card card-pad-lg stack">
                <h3>Add money (demo)</h3>
                <div className="chip-row">{[200, 500, 1000, 2000].map((v) => <button key={v} className="chip" style={{ cursor: 'pointer', ...(+amt === v ? { borderColor: 'var(--red)', color: 'var(--red)' } : {}) }} onClick={() => setAmt(v)}>₹{v}</button>)}</div>
                <Input label="Amount" type="number" min={data.settings.minTopup} max={data.settings.maxTopup} value={amt} onChange={(e) => setAmt(e.target.value)} hint={`₹${data.settings.minTopup}–₹${data.settings.maxTopup} per top-up; max balance ₹${data.settings.maxBalance}`} />
                <Select label="Method (simulated)" value={method} onChange={(e) => setMethod(e.target.value)} options={[{ value: 'UPI', label: 'UPI' }, { value: 'CARD', label: 'Card (sandbox)' }, { value: 'NETBANKING', label: 'Internet banking' }]} />
                <Button loading={busy} onClick={topup}><I.LuPlus size={16} /> Add ₹{amt || 0}</Button>
              </div>
              {data.settings.cashbackPct > 0 && <Notice title="Promotional cashback (configured)">{data.settings.cashbackLabel}</Notice>}
            </div>
            <div className="card">
              <div className="card-head"><h3>Transaction history</h3><span className="small muted">{data.transactions.length} entries</span></div>
              <div className="table-wrap"><table className="table">
                <thead><tr><th>Date</th><th>Description</th><th className="right">Amount</th><th className="right">Balance</th></tr></thead>
                <tbody>{data.transactions.map((t) => <tr key={t.id}><td className="small">{fmtDateTime(t.createdAt)}</td><td>{t.description}<div className="xs muted mono">{t.ref}</div></td><td className="right bold" style={{ color: t.type === 'CREDIT' ? 'var(--green)' : 'var(--red)' }}>{t.type === 'CREDIT' ? '+' : '−'}{money(t.amount)}</td><td className="right">{money(t.balanceAfter)}</td></tr>)}</tbody>
              </table></div>
              {!data.transactions.length && <Empty title="No transactions yet" />}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default WalletPage;
