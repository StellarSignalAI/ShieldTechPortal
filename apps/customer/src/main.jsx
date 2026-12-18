/* ShieldTech Customer Portal — entry.
   Ports the inline CustomerPortalApp shell from the prototype's "Customer Portal.html"
   verbatim (blank-canvas data, Hermes → ShieldTech AI renames, env-configured links). */
import '@shared/globals.js';

import '@fontsource/montserrat/200.css';
import '@fontsource/montserrat/300.css';
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/500.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import '@fontsource/ibm-plex-sans/300.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/jetbrains-mono/300.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';

import '@shared/styles/styles.css';
import '@shared/styles/viewport-lock.css';
import '@shared/orientation.js';
import '@shared/supabase.js';
import '@shared/auth.js';
import '@shared/passkey.js';
import '@shared/ai.js';
import '@shared/time.js';
import '@shared/tickets.js';
import '@shared/email.js';
import '@shared/pdf.js';
import '@shared/camera.js';
import '@shared/storage.js';
import '@shared/messaging.js';
import '@shared/proto-manifest-customer.js';
import '@shared/store-sync.js';

const React = window.React;
const ReactDOM = window.ReactDOM;
const { useState } = React;

requestAnimationFrame(function () {
  requestAnimationFrame(function () {
    document.documentElement.classList.add('anim-ready');
  });
});

const DEV = import.meta.env.DEV;
window.__shieldAppUrls = {
  portal: import.meta.env.VITE_PORTAL_APP_URL || (DEV ? 'http://localhost:4170' : 'https://portal.shieldtechsolutions.com'),
};

const TWEAK_DEFAULTS = {
  "tab": "dashboard"
};

/* ── Customer Nav Tabs ── */
const CUST_TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: '◉' },
  { id: 'score', label: 'Security Score', icon: '◎' },
  { id: 'sites', label: 'Sites', icon: '⬢' },
  { id: 'devices', label: 'Devices', icon: '⬡' },
  { id: 'photos', label: 'Photos', icon: '▣' },
  { id: 'footage', label: 'Footage', icon: '▸' },
  { id: 'access', label: 'Access', icon: '⎇' },
  { id: 'request', label: 'Book a visit', icon: '⚙' },
  { id: 'tickets', label: 'Tickets', icon: '☰' },
  { id: 'quotes', label: 'Quotes', icon: '✓' },
  { id: 'invoices', label: 'Invoices', icon: '⊞' },
  { id: 'planner', label: 'Planner', icon: '⫼' },
  { id: 'compliance', label: 'Compliance', icon: '⧉' },
  { id: 'drill', label: 'Drill', icon: '⏱' },
  { id: 'claims', label: 'Claims', icon: '⛨' },
  { id: 'remote', label: 'Remote', icon: '⊙' },
  { id: 'ai', label: 'Concierge', icon: '⟡' },
  { id: 'reports', label: 'Reports', icon: '◈' },
];

