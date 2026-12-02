import { describe, expect, it } from 'vitest';
import { scoreJobAgainstCandidate } from '../src/server/services/matchingService';
import type { JobRecord } from '../src/types/career';

describe('Transparent Job Compatibility Scoring', () => {
  it('computes honest matching and missing skills without fabricating data', async () => {
    const job: JobRecord = {
      id: 'job-1',
      ownerUid: 'owner-1',
      sourceJobId: 'gh-1',
      sourcePlatform: 'Greenhouse',
      title: 'Java Full Stack Developer',
      company: 'TechCo',
      location: 'Hyderabad, India',
      requiredSkills: ['Java', 'Spring Boot', 'React', 'Kubernetes'],
      description: 'Looking for Java Spring Boot and React engineer with 1+ years experience.',
      originalUrl: 'https://example.com/job/1',
      canonicalUrl: 'https://example.com/job/1',
      fingerprint: 'fp1',
    };

    const output = await scoreJobAgainstCandidate(
      job,
      {
        profile: {
          ownerUid: 'owner-1',
          fullName: 'Induri Siva Krishna Reddy',
          email: 'owner@example.com',
          yearsExperience: 1,
          preferredLocations: ['Hyderabad', 'Remote'],
          preferredRoles: ['Java Developer', 'Full Stack Developer'],
        },
        skills: [
          { ownerUid: 'owner-1', name: 'Java', category: 'Backend', proficiency: 'Proficient', verified: true },
          { ownerUid: 'owner-1', name: 'Spring Boot', category: 'Backend', proficiency: 'Proficient', verified: true },
          { ownerUid: 'owner-1', name: 'React', category: 'Frontend', proficiency: 'Proficient', verified: true },
        ],
        experiences: [],
        projects: [],
        activeResume: null,
      },
      { includeAiReasoning: false }
    );

    expect(output.matchingSkills).toEqual(['Java', 'Spring Boot', 'React']);
    expect(output.missingMandatorySkills).toEqual(['Kubernetes']);
    expect(output.skillMatchScore).toBe(75);
    expect(output.locationCompatible).toBe(true);
    expect(output.overallScore).toBeGreaterThanOrEqual(70);
  });
});
