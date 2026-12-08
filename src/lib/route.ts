// Hash routes carry the case and step id only (ADR-001 amendment): never answers, notes or scores.
export type Route = 'overview' | { caseId: string; step: string };

/** Returns undefined for in-page anchors such as #method, which are not routes. */
export function parseHash(hash: string): Route | undefined {
  if (hash === '' || hash === '#' || hash === '#/') {
    return 'overview';
  }
  const match = /^#\/cases\/([^/]+)(?:\/([a-z-]+))?\/?$/.exec(hash);
  if (!match) {
    return undefined;
  }
  return { caseId: decodeURIComponent(match[1]!), step: match[2] ?? 'brief' };
}

export function stepHash(caseId: string, step: string): string {
  return `#/cases/${encodeURIComponent(caseId)}/${step}`;
}
