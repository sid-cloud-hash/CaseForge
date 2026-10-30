const plannedFeatures = [
  {
    number: '01',
    title: 'Inspect the evidence',
    description: 'Work from a focused pack of clearly identified synthetic records.',
  },
  {
    number: '02',
    title: 'Challenge each claim',
    description: 'Separate what the evidence supports from what remains uncertain.',
  },
  {
    number: '03',
    title: 'Explain your reasoning',
    description: 'Build a concise report that keeps conclusions tied to their sources.',
  },
];

function App() {
  return (
    <div className="app-shell" id="top">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <header className="site-header">
        <a aria-label="CaseForge home" className="brand" href="#top">
          <span aria-hidden="true" className="brand-mark">
            <span />
            <span />
            <span />
          </span>
          <span className="brand-name">CaseForge</span>
        </a>

        <nav aria-label="Primary" className="primary-nav">
          <a href="#approach">Approach</a>
          <a href="#roadmap">Roadmap</a>
        </nav>

        <span className="header-status">
          <span aria-hidden="true" className="status-dot" />
          Foundation preview
        </span>
      </header>

      <main id="main-content">
        <section aria-labelledby="hero-title" className="hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="eyebrow-line" />
              Evidence-first practice
            </p>
            <h1 id="hero-title">Make every conclusion traceable.</h1>
            <p className="hero-description">
              CaseForge is a focused practice space for learning to question incident claims, follow
              the evidence, and communicate what is—and isn’t—known.
            </p>
            <a className="text-link" href="#approach">
              Explore the approach <span aria-hidden="true">↓</span>
            </a>
            <p className="scope-note">
              The investigation experience is in development. No practice case is available yet.
            </p>
          </div>

          <aside aria-label="Planned investigation workflow" className="workflow-card">
            <div className="workflow-card-header">
              <span className="workflow-icon" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <div>
                <p className="card-kicker">The learning loop</p>
                <p className="card-heading">A clearer path from alert to reasoning</p>
              </div>
            </div>

            <ol className="workflow-list">
              {plannedFeatures.map((feature) => (
                <li className="workflow-step" key={feature.number}>
                  <span aria-hidden="true" className="step-number">
                    {feature.number}
                  </span>
                  <div>
                    <h2>{feature.title}</h2>
                    <p>{feature.description}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="planned-label">Planned for later phases</p>
          </aside>
        </section>

        <section aria-labelledby="approach-title" className="principles" id="approach">
          <div className="section-intro">
            <p className="eyebrow">
              <span className="eyebrow-line" />A deliberate approach
            </p>
            <h2 id="approach-title">Evidence before confidence.</h2>
          </div>
          <p>
            CaseForge is designed to help learners distinguish recorded facts, reasonable
            inferences, and unknowns. The goal is careful practice—not a claim of professional
            certification or real-world incident response.
          </p>
        </section>

        <section aria-labelledby="roadmap-title" className="roadmap" id="roadmap">
          <div className="roadmap-heading">
            <div>
              <p className="eyebrow">
                <span className="eyebrow-line" />
                In progress
              </p>
              <h2 id="roadmap-title">Building the foundation</h2>
            </div>
            <span className="phase-label">Phase 1 of 5</span>
          </div>
          <div className="roadmap-content">
            <p>
              This preview establishes the accessible application shell and development tooling.
              Synthetic case content, evidence review, scoring, and local report export are planned
              for future phases.
            </p>
            <span
              aria-label="Roadmap progress"
              aria-valuemax={100}
              aria-valuemin={0}
              aria-valuenow={20}
              className="progress-track"
              role="progressbar"
            >
              <span />
            </span>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <span>CaseForge</span>
        <p>Independent educational practice. Synthetic learning material only.</p>
      </footer>
    </div>
  );
}

export default App;
