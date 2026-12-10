import React from 'react';
import { useApi, useTitle } from '../../lib/core.jsx';
import { I, Badge, PageHero } from '../../components/ui.jsx';

export function ContactPage() {
  useTitle('Contact us');
  const { data } = useApi('/api/content/page/contacts');
  return (
    <>
      <PageHero title="Contact Us" subtitle="Helplines and support desks. Verified details are marked with their source; unverified ones are clearly shown as placeholders." crumbs={[{ label: 'Contact Us' }]} />
      <div className="container page-body grid g2">
        {(data?.groups || []).map((g) => (
          <div key={g.group} className="card card-pad-lg">
            <h3>{g.group}</h3>
            {g.items.map((it) => (
              <div key={it.label} className="row top" style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                <span className="tile" style={{ padding: 0, border: 0 }}><span className="ico" style={{ width: 34, height: 34 }}>{it.href?.startsWith('tel') ? <I.LuPhone size={16} /> : it.href?.startsWith('mailto') ? <I.LuMail size={16} /> : <I.LuInfo size={16} />}</span></span>
                <div className="grow"><div className="xs muted">{it.label}</div>{it.href ? <a href={it.href} target={it.href.startsWith('http') ? '_blank' : undefined} rel={it.href.startsWith('http') ? 'noopener noreferrer' : undefined} className="bold">{it.value}</a> : <div className={'bold ' + (it.placeholder ? 'muted' : '')}>{it.value}</div>}
                  <div className="xs">{it.placeholder ? <Badge tone="amber">Placeholder</Badge> : it.source && <span className="muted">Source: {it.source}</span>}</div></div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

export default ContactPage;
