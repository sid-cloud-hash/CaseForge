import { useMemo, useState } from 'react';
import '../investigation/investigation.css';
import type { Callback } from '../../callback';
import { maximumScore } from '../../cases/grading';
import type { CasePackage } from '../../cases/types';
import {
  attemptProgress,
  attemptScore,
  clearAllAttempts,
  type Progress,
} from '../investigation/attempt';
import { buildInstructorRubric } from './instructorRubric';
import { defaultLibraryFilters, type LibraryFilters } from './libraryFilters';
import './library.css';

const progressText: Record<Progress, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  submitted: 'Submitted',
};

export default function Library({
  cases,
  filters,
  onFiltersChange,
  onOpen,
}: {
  cases: CasePackage[];
  filters: LibraryFilters;
  onFiltersChange: Callback<[filters: LibraryFilters]>;
  onOpen: Callback<[caseId: string]>;
}) {
  const { query, domain, progressFilter } = filters;
  const [revision, setRevision] = useState(0);
  const [status, setStatus] = useState('');

  const domains = useMemo(() => [...new Set(cases.map((item) => item.domain))], [cases]);
  const progress = useMemo(
    () =>
      new Map(
        cases.map((item) => [item.id, { state: attemptProgress(item), score: attemptScore(item) }]),
      ),
    // revision re-reads storage after "clear saved progress".
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cases, revision],
  );

  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hasFilters = Boolean(query || domain !== 'all' || progressFilter !== 'all');
  const visible = cases.filter((item) => {
    const text = [item.id, item.title, item.domain, item.difficulty, ...item.skills]
      .join(' ')
      .toLowerCase();
    return (
      (domain === 'all' || item.domain === domain) &&
      (progressFilter === 'all' || progress.get(item.id)?.state === progressFilter) &&
      terms.every((term) => text.includes(term))
    );
  });

  function resetFilters() {
    onFiltersChange(defaultLibraryFilters);
  }

  function clearProgress() {
    if (
      !window.confirm(
        'Delete all saved CaseForge progress from this browser? Decisions, citations, and report drafts for every case will be removed.',
      )
    ) {
      return;
    }
    const cleared = clearAllAttempts();
    setRevision((value) => value + 1);
    setStatus(
      cleared
        ? 'All saved progress was deleted from this browser.'
        : 'Unable to clear all saved progress. Check browser storage permissions and try again.',
    );
  }

  return (
    <section aria-labelledby="library-title" className="library-page">
      <div className="library-heading">
        <p className="eyebrow">
          <span className="eyebrow-line" />
          Practice cases
        </p>
        <h1 id="library-title" tabIndex={-1}>
          Case library
        </h1>
        <p>
          Each case is fictional, synthetic, and graded in your browser. Every case is a draft until
          an independent SOC practitioner has reviewed it.
        </p>
      </div>

      <div className="evidence-filters library-filters">
        <label className="filter-search">
          <span className="visually-hidden">Search cases</span>
          <span aria-hidden="true" className="search-symbol">
            ⌕
          </span>
          <input
            onChange={(event) => {
              onFiltersChange({ ...filters, query: event.currentTarget.value });
            }}
            placeholder="Search title, domain, or skill"
            type="search"
            value={query}
          />
        </label>
        <label className="filter-select">
          <span className="visually-hidden">Filter by domain</span>
          <select
            onChange={(event) => {
              onFiltersChange({ ...filters, domain: event.currentTarget.value });
            }}
            value={domain}
          >
            <option value="all">All domains</option>
            {domains.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="filter-select">
          <span className="visually-hidden">Filter by progress</span>
          <select
            onChange={(event) => {
              onFiltersChange({ ...filters, progressFilter: event.currentTarget.value });
            }}
            value={progressFilter}
          >
            <option value="all">All progress</option>
            {Object.entries(progressText).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button className="text-button" disabled={!hasFilters} onClick={resetFilters} type="button">
          Reset filters
        </button>
        <span aria-live="polite" className="count-chip" role="status">
          {visible.length} / {cases.length} cases
        </span>
      </div>

      <ul className="case-grid">
        {visible.map((item) => (
          <li className="case-card" key={item.id}>
            <p className="card-kicker">
              {item.id} · {item.domain}
            </p>
            <h2>{item.title}</h2>
            <p className="case-card-skills">{item.skills.join(' · ')}</p>
            <dl className="case-card-meta">
              <div>
                <dt>Difficulty</dt>
                <dd className="is-capitalised">{item.difficulty}</dd>
              </div>
              <div>
                <dt>Time</dt>
                <dd>{item.estimatedMinutes} min</dd>
              </div>
              <div>
                <dt>Claims</dt>
                <dd>{item.claims.length}</dd>
              </div>
              <div>
                <dt>Points</dt>
                <dd>{maximumScore(item)}</dd>
              </div>
            </dl>
            <div className="case-card-footer">
              <span className="draft-chip">Draft · review pending</span>
              {item.agentTrace?.length ? <span className="draft-chip">AI agent trace</span> : null}
              <span className="case-progress">
                {progressText[progress.get(item.id)?.state ?? 'not-started']}
                {progress.get(item.id)?.score != null &&
                  ` · ${progress.get(item.id)?.score}/${maximumScore(item)}`}
              </span>
            </div>
            <button
              aria-label={`${progress.get(item.id)?.state === 'not-started' ? 'Open case' : 'Resume case'} ${item.id}: ${item.title}`}
              className="button-primary"
              onClick={() => {
                onOpen(item.id);
              }}
              type="button"
            >
              {progress.get(item.id)?.state === 'not-started' ? 'Open case' : 'Resume case'}{' '}
              <span aria-hidden="true">→</span>
            </button>
            <details>
              <summary>Instructor materials · includes answers</summary>
              <p>Review a learner’s report alongside the case evidence and draft answer key.</p>
              <a
                download={`${item.id}-v${item.version}-instructor-rubric.md`}
                href={`data:text/markdown;charset=utf-8,${encodeURIComponent(buildInstructorRubric(item))}`}
              >
                Download {item.id} instructor rubric
              </a>
            </details>
          </li>
        ))}
      </ul>
      {visible.length === 0 && (
        <p className="empty-state">
          No cases match the current filters. Reset filters to see all cases.
        </p>
      )}

      <div className="library-privacy">
        <p>Progress is stored only in this browser&apos;s local storage. Nothing is uploaded.</p>
        <button className="text-button" onClick={clearProgress} type="button">
          Delete all saved progress
        </button>
        <p aria-live="polite">{status}</p>
      </div>
    </section>
  );
}
