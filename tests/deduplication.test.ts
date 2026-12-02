import { describe, expect, it } from 'vitest';
import {
  computeJobFingerprint,
  deduplicateJobs,
  isExcludedJob,
  normalizeCanonicalUrl,
  type DiscoveredJobCandidate,
} from '../src/server/services/jobAdapters';

describe('Job normalization, filtering & deduplication', () => {
  it('strips tracking parameters when normalizing canonical job URLs', () => {
    const a = normalizeCanonicalUrl('https://boards.greenhouse.io/company/jobs/101/?utm_source=linkedin&gh_src=abc');
    const b = normalizeCanonicalUrl('https://boards.greenhouse.io/company/jobs/101');
    expect(a).toBe(b);
  });

  it('filters out BPO / voice process / unpaid fee-based roles cleanly', () => {
    expect(isExcludedJob('International Voice Process Executive', 'Inbound calls support').excluded).toBe(true);
    expect(isExcludedJob('Java Training cum Placement Program', 'Security deposit required').excluded).toBe(true);
    expect(isExcludedJob('Java Spring Boot Developer', 'Build REST APIs with React and MySQL').excluded).toBe(false);
  });

  it('deduplicates across canonical URLs and SHA-256 content fingerprints', () => {
    const fp = computeJobFingerprint('Java Developer', 'Acme Corp', 'Build Spring Boot services');
    const job1: DiscoveredJobCandidate = {
      sourceJobId: '1',
      sourcePlatform: 'Remotive',
      title: 'Java Developer',
      company: 'Acme Corp',
      description: 'Build Spring Boot services',
      originalUrl: 'https://example.com/jobs/1?utm_source=x',
      canonicalUrl: normalizeCanonicalUrl('https://example.com/jobs/1?utm_source=x'),
      fingerprint: fp,
      availabilityStatus: 'active',
      scrapedAt: new Date().toISOString(),
      lastVerifiedAt: new Date().toISOString(),
    };
    const job2: DiscoveredJobCandidate = {
      ...job1,
      sourceJobId: '2',
      originalUrl: 'https://mirror.example.org/apply/99',
      canonicalUrl: normalizeCanonicalUrl('https://mirror.example.org/apply/99'),
      fingerprint: fp,
    };

    const { uniqueJobs, duplicateCount } = deduplicateJobs(
      [job1, job2],
      new Set<string>(),
      new Set<string>()
    );
    expect(uniqueJobs).toHaveLength(1);
    expect(duplicateCount).toBe(1);
  });
});
