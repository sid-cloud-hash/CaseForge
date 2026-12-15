import { useMemo } from 'react';
import type { Callback } from '../../callback';
import type { CasePackage, EvidenceRecord } from '../../cases/types';
import { offsetFrom, formatTimestamp } from './investigationHelpers';

function EvidenceDetail({ record }: { record: EvidenceRecord }) {
  return (
    <article
      aria-live="polite"
      aria-labelledby="selected-evidence-title"
      className="evidence-detail"
    >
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

export interface EvidenceFilters {
  query: string;
  sourceFilter: string;
  order: 'oldest' | 'newest';
}

export function EvidenceExplorer({
  pkg,
  filters,
  onFiltersChange,
  selectedId,
  onSelect,
  compact = false,
}: {
  pkg: CasePackage;
  filters: EvidenceFilters;
  onFiltersChange: Callback<[filters: EvidenceFilters]>;
  selectedId: string;
  onSelect: Callback<[record: EvidenceRecord]>;
  compact?: boolean;
}) {
  const { query, sourceFilter, order } = filters;
  const firstTimestamp = useMemo(
    () =>
      [...pkg.evidence].sort((a, b) => a.timestampUtc.localeCompare(b.timestampUtc))[0]
        ?.timestampUtc ?? '',
    [pkg],
  );

  const sourceNames = useMemo(
    () => [...new Set(pkg.evidence.map((record) => record.sourceSystem))],
    [pkg],
  );

  const visibleRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    const matches = pkg.evidence.filter((record) => {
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

    return matches.sort((a, b) =>
      order === 'oldest'
        ? a.timestampUtc.localeCompare(b.timestampUtc)
        : b.timestampUtc.localeCompare(a.timestampUtc),
    );
  }, [pkg, query, sourceFilter, order]);

  const selected = pkg.evidence.find((record) => record.id === selectedId);
  const titleId = compact ? 'reference-evidence-title' : 'evidence-list-title';

  return (
    <div className={compact ? 'evidence-workspace is-compact' : 'evidence-workspace'}>
      <section aria-labelledby={titleId} className="evidence-list-panel">
        <div className="panel-title-row">
          <div>
            <p className="detail-kicker">Evidence pack</p>
            <h3 id={titleId}>{compact ? 'Evidence reference' : 'Records and audit events'}</h3>
          </div>
          <span aria-live="polite" className="count-chip" role="status">
            {visibleRecords.length} / {pkg.evidence.length}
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
              onChange={(event) => {
                onFiltersChange({ ...filters, query: event.currentTarget.value });
              }}
              placeholder="Search ID, actor, event, or detail"
            />
          </label>
          <label className="filter-select">
            <span className="visually-hidden">Filter by source system</span>
            <select
              value={sourceFilter}
              onChange={(event) => {
                onFiltersChange({ ...filters, sourceFilter: event.currentTarget.value });
              }}
            >
              <option value="all">All sources</option>
              {sourceNames.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </select>
          </label>
          <label className="filter-select">
            <span className="visually-hidden">Sort by time</span>
            <select
              value={order}
              onChange={(event) => {
                onFiltersChange({
                  ...filters,
                  order: event.currentTarget.value === 'newest' ? 'newest' : 'oldest',
                });
              }}
            >
              <option value="oldest">Oldest first</option>
              <option value="newest">Newest first</option>
            </select>
          </label>
        </div>

        <div className="evidence-list">
          {visibleRecords.map((record) => (
            <button
              aria-current={selectedId === record.id ? 'true' : undefined}
              className={selectedId === record.id ? 'evidence-row is-selected' : 'evidence-row'}
              key={record.id}
              onClick={() => {
                onSelect(record);
              }}
              type="button"
            >
              <span className="evidence-row-meta">
                <span className="evidence-id">{record.id}</span>
                <span>{new Date(record.timestampUtc).toISOString().slice(11, 19)} UTC</span>
                <span className="evidence-offset">
                  {offsetFrom(firstTimestamp, record.timestampUtc)}
                </span>
              </span>
              <span className="evidence-row-title">{record.eventType}</span>
              <span className="evidence-row-source">{record.sourceSystem}</span>
              <span className="outcome-chip">{record.outcome}</span>
            </button>
          ))}
          {visibleRecords.length === 0 && (
            <p className="empty-state">
              No evidence matches that search. Try another term or clear the source filter.
            </p>
          )}
        </div>
      </section>

      <div className="evidence-detail-column">
        {selected ? (
          <EvidenceDetail record={selected} />
        ) : (
          <div className="empty-detail">
            Select a record to inspect its source, action, outcome, and limitations.
          </div>
        )}
        {!compact && (
          <aside className="evidence-method-note">
            <span aria-hidden="true">i</span>
            <p>
              Evidence is presented as supplied. A record can establish that an event was logged
              without proving the human intent or downstream impact. T+ shows time since the first
              record in the pack.
            </p>
          </aside>
        )}
      </div>
    </div>
  );
}
