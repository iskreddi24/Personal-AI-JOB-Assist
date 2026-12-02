import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import type { AtsReadinessReport } from '../../types/career.ts';
import { FAST_GEMINI_MODEL, generateStructuredJson } from './aiService.ts';

export async function extractTextFromResumeBuffer(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<string> {
  const lower = fileName.toLowerCase();

  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
    const parser = new PDFParse({ data: buffer });
    try {
      const pdfData = await parser.getText();
      return (pdfData.text || '').trim();
    } finally {
      await parser.destroy().catch(() => {});
    }
  }

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lower.endsWith('.docx')
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return (result.value || '').trim();
  }

  throw new Error('Unsupported resume file format. Only PDF and DOCX files are accepted.');
}

export function evaluateAtsReadiness(
  rawText: string,
  extractedSkills: string[],
  targetKeywords: string[] = [
    'Java',
    'Spring Boot',
    'React',
    'TypeScript',
    'JavaScript',
    'SQL',
    'REST API',
    'Git',
    'Tailwind CSS',
    'Node.js',
  ]
): AtsReadinessReport {
  const lower = rawText.toLowerCase();

  const expectedSections: Array<{ label: string; patterns: RegExp[] }> = [
    { label: 'Summary / Objective', patterns: [/\bsummary\b/i, /\bprofile\b/i, /\bobjective\b/i] },
    { label: 'Skills', patterns: [/\bskills\b/i, /\btechnologies\b/i, /\btech stack\b/i] },
    { label: 'Experience', patterns: [/\bexperience\b/i, /\bemployment\b/i, /\bwork history\b/i] },
    { label: 'Projects', patterns: [/\bprojects\b/i] },
    { label: 'Education', patterns: [/\beducation\b/i, /\bacademic\b/i, /\bdegree\b/i] },
  ];

  const sectionsFound: string[] = [];
  const sectionsMissing: string[] = [];
  for (const sec of expectedSections) {
    if (sec.patterns.some((rx) => rx.test(rawText))) {
      sectionsFound.push(sec.label);
    } else {
      sectionsMissing.push(sec.label);
    }
  }

  const hasEmail = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(rawText);
  const hasPhone = /(?:\+?\d[\d\s\-()]{7,16}\d)/.test(rawText);
  const hasLinks = /(github\.com|linkedin\.com|https?:\/\/)/i.test(rawText);

  const normalizedSkills = new Set(extractedSkills.map((s) => s.toLowerCase()));
  const matchedKeywords = targetKeywords.filter(
    (kw) => lower.includes(kw.toLowerCase()) || normalizedSkills.has(kw.toLowerCase())
  );
  const missingTargetKeywords = targetKeywords.filter(
    (kw) => !lower.includes(kw.toLowerCase()) && !normalizedSkills.has(kw.toLowerCase())
  );

  const keywordCoveragePercent = targetKeywords.length
    ? Math.round((matchedKeywords.length / targetKeywords.length) * 100)
    : 0;

  const sectionScore = Math.round((sectionsFound.length / expectedSections.length) * 40);
  const contactScore = (hasEmail ? 10 : 0) + (hasPhone ? 5 : 0) + (hasLinks ? 5 : 0);
  const keywordScore = Math.round((keywordCoveragePercent / 100) * 40);
  const overallReadinessPercent = Math.min(100, sectionScore + contactScore + keywordScore);

  const formattingNotes: string[] = [];
  if (rawText.length < 300) {
    formattingNotes.push('Extracted text is very short (< 300 chars). Ensure the PDF is text-based, not a scanned image.');
  }
  if (!hasEmail) formattingNotes.push('No email address detected in extracted text.');
  if (!hasPhone) formattingNotes.push('No phone number detected in extracted text.');
  if (!hasLinks) formattingNotes.push('Consider adding GitHub or LinkedIn links for recruiter verification.');
  if (sectionsMissing.length > 0) {
    formattingNotes.push(`Missing standard headings: ${sectionsMissing.join(', ')}.`);
  }
  if (formattingNotes.length === 0) {
    formattingNotes.push('Standard text-extractable layout with clear headings and contact details.');
  }

  return {
    overallReadinessPercent,
    keywordCoveragePercent,
    sectionsFound,
    sectionsMissing,
    contactChecks: { hasEmail, hasPhone, hasLinks },
    formattingNotes,
    missingTargetKeywords,
    disclaimer:
      'Transparent structural & keyword readiness check based on extracted text. Does not simulate proprietary vendor ATS scores.',
  };
}

export interface ParsedResumeStructure {
  extractedSkills: string[];
  extractedExperience: Array<{
    company: string;
    role: string;
    duration?: string;
    highlights?: string[];
  }>;
  extractedProjects: Array<{
    title: string;
    technologies?: string[];
    description?: string;
  }>;
  extractedEducation: Array<{
    institution: string;
    degree: string;
    year?: string;
  }>;
  extractedCertifications: string[];
  aiParsed: boolean;
  aiError?: string;
}

export async function parseResumeStructure(rawText: string): Promise<ParsedResumeStructure> {
  if (!rawText.trim()) {
    return {
      extractedSkills: [],
      extractedExperience: [],
      extractedProjects: [],
      extractedEducation: [],
      extractedCertifications: [],
      aiParsed: false,
      aiError: 'Resume text extraction returned empty content (scanned image PDF or blank file).',
    };
  }

  const prompt = `
Extract ONLY facts explicitly stated in the resume text below. Do NOT invent any companies, roles, dates, skills, projects, education, or certifications.
Return valid JSON matching exactly this schema:
{
  "extractedSkills": ["string"],
  "extractedExperience": [{"company": "string", "role": "string", "duration": "string", "highlights": ["string"]}],
  "extractedProjects": [{"title": "string", "technologies": ["string"], "description": "string"}],
  "extractedEducation": [{"institution": "string", "degree": "string", "year": "string"}],
  "extractedCertifications": ["string"]
}

RESUME TEXT:
${rawText.slice(0, 14000)}
`;

  const aiRes = await generateStructuredJson<{
    extractedSkills?: string[];
    extractedExperience?: Array<{ company: string; role: string; duration?: string; highlights?: string[] }>;
    extractedProjects?: Array<{ title: string; technologies?: string[]; description?: string }>;
    extractedEducation?: Array<{ institution: string; degree: string; year?: string }>;
    extractedCertifications?: string[];
  }>({
    prompt,
    model: FAST_GEMINI_MODEL,
    temperature: 0.1,
  });

  if (!aiRes.ok) {
    return {
      extractedSkills: [],
      extractedExperience: [],
      extractedProjects: [],
      extractedEducation: [],
      extractedCertifications: [],
      aiParsed: false,
      aiError: 'error' in aiRes ? aiRes.error : 'AI parsing unavailable',
    };
  }

  return {
    extractedSkills: Array.isArray(aiRes.data.extractedSkills) ? aiRes.data.extractedSkills : [],
    extractedExperience: Array.isArray(aiRes.data.extractedExperience) ? aiRes.data.extractedExperience : [],
    extractedProjects: Array.isArray(aiRes.data.extractedProjects) ? aiRes.data.extractedProjects : [],
    extractedEducation: Array.isArray(aiRes.data.extractedEducation) ? aiRes.data.extractedEducation : [],
    extractedCertifications: Array.isArray(aiRes.data.extractedCertifications) ? aiRes.data.extractedCertifications : [],
    aiParsed: true,
  };
}