/* ── Device Status Screen ── */
function CustomerDevicesScreen() {
  const devices = [];
  const online = devices.filter(d => d.status === 'online').length;

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
        <StatCard label="ONLINE" value={`${online} / ${devices.length}`} mono={false} delay={0} />
        <StatCard label="CAMERAS" value={devices.filter(d => d.type === 'Camera').length} delay={80} />
        <StatCard label="ACCESS POINTS" value={devices.filter(d => d.type === 'Access').length} delay={160} />
        <StatCard label="30-DAY UPTIME" value="—" mono={false} delay={240} />
      </div>
      <GlassPanel style={{ padding: 0 }}>
        {devices.length === 0 && <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-low)', fontSize: 12 }}>No devices yet — your installed cameras, access points, alarm panels and recorders appear here with live status.</div>}
        {devices.length > 0 && <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['Device','Location','Type','Status','Uptime','Last Seen'].map((h, i) => (
                <th key={i} style={{ textAlign: 'left', padding: '10px 14px', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-low)', borderBottom: '1px solid var(--border-subtle)' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {devices.map((d, i) => (
              <tr key={i} style={{ transition: 'background 0.15s' }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(63,169,245,0.04)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                <td style={{ padding: '10px 14px', borderBottom: '1px solid rgba(63,169,245,0.04)', fontSize: 13, fontWeight: 500 }}>{d.name}</td>
                <td style={{ padding: '10px 14px', borderBottom: '1px solid rgba(63,169,245,0.04)', fontSize: 12, color: 'var(--text-mid)' }}>{d.location}</td>
                <td style={{ padding: '10px 14px', borderBottom: '1px solid rgba(63,169,245,0.04)', fontSize: 12, color: 'var(--text-mid)' }}>{d.type}</td>
                <td style={{ padding: '10px 14px', borderBottom: '1px solid rgba(63,169,245,0.04)' }}><StatusBadge status={d.status} /></td>
                <td className="mono" style={{ padding: '10px 14px', borderBottom: '1px solid rgba(63,169,245,0.04)', fontSize: 12 }}>{d.uptime}</td>
                <td className="mono" style={{ padding: '10px 14px', borderBottom: '1px solid rgba(63,169,245,0.04)', fontSize: 11, color: 'var(--text-low)' }}>{d.lastSeen}</td>
              </tr>
            ))}
          </tbody>
        </table>}
      </GlassPanel>
    </div>
  );
}

/* ── Customer Invoice Screen — REAL invoice_links rows (RLS: only the rows
   matching this account's email). "Pay Now" opens the real tokenized pay page
   (Stripe checkout when connected) — we never collect card numbers here. ── */
