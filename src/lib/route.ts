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
  try {
    return { caseId: decodeURIComponent(match[1]!), step: match[2] ?? 'brief' };
  } catch {
    // The hash is user-controlled; a malformed escape like %E0 must not crash the app.
    return undefined;
  }
}

export function stepHash(caseId: string, step: string): string {
  return `#/cases/${encodeURIComponent(caseId)}/${step}`;
}
