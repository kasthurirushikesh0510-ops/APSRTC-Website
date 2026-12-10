import React, { useState } from 'react';
import { api, useApi, useSession, useToast, money, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Button, ButtonLink, Notice, Spinner, Empty, Input, Select, PageHero } from '../../components/ui.jsx';

export function WalletPage() {
  const { t, tx, tfmtDateTime } = useLang();
  useTitle(t('wallet'));
  const { user } = useSession();
  const toast = useToast();
  const { data, reload } = useApi(user ? '/api/wallet' : null, [user]);
  const [amt, setAmt] = useState(500);
  const [method, setMethod] = useState('UPI');
  const [busy, setBusy] = useState(false);
  const topup = async () => {
    setBusy(true);
    try { await new Promise((r) => setTimeout(r, 900)); await api('/api/wallet/topup', { method: 'POST', body: { amount: +amt, method } }); toast(`₹${amt} (${t('demo')})`, 'ok'); reload(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHero title={t('walletTitle')} subtitle={t('walletSub')} crumbs={[{ label: t('wallet') }]} />
      <div className="container page-body">
        <Notice tone="warn" className="mb" title={t('notOfficialWallet')}>{t('notOfficialWalletDesc')}</Notice>
        {user === undefined ? <Spinner /> : !user ? (
          <div className="card card-pad-lg center" style={{ maxWidth: 560, margin: '0 auto' }}><I.LuWallet size={44} color="var(--red)" /><h2 className="mt">{t('signInUseWallet')}</h2><p className="muted">{t('demoAccountLabel')} ravi@apsrtc2.demo / Demo@1234</p><ButtonLink to="/account?next=/wallet">{t('signInOrReg')}</ButtonLink></div>
        ) : !data ? <Spinner /> : (
          <div className="grid" style={{ gridTemplateColumns: 'minmax(0,380px) minmax(0,1fr)', gap: 22, alignItems: 'start' }}>
            <div className="stack">
              <div className="wallet-card"><div className="small" style={{ opacity: .8 }}>{t('availBalDemo')}</div><div className="bal">{money(data.balance)}</div><div className="small mt" style={{ opacity: .8 }}>{user.name}</div></div>
              <div className="card card-pad-lg stack">
                <h3>{t('addMoneyDemo')}</h3>
                <div className="chip-row">{[200, 500, 1000, 2000].map((v) => <button key={v} className="chip" style={{ cursor: 'pointer', ...(+amt === v ? { borderColor: 'var(--red)', color: 'var(--red)' } : {}) }} onClick={() => setAmt(v)}>₹{v}</button>)}</div>
                <Input label={t('amountWord')} type="number" min={data.settings.minTopup} max={data.settings.maxTopup} value={amt} onChange={(e) => setAmt(e.target.value)} hint={t('minMaxTopupHint', { min: data.settings.minTopup, max: data.settings.maxTopup, cap: data.settings.maxBalance })} />
                <Select label={t('methodSim')} value={method} onChange={(e) => setMethod(e.target.value)} options={[{ value: 'UPI', label: t('upi') }, { value: 'CARD', label: `${t('creditCard')} (${t('sandbox')})` }, { value: 'NETBANKING', label: t('netbanking') }]} />
                <Button loading={busy} onClick={topup}><I.LuPlus size={16} /> {t('addAmt', { a: amt || 0 })}</Button>
              </div>
              {data.settings.cashbackPct > 0 && <Notice title={t('promoCashback')}>{tx(data.settings.cashbackLabel)}</Notice>}
            </div>
            <div className="card">
              <div className="card-head"><h3>{t('txnHistory')}</h3><span className="small muted">{t('entriesCount', { n: data.transactions.length })}</span></div>
              <div className="table-wrap"><table className="table">
                <thead><tr><th>{t('dateLabel')}</th><th>{t('descriptionCol')}</th><th className="right">{t('amountWord')}</th><th className="right">{t('balanceCol')}</th></tr></thead>
                <tbody>{data.transactions.map((tr) => <tr key={tr.id}><td className="small">{tfmtDateTime(tr.createdAt)}</td><td>{tx(tr.description)}<div className="xs muted mono">{tr.ref}</div></td><td className="right bold" style={{ color: tr.type === 'CREDIT' ? 'var(--green)' : 'var(--red)' }}>{tr.type === 'CREDIT' ? '+' : '−'}{money(tr.amount)}</td><td className="right">{money(tr.balanceAfter)}</td></tr>)}</tbody>
              </table></div>
              {!data.transactions.length && <Empty title={t('noTxnsYet')} />}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default WalletPage;