function CustomerInvoicesScreen() {
  const [state, setState] = React.useState({ loading: true, error: null, invoices: [] });
  React.useEffect(() => {
    const sb = window.__shieldSupabase;
    if (!sb) { setState({ loading: false, error: null, invoices: [] }); return; }
    sb.from('invoice_links').select('id, invoice_ref, amount, due_date, status, paid_at, token')
      .order('created_at', { ascending: false }).limit(100)
      .then(({ data, error }) => setState({ loading: false, error: error ? error.message : null, invoices: data || [] }));
  }, []);
  const { loading, error, invoices } = state;

  const payBase = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const payUrl = (inv) => `${payBase}/functions/v1/invoice-pay?token=${inv.token}`;
  const openInvoices = invoices.filter(i => i.status !== 'paid');
  const outstanding = openInvoices.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const paidYtd = invoices.filter(i => i.status === 'paid' && i.paid_at && new Date(i.paid_at).getFullYear() === new Date().getFullYear())
    .reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const nextDue = openInvoices.map(i => i.due_date).filter(Boolean).sort()[0];

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
        <StatCard label="OUTSTANDING" value={`$${outstanding.toLocaleString()}`} mono={false} delay={0} />
        <StatCard label="PAID (YTD)" value={`$${paidYtd.toLocaleString()}`} mono={false} delay={80} />
        <StatCard label="NEXT DUE" value={nextDue ? new Date(nextDue + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'} mono={false} delay={160} />
      </div>
      <GlassPanel style={{ padding: 0 }}>
        {loading && <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-low)', fontSize: 12 }}>Loading invoices…</div>}
        {!loading && error && <div style={{ padding: 30, textAlign: 'center', color: 'var(--status-warn)', fontSize: 12 }}>Couldn't load invoices: {error}</div>}
        {!loading && !error && invoices.length === 0 && <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-low)', fontSize: 12 }}>No invoices yet — invoices we send you appear here with secure online payment.</div>}
        {invoices.map((inv) => (
          <div key={inv.id} style={{
            display: 'flex', alignItems: 'center', gap: 14, padding: '14px 20px',
            borderBottom: '1px solid rgba(63,169,245,0.05)', transition: 'background 0.15s'
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(63,169,245,0.03)'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span className="mono" style={{ fontSize: 12, color: 'var(--brand)' }}>{inv.invoice_ref}</span>
                <StatusBadge status={inv.status === 'paid' ? 'paid' : 'pending'} label={inv.status === 'paid' ? 'Paid' : 'Due'} />
              </div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--text-low)', marginTop: 2 }}>
                {inv.due_date ? `Due: ${new Date(inv.due_date + 'T00:00:00').toLocaleDateString()}` : ''}
                {inv.paid_at ? `${inv.due_date ? ' · ' : ''}Paid: ${new Date(inv.paid_at).toLocaleDateString()}` : ''}
              </div>
            </div>
            <div className="mono" style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-high)' }}>${(Number(inv.amount) || 0).toLocaleString()}</div>
            <a href={payUrl(inv)} target="_blank" rel="noreferrer" style={{
              padding: '6px 16px', background: inv.status === 'paid' ? 'rgba(63,169,245,0.06)' : 'var(--brand)',
              border: inv.status === 'paid' ? '1px solid var(--border-subtle)' : 'none', borderRadius: 6,
              color: inv.status === 'paid' ? 'var(--text-mid)' : '#fff', fontSize: 12, fontWeight: 600,
              cursor: 'pointer', fontFamily: 'var(--font-body)', textDecoration: 'none',
              boxShadow: inv.status === 'paid' ? 'none' : '0 0 12px -4px rgba(63,169,245,0.3)'
            }}>{inv.status === 'paid' ? 'View' : 'View & Pay'}</a>
          </div>
        ))}
      </GlassPanel>
    </div>
  );
}

/* ── Customer Reports ── */
function CustomerReportsScreen() {
  const reports = [];

  return (
    <div>
      <h2 className="display" style={{ fontSize: 20, fontWeight: 300, marginBottom: 16 }}>Reports & Documents</h2>
      <GlassPanel>
        {reports.length === 0 && <div style={{ padding: 26, textAlign: 'center', color: 'var(--text-low)', fontSize: 12 }}>No reports yet — monthly health reports, incident reports and reviews are published here.</div>}
        {reports.map((r, i) => (
          <div key={i} style={{
            display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0',
            borderBottom: i < reports.length - 1 ? '1px solid rgba(63,169,245,0.05)' : 'none',
            cursor: 'pointer'
          }}>
            <Icon name={r.type === 'Health' ? 'reports' : r.type === 'Incident' ? 'warning-tri' : r.type === 'Review' ? 'clipboard' : 'compliance'} size={18} color="var(--text-mid)" style={{ opacity: 0.7, flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-high)' }}>{r.title}</div>
              <div style={{ fontSize: 11, color: 'var(--text-low)' }}>{r.date} · {r.pages} pages</div>
            </div>
            <button onClick={() => shieldModal({ kind: 'doc', title: r.title, docTitle: r.title, meta: `${r.date} · ${r.pages} pages`, downloadLabel: 'Download PDF', downloadMsg: `${r.title} downloaded`, paragraphs: [
              'This report was prepared for your records by ShieldTech Security.',
              { k: 'Date', v: r.date },
              { k: 'Pages', v: String(r.pages) },
              'The full document includes detailed findings, photos, and recommendations. Use Download to save a copy.'
            ] })} style={{
              padding: '4px 12px', background: 'rgba(63,169,245,0.06)',
              border: '1px solid var(--border-subtle)', borderRadius: 4,
              color: 'var(--brand)', fontSize: 11, cursor: 'pointer', fontFamily: 'var(--font-body)'
            }}>View PDF</button>
          </div>
        ))}
      </GlassPanel>
    </div>
  );
}

/* ── Customer Photos Screen (work documentation from ShieldTech techs) ── */
function CustomerPhotosScreen() {
  const [photos] = useShieldStore(photoStore);
  const [lightbox, setLightbox] = useState(null);
  /* SECURITY: only THIS customer's photos. Without a known company on the
     signed-in account we show none — never every customer's job sites. */
  const company = ((window.__shieldUser || {}).company || '').trim().toLowerCase();
  const mine = company
    ? (photos || []).filter(p => (p.customer || '').trim().toLowerCase() === company)
    : [];
  const pairs = completePairs(mine);
  const visits = [...new Set(mine.map(p => p.wo))].length;

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
        <StatCard label="WORK PHOTOS" value={mine.length} delay={0} />
        <StatCard label="DOCUMENTED VISITS" value={visits} delay={80} />
        <StatCard label="BEFORE / AFTER" value={pairs.length} delay={160} />
      </div>

      {pairs.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h2 className="display" style={{ fontSize: 18, fontWeight: 300, marginBottom: 12 }}>Before &amp; After</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: 16 }}>
            {pairs.map(pair => (
              <GlassPanel key={pair.id} style={{ padding: 14 }}>
                <BeforeAfterSlider before={pair.before} after={pair.after} caption={pair.after.label} />
                <div style={{ fontSize: 10, color: 'var(--text-low)', marginTop: 4 }}>{pair.before.techName} · {pair.after.day} · drag the handle to compare</div>
              </GlassPanel>
            ))}
          </div>
        </div>
      )}

      <h2 className="display" style={{ fontSize: 18, fontWeight: 300, marginBottom: 12 }}>All Work Photos</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 12 }}>
        {mine.map(p => <PhotoCard key={p.id} photo={p} onClick={() => setLightbox(p.id)} />)}
      </div>
      {mine.length === 0 && <GlassPanel style={{ padding: 40, textAlign: 'center', color: 'var(--text-low)', fontSize: 12 }}>No work photos yet</GlassPanel>}

      {lightbox && <PhotoLightbox photoId={lightbox} onClose={() => setLightbox(null)} />}
    </div>
  );
}

