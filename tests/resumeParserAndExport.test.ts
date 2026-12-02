import { describe, expect, it } from 'vitest';
import { evaluateAtsReadiness } from '../src/server/services/resumeParserService';
import {
  renderTailoredResumeDocx,
  renderTailoredResumePdf,
} from '../src/server/services/resumeExportService';
import type { TailoredResumeRecord } from '../src/types/career';

describe('Resume ATS readiness & binary PDF/DOCX exports', () => {
  it('evaluates structural ATS readiness transparently', () => {
    const report = evaluateAtsReadiness(
      'Summary\nJava Spring Boot React developer.\nSkills: Java, Spring Boot, React, SQL, Git\nExperience\nSri Balaji Ads\nProjects\nJob Agent\nEducation\nB.Tech\nsiva@example.com +91 9876543210 https://github.com/iskreddi24',
      ['Java', 'Spring Boot', 'React', 'SQL', 'Git']
    );

    expect(report.contactChecks.hasEmail).toBe(true);
    expect(report.contactChecks.hasPhone).toBe(true);
    expect(report.contactChecks.hasLinks).toBe(true);
    expect(report.sectionsFound).toContain('Skills');
    expect(report.overallReadinessPercent).toBeGreaterThan(60);
  });

  it('exports valid binary PDF and DOCX buffers', async () => {
    const sample: TailoredResumeRecord = {
      ownerUid: 'owner-1',
      jobId: 'job-1',
      template: 'Java Full Stack',
      title: 'Java Full Stack Developer — TechCo',
      summary: 'Full stack developer building Spring Boot & React apps.',
      skills: ['Java', 'Spring Boot', 'React', 'MySQL'],
      experiences: [
        {
          company: 'Sri Balaji Ads',
          role: 'Software Developer',
          duration: '2024 - Present',
          bullets: ['Built Spring Boot APIs and React modules.'],
        },
      ],
      projects: [],
      education: [{ institution: 'JNTU', degree: 'B.Tech', year: '2024' }],
      certifications: [],
      achievements: [],
    };

    const pdfBuf = await renderTailoredResumePdf(sample, {
      fullName: 'Induri Siva Krishna Reddy',
      email: 'siva@example.com',
    });
    expect(pdfBuf.subarray(0, 4).toString('utf8')).toBe('%PDF');

    const docxBuf = await renderTailoredResumeDocx(sample, {
      fullName: 'Induri Siva Krishna Reddy',
      email: 'siva@example.com',
    });
    // DOCX is a ZIP archive starting with PK
    expect(docxBuf.subarray(0, 2).toString('utf8')).toBe('PK');
  });
});
