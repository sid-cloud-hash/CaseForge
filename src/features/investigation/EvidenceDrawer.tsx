import { useEffect, useRef, useState } from 'react';
import type { EvidenceRecord, TriageClaim } from '../../cases/types';
import EvidenceExplorer from './EvidenceExplorer';

export default function EvidenceDrawer({
  claim,
  evidence,
  cited,
  onToggleCitation,
  onClose,
}: {
  claim: TriageClaim;
  evidence: EvidenceRecord[];
  cited: string[];
  onToggleCitation: (evidenceId: string) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selectedId, setSelectedId] = useState(cited[0] ?? evidence[0]?.id ?? '');

  // showModal makes the rest of the page inert and traps focus; Escape fires the close event.
  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  return (
    <dialog
      aria-labelledby="evidence-drawer-title"
      className="evidence-drawer"
      onClose={onClose}
      ref={dialogRef}
    >
      <div className="evidence-drawer-header">
        <div>
          <p className="detail-kicker">Claim {claim.id}</p>
          <h2 id="evidence-drawer-title">Evidence for {claim.id}</h2>
          <p className="evidence-drawer-claim">{claim.statement}</p>
        </div>
        <button
          className="button-secondary"
          onClick={() => dialogRef.current?.close()}
          type="button"
        >
          Close
        </button>
      </div>
      <p className="evidence-drawer-note">
        Tick the records you would cite for this claim. Citations are not scored; after you submit,
        feedback compares them with the answer key.
      </p>
      <EvidenceExplorer
        evidence={evidence}
        selectedId={selectedId}
        onSelect={(record) => setSelectedId(record.id)}
        recordAction={(record) => (
          <label className="cite-toggle">
            <input
              aria-label={`Cite for ${claim.id}: ${record.id}`}
              checked={cited.includes(record.id)}
              onChange={() => onToggleCitation(record.id)}
              type="checkbox"
            />
            <span aria-hidden="true">Cite for {claim.id}</span>
          </label>
        )}
      />
    </dialog>
  );
}