/* ── Main App ── */
function CustomerPortalApp() {
  const [t, setTweak] = window.useTweaks(TWEAK_DEFAULTS);
  // Restore the last screen on refresh/relaunch (device-local).
  React.useEffect(() => {
    const s = window.savedScreen('customer', null);
    if (s && s !== (t.tab || 'dashboard')) setTweak('tab', s);
  }, []);
  const tab = t.tab || 'dashboard';
  const setTab = (v) => { setTweak('tab', v); window.saveScreen('customer', v); };
  const [selectedTicket, setSelectedTicket] = useState(null);
  /* Which customer is signed in (resolved from the registry; published on __shieldUser.company). */
  const company = window.useCuCompany ? window.useCuCompany() : ((window.__shieldUser || {}).company || '');

  const screens = {
    dashboard: () => <React.Fragment>{window.CuHomeStrip && <window.CuHomeStrip company={company} go={setTab} />}<CustomerDashboardView onNavigate={(v) => setTab(v === 'ai-chat' ? 'ai' : v)} /></React.Fragment>,
    quotes: () => window.CuQuotesView ? <window.CuQuotesView company={company} onBook={() => setTab('request')} /> : <CustApprovalsInboxView />,
    request: () => window.CuRequestView ? <window.CuRequestView company={company} onDone={setTab} /> : <NewTicketView onNavigate={setTab} />,
    score: () => <CustSecurityScoreView />,
    sites: () => window.CuSitesView ? <window.CuSitesView onOpen={setTab} /> : <CustSitesView />,
    devices: () => window.CuDevicesView ? <window.CuDevicesView /> : <CustomerDevicesScreen />,
    photos: () => <CustomerPhotosScreen />,
    footage: () => <CustFootageFinderView />,
    access: () => window.CuAccessView ? <window.CuAccessView /> : <CustAccessView />,
    tickets: () => <TicketListView onNavigate={setTab} selectedTicket={selectedTicket} setSelectedTicket={setSelectedTicket} />,
    'new-ticket': () => <NewTicketView onNavigate={setTab} />,
    approvals: () => window.CuQuotesView ? <window.CuQuotesView company={company} onBook={() => setTab('request')} /> : <CustApprovalsInboxView />,
    invoices: () => window.CuInvoicesView ? <window.CuInvoicesView company={company} /> : <CustomerInvoicesScreen />,
    planner: () => <CustBudgetPlannerView />,
    compliance: () => <CustComplianceVaultView />,
    drill: () => <CustDrillView />,
    claims: () => <CustClaimPackView />,
    remote: () => <RemoteSessionView />,
    ai: () => <CustConciergeView />,
    reports: () => <CustomerReportsScreen />,
  };

  const Screen = screens[tab] || screens.dashboard;
  const activeTab = ['new-ticket'].includes(tab) ? 'tickets' : tab === 'approvals' ? 'quotes' : tab;

  const { TweaksPanel, TweakSection, TweakSelect, ShieldToastHost } = window;
  const me = window.__shieldUser || {};

  return (
    <div className="m-app-shell" style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--canvas)', '--m-nav-h': '34px' }}>
      {/* Header */}
      <header className="cp-header" style={{
        height: 56, flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 32px', borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--card)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src="uploads/ShieldTech Logo Transparent MK3.png" alt="ShieldTech" style={{ height: 26, objectFit: 'contain' }} />
          <span style={{ color: 'var(--text-low)', margin: '0 4px' }}>·</span>
          <span style={{ fontSize: 13, color: 'var(--text-mid)' }}>Customer Portal</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 600, color: '#fff' }}>{me.initials || '·'}</div>
        </div>
      </header>

      {/* Tab bar */}
      <div className="cp-tabs" style={{
        display: 'flex', gap: 0, padding: '0 32px', borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--card)', flexShrink: 0, overflowX: 'auto', scrollbarWidth: 'thin'
      }}>
        {CUST_TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            ref={el => { if (el && activeTab === t.id) { try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch { /* old browsers */ } } }}
            style={{
            padding: '10px 13px', display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0,
            background: 'none', border: 'none', borderBottom: activeTab === t.id ? '2px solid var(--brand)' : '2px solid transparent',
            color: activeTab === t.id ? 'var(--brand)' : 'var(--text-low)',
            fontSize: 12, cursor: 'pointer', fontFamily: 'var(--font-body)',
            transition: 'all 0.15s', fontWeight: activeTab === t.id ? 500 : 400
          }}>
            <span style={{ fontSize: 14 }}>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <style>{`
        .cp-main { padding: 24px 32px; }
        @media (max-width: 640px) {
          .cp-main { padding: 14px 14px calc(14px + env(safe-area-inset-bottom, 0px)); }
          .cp-two-col { grid-template-columns: minmax(0, 1fr) !important; }
          .cp-header { padding: 0 14px !important; }
          .cp-tabs { padding: 0 6px !important; }
        }
      `}</style>
      <main className="cp-main" style={{ flex: 1, overflow: 'auto' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <Screen />
        </div>
      </main>

      {/* Footer */}
      <footer style={{
        padding: '8px 32px calc(8px + env(safe-area-inset-bottom, 0px))', borderTop: '1px solid var(--border-subtle)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        fontSize: 10, color: 'var(--text-low)', flexShrink: 0
      }}>
        <span>{company || me.company || 'ShieldTech customer'}</span>
        <span>ShieldTech Unified Portal · ShieldTech AI {window.__shieldAIModel ? 'Online' : 'not configured'}</span>
      </footer>

      <TweaksPanel>
        <TweakSection label="Navigation" />
        <TweakSelect label="Tab" value={tab}
          options={['dashboard','score','sites','devices','photos','footage','access','request','tickets','new-ticket','quotes','approvals','invoices','planner','compliance','drill','claims','remote','ai','reports']}
          onChange={(v) => setTab(v)} />
      </TweaksPanel>
      <ShieldToastHost />
    </div>
  );
}

const ShieldAuthGate = window.ShieldAuthGate;
const EB = window.AppErrorBoundary || React.Fragment;
ReactDOM.createRoot(document.getElementById('root')).render(
  <ShieldAuthGate appId="customer"><EB><CustomerPortalApp /></EB></ShieldAuthGate>
);
