import { Fragment, useMemo, useState, type ReactNode } from 'react';
import type { EvidenceRecord } from '../../cases/types';

function formatTimestamp(timestamp: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: 'UTC',
    hour12: false,
  }).format(new Date(timestamp));
}

function EvidenceDetail({ record }: { record: EvidenceRecord }) {
  return (
    <article aria-labelledby="selected-evidence-title" className="evidence-detail">
      <div className="detail-heading">
        <div>
          <p className="detail-kicker">Selected evidence</p>
          <h3 id="selected-evidence-title">{record.eventType}</h3>
        </div>
        <span className="evidence-id">{record.id}</span>
      </div>
      <p className="detail-description">{record.details}</p>
      <dl className="detail-grid">
        <div>
          <dt>Timestamp (UTC)</dt>
          <dd>{formatTimestamp(record.timestampUtc)}</dd>
        </div>
        <div>
          <dt>Source system</dt>
          <dd>{record.sourceSystem}</dd>
        </div>
        <div>
          <dt>Actor</dt>
          <dd>{record.actor}</dd>
        </div>
        <div>
          <dt>Target</dt>
          <dd>{record.target}</dd>
        </div>
        <div>
          <dt>Action</dt>
          <dd>{record.action}</dd>
        </div>
        <div>
          <dt>Recorded outcome</dt>
          <dd>{record.outcome}</dd>
        </div>
      </dl>
      <div className="limitation-note">
        <strong>What this record does not establish</strong>
        <p>{record.limitation}</p>
      </div>
    </article>
  );
}

export default function EvidenceExplorer({
  evidence,
  selectedId,
  onSelect,
  recordAction,
}: {
  evidence: EvidenceRecord[];
  selectedId: string;
  onSelect: (record: EvidenceRecord) => void;
  /** Optional control rendered after each record row, e.g. a citation checkbox. */
  recordAction?: (record: EvidenceRecord) => ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const selectedRecord = evidence.find((record) => record.id === selectedId);

  const sourceNames = useMemo(
    () => [...new Set(evidence.map((record) => record.sourceSystem))],
    [evidence],
  );

  const visibleRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return evidence.filter((record) => {
      const matchesSource = sourceFilter === 'all' || record.sourceSystem === sourceFilter;
      const searchable = [
        record.id,
        record.timestampUtc,
        record.sourceSystem,
        record.eventType,
        record.actor,
        record.target,
        record.action,
        record.outcome,
        record.details,
        record.limitation,
      ]
        .join(' ')
        .toLowerCase();

      return matchesSource && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
  }, [evidence, query, sourceFilter]);

  return (
    <div className="evidence-workspace">
      <section aria-labelledby="evidence-list-title" className="evidence-list-panel">
        <div className="panel-title-row">
          <div>
            <p className="detail-kicker">Evidence pack</p>
            <h3 id="evidence-list-title">Records and audit events</h3>
          </div>
          <span aria-live="polite" className="count-chip" role="status">
            {visibleRecords.length} / {evidence.length}
          </span>
        </div>

        <div className="evidence-filters">
          <label className="filter-search">
            <span className="visually-hidden">Search evidence records</span>
            <span aria-hidden="true" className="search-symbol">
              ⌕
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder="Search ID, actor, event, or detail"
            />
          </label>
          <label className="filter-select">
            <span className="visually-hidden">Filter by source system</span>
            <select
              value={sourceFilter}
              onChange={(event) => setSourceFilter(event.currentTarget.value)}
            >
              <option value="all">All sources</option>
              {sourceNames.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="evidence-list">
          {visibleRecords.map((record) => (
            <Fragment key={record.id}>
              <button
                aria-current={selectedId === record.id ? 'true' : undefined}
                className={selectedId === record.id ? 'evidence-row is-selected' : 'evidence-row'}
                onClick={() => onSelect(record)}
                type="button"
              >
                <span className="evidence-row-meta">
                  <span className="evidence-id">{record.id}</span>
                  <span>{new Date(record.timestampUtc).toISOString().slice(11, 19)} UTC</span>
                </span>
                <span className="evidence-row-title">{record.eventType}</span>
                <span className="evidence-row-source">{record.sourceSystem}</span>
                <span className="outcome-chip">{record.outcome}</span>
              </button>
              {recordAction?.(record)}
            </Fragment>
          ))}
          {visibleRecords.length === 0 && (
            <p className="empty-state">
              No evidence matches that search. Try another term or clear the source filter.
            </p>
          )}
        </div>
      </section>

      <div className="evidence-detail-column">
        <p aria-live="polite" className="visually-hidden">
          {selectedRecord ? `Showing ${selectedRecord.id}, ${selectedRecord.eventType}` : ''}
        </p>
        {selectedRecord ? (
          <EvidenceDetail record={selectedRecord} />
        ) : (
          <div className="empty-detail">
            Select a record to inspect its source, action, outcome, and limitations.
          </div>
        )}
        <aside className="evidence-method-note">
          <span aria-hidden="true">i</span>
          <p>
            Evidence is presented as supplied. A record can establish that an event was logged
            without proving the human intent or downstream impact.
          </p>
        </aside>
      </div>
    </div>
  );
}
