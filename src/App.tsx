import { useEffect, useState } from 'react';
import { cases } from './cases';
import { case001 } from './cases/case-001/case';
import Investigation from './features/investigation/Investigation';
import Library from './features/library/Library';
import { defaultLibraryFilters } from './features/library/libraryFilters';

type View = 'overview' | 'library' | 'investigation';

const pad = (value: number) => String(value).padStart(2, '0');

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

function App() {
  const [view, setView] = useState<View>('overview');
  const [caseId, setCaseId] = useState(case001.id);
  const [libraryFilters, setLibraryFilters] = useState(defaultLibraryFilters);
  const activeCase = cases.find((item) => item.id === caseId) ?? case001;

  useEffect(() => {
    if (view === 'library') document.querySelector<HTMLElement>('#library-title')?.focus();
  }, [view]);

  function show(next: View) {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openLibrary() {
    show('library');
  }

  function openCase(id: string) {
    setCaseId(id);
    show('investigation');
  }

  function openInvestigation() {
    openCase(case001.id);
  }

  function returnHome() {
    show('overview');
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
            onClick={() => {
              setView('overview');
            }}
          >
            Method
          </a>
          <button
            aria-current={view !== 'overview' ? 'page' : undefined}
            onClick={openLibrary}
            type="button"
          >
            Case library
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
                  <button className="button-secondary" onClick={openLibrary} type="button">
                    Browse all cases
                  </button>
                  <a className="text-link" href="#method">
                    Explore the method <span aria-hidden="true">↓</span>
                  </a>
                </div>
                <p className="scope-note">
                  {cases.length} synthetic practice {cases.length === 1 ? 'case is' : 'cases are'}{' '}
                  available, all drafts pending practitioner review. They are formative exercises,
                  not a certification or a secure examination.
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
                    <p className="card-kicker">Case 001 · Identity and SaaS</p>
                    <p className="card-heading">Suspicious sign-in, confident AI</p>
                  </div>
                </div>
                <div className="preview-metrics">
                  <div>
                    <strong>{pad(case001.evidence.length)}</strong>
                    <span>Evidence records</span>
                  </div>
                  <div>
                    <strong>{pad(case001.claims.length)}</strong>
                    <span>Claims to review</span>
                  </div>
                  <div>
                    <strong>{pad(case001.estimatedMinutes)}</strong>
                    <span>Minutes estimated</span>
                  </div>
                </div>
                <div className="triage-preview">
                  <span className="draft-chip">Prewritten simulation</span>
                  <p>“Exactly 423 CRM records were exfiltrated.”</p>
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
        ) : view === 'library' ? (
          <Library
            cases={cases}
            filters={libraryFilters}
            onFiltersChange={setLibraryFilters}
            onOpen={openCase}
          />
        ) : (
          <Investigation casePackage={activeCase} key={activeCase.id} onBack={openLibrary} />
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
