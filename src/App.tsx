import { useEffect, useState } from 'react';
import { defaultCase } from './cases';
import Investigation, { discardWorkMessage } from './features/investigation/Investigation';
import { parseHash } from './lib/route';

type View = 'overview' | 'investigation';

const principles = [
  {
    number: '01',
    title: 'Interrogate the claim',
    description:
      'Treat confident triage as a hypothesis. Test each statement against the records before accepting its conclusion.',
  },
  {
    number: '02',
    title: 'Trace it to evidence',
    description:
      'Inspect source events, compare timestamps, and keep every conclusion tied to a stable evidence identifier.',
  },
  {
    number: '03',
    title: 'Explain what remains unknown',
    description:
      'Separate observed facts from inference. Missing telemetry is a reason to investigate, not permission to guess.',
  },
];

const { casePackage } = defaultCase;
const overviewTitle = document.title;

// In-page anchors (#method, #main-content) are not routes and leave the view unchanged.
function viewForHash(hash: string): View | undefined {
  const route = parseHash(hash);
  if (route === undefined) {
    return undefined;
  }
  return route !== 'overview' && route.caseId === casePackage.id ? 'investigation' : 'overview';
}
const previewSentence = casePackage.claims.find(
  (claim) => claim.id === defaultCase.previewClaimId,
)?.triageSentence;
const previewMetrics = [
  { value: casePackage.evidence.length, label: 'Evidence records' },
  { value: casePackage.claims.length, label: 'Claims to review' },
  { value: casePackage.estimatedMinutes, label: 'Minutes estimated' },
];

function App() {
  const [view, setView] = useState<View>(() => viewForHash(window.location.hash) ?? 'overview');
  const [hasWork, setHasWork] = useState(false);

  useEffect(() => {
    if (view === 'overview') {
      document.title = overviewTitle;
    }
  }, [view]);

  // Browser Back/Forward across the case boundary. hashchange cannot be cancelled, so a
  // declined confirm puts the case URL back with replaceState (no extra history entry).
  useEffect(() => {
    function followHash(event: HashChangeEvent) {
      const next = viewForHash(window.location.hash);
      if (!next || next === view) {
        return;
      }
      if (next === 'overview' && hasWork && !window.confirm(discardWorkMessage)) {
        window.history.replaceState(null, '', new URL(event.oldURL).hash);
        return;
      }
      setView(next);
    }
    window.addEventListener('hashchange', followHash);
    return () => window.removeEventListener('hashchange', followHash);
  }, [hasWork, view]);

  function confirmDiscard(): boolean {
    return !hasWork || window.confirm(discardWorkMessage);
  }

  function openInvestigation() {
    setView('investigation');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function returnHome() {
    if (!confirmDiscard()) {
      return;
    }
    setView('overview');
    if (parseHash(window.location.hash) !== 'overview') {
      window.location.hash = '#/';
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  return (
    <div className="app-shell" id="top">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <header className="site-header">
        <button
          aria-label="CaseForge home"
          className="brand brand-button"
          onClick={returnHome}
          type="button"
        >
          <span aria-hidden="true" className="brand-mark">
            <span />
            <span />
            <span />
          </span>
          <span className="brand-name">CaseForge</span>
        </button>

        <nav aria-label="Primary" className="primary-nav">
          <button
            aria-current={view === 'overview' ? 'page' : undefined}
            onClick={returnHome}
            type="button"
          >
            Overview
          </button>
          <a
            href="#method"
            onClick={(event) => {
              if (confirmDiscard()) {
                setView('overview');
              } else {
                event.preventDefault();
              }
            }}
          >
            Method
          </a>
          <button
            aria-current={view === 'investigation' ? 'page' : undefined}
            onClick={openInvestigation}
            type="button"
          >
            Open the lab
          </button>
        </nav>

        <span className="header-status">
          <span aria-hidden="true" className="status-dot" />
          Synthetic training · No account
        </span>
      </header>

      <main id="main-content">
        {view === 'overview' ? (
          <>
            <section aria-labelledby="hero-title" className="hero">
              <div className="hero-copy">
                <p className="eyebrow">
                  <span className="eyebrow-line" />
                  Evidence-first SOC practice
                </p>
                <h1 id="hero-title">Don't accept the summary. Verify the evidence.</h1>
                <p className="hero-description">
                  CaseForge helps you practise the judgement between an alert and an incident
                  conclusion: inspect the records, challenge each claim, and explain what the
                  evidence can—and cannot—establish.
                </p>
                <div className="hero-actions">
                  <button className="button-primary" onClick={openInvestigation} type="button">
                    Start the free case <span aria-hidden="true">→</span>
                  </button>
                  <a className="text-link" href="#method">
                    Explore the method <span aria-hidden="true">↓</span>
                  </a>
                </div>
                <p className="scope-note">
                  One synthetic practice case is available. It is a formative exercise, not a
                  certification or a secure examination.
                </p>
              </div>

              <aside aria-label="Case 001 preview" className="workflow-card">
                <div className="workflow-card-header">
                  <span aria-hidden="true" className="workflow-icon">
                    <span />
                    <span />
                    <span />
                  </span>
                  <div>
                    <p className="card-kicker">Case 001 · {defaultCase.domain}</p>
                    <p className="card-heading">{casePackage.title}</p>
                  </div>
                </div>
                <div className="preview-metrics">
                  {previewMetrics.map((metric) => (
                    <div key={metric.label}>
                      <strong>{String(metric.value).padStart(2, '0')}</strong>
                      <span>{metric.label}</span>
                    </div>
                  ))}
                </div>
                <div className="triage-preview">
                  <span className="draft-chip">Prewritten simulation</span>
                  <p>“{previewSentence}”</p>
                  <small>Can the supplied evidence actually establish that?</small>
                </div>
                <p className="planned-label">Draft content · Practitioner review pending</p>
              </aside>
            </section>

            <section aria-labelledby="method-title" className="method-section" id="method">
              <div className="method-heading">
                <div>
                  <p className="eyebrow">
                    <span className="eyebrow-line" />A deliberate approach
                  </p>
                  <h2 id="method-title">Evidence before confidence.</h2>
                </div>
                <p>
                  A strong analyst does not repeat a machine-generated conclusion. They trace it to
                  the underlying record, describe its limits, and retain uncertainty where the
                  evidence is incomplete.
                </p>
              </div>
              <div className="principle-grid">
                {principles.map((principle) => (
                  <article className="principle-card" key={principle.number}>
                    <span>{principle.number}</span>
                    <h3>{principle.title}</h3>
                    <p>{principle.description}</p>
                  </article>
                ))}
              </div>
            </section>

            <section aria-labelledby="case-title" className="case-promo">
              <div>
                <p className="eyebrow">
                  <span className="eyebrow-line" />
                  The first practice case
                </p>
                <h2 id="case-title">From suspicious activity to a defensible report.</h2>
                <p>
                  Review failed sign-ins, an approved MFA event, a mailbox rule, and a CRM export
                  job. Decide what is supported, contradicted, or not established, then build a
                  report that preserves the gaps.
                </p>
              </div>
              <button className="button-primary" onClick={openInvestigation} type="button">
                Open Case 001 <span aria-hidden="true">↗</span>
              </button>
            </section>
          </>
        ) : (
          <Investigation
            answerKey={defaultCase.answerKey}
            casePackage={casePackage}
            onBack={returnHome}
            onWorkChange={setHasWork}
          />
        )}
      </main>

      <footer className="site-footer">
        <span>CaseForge</span>
        <p>Independent educational practice · Fictional synthetic evidence only</p>
      </footer>
    </div>
  );
}

export default App;
