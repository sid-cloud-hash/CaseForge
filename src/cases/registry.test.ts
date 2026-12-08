import { describe, expect, it } from 'vitest';
import { cases } from '.';

describe('case registry', () => {
  it.each(cases.map((entry) => [entry.id, entry] as const))(
    '%s: metadata matches its case package and load() resolves the same module',
    async (_id, entry) => {
      expect(entry.id).toBe(entry.casePackage.id);
      expect(entry.title).toBe(entry.casePackage.title);
      const preview = entry.casePackage.claims.find((claim) => claim.id === entry.previewClaimId);
      expect(preview?.triageSentence).toBeTruthy();

      const loaded = await entry.load();
      expect(loaded.casePackage).toBe(entry.casePackage);
      expect(loaded.answerKey).toBe(entry.answerKey);
    },
  );

  it('has unique case identifiers', () => {
    const ids = cases.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
