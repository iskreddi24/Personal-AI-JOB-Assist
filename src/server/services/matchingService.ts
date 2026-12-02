import {
  cosineSimilarity,
  FAST_GEMINI_MODEL,
  generateEmbedding,
  generateStructuredJson,
} from './aiService';
import type {
  CandidateExperience,
  CandidateProfile,
  CandidateProject,
  CandidateSkill,
  JobMatchRecord,
  JobRecord,
  MatchCategory,
  ResumeRecord,
} from '../../types/career';

export interface CandidateMatchContext {
  profile: CandidateProfile | null;
  skills: CandidateSkill[];
  experiences: CandidateExperience[];
  projects: CandidateProject[];
  activeResume: ResumeRecord | null;
  ollamaBaseUrl?: string;
  ollamaEmbeddingModel?: string;
}

export interface ComputedMatchOutput {
  overallScore: number;
  skillMatchScore: number;
  semanticScore?: number;
  category: MatchCategory;
  matchingSkills: string[];
  missingMandatorySkills: string[];
  missingPreferredSkills: string[];
  experienceGap: string;
  locationCompatible: boolean;
  salaryCompatible: string;
  positiveFactors: string[];
  rejectionRisks: string[];
  explanation: string;
  aiAvailable: boolean;
  embeddingAvailable: boolean;
  jobEmbedding?: number[];
  candidateEmbedding?: number[];
}

function classifyMatchCategory(score: number, missingMandatoryCount: number): MatchCategory {
  if (score >= 85 && missingMandatoryCount <= 1) return 'Excellent Match';
  if (score >= 70) return 'Strong Match';
  if (score >= 50) return 'Moderate Match';
  if (score >= 30) return 'Low Match';
  return 'Not Eligible';
}

function buildCandidateSkillSet(context: CandidateMatchContext): Set<string> {
  const skills = new Set<string>();
  for (const s of context.skills) {
    if (s.name?.trim()) skills.add(s.name.trim().toLowerCase());
  }
  for (const s of context.activeResume?.extractedSkills || []) {
    if (s?.trim()) skills.add(s.trim().toLowerCase());
  }
  for (const exp of context.experiences) {
    for (const t of exp.technologies || []) {
      if (t?.trim()) skills.add(t.trim().toLowerCase());
    }
  }
  for (const proj of context.projects) {
    for (const t of proj.technologies || []) {
      if (t?.trim()) skills.add(t.trim().toLowerCase());
    }
  }
  return skills;
}

function checkLocationCompatibility(job: JobRecord, profile: CandidateProfile | null): boolean {
  const jobLoc = `${job.location || ''} ${job.workArrangement || ''}`.toLowerCase();
  if (jobLoc.includes('remote')) return true;
  if (!profile?.preferredLocations?.length) return true;
  return profile.preferredLocations.some((pref) => {
    const clean = pref.trim().toLowerCase();
    return clean && jobLoc.includes(clean);
  });
}

function checkSalaryCompatibility(job: JobRecord, profile: CandidateProfile | null): string {
  if (!job.minSalary && !job.maxSalary) return 'Salary not disclosed in listing';
  if (!profile?.minSalaryLpa) return `Disclosed (${job.currency || ''} ${job.minSalary || ''}-${job.maxSalary || ''})`;
  if (job.currency === 'INR' && job.maxSalary) {
    const maxLpa = job.maxSalary > 1000 ? job.maxSalary / 100000 : job.maxSalary;
    return maxLpa >= profile.minSalaryLpa
      ? `Compatible (~${maxLpa.toFixed(1)} LPA meets ${profile.minSalaryLpa} LPA floor)`
      : `Below target (~${maxLpa.toFixed(1)} LPA vs ${profile.minSalaryLpa} LPA floor)`;
  }
  return `Listed in ${job.currency || 'unspecified currency'}: ${job.minSalary || '?'}–${job.maxSalary || '?'}`;
}

function estimateRequiredYears(job: JobRecord): number | null {
  const text = `${job.experienceLevel || ''} ${job.title} ${job.description || ''}`;
  const match = text.match(/(\d+)\s*\+?\s*(?:-|to)?\s*(\d+)?\s*years?/i);
  if (match && match[1]) {
    return parseInt(match[1], 10);
  }
  if (/senior|staff|principal|lead/i.test(job.title)) return 5;
  if (/mid|ii/i.test(job.title)) return 2;
  if (/junior|fresher|entry|associate|graduate/i.test(job.title)) return 0;
  return null;
}

export async function scoreJobAgainstCandidate(
  job: JobRecord,
  context: CandidateMatchContext,
  options?: { includeAiReasoning?: boolean }
): Promise<ComputedMatchOutput> {
  const candidateSkills = buildCandidateSkillSet(context);
  const jobRequired = Array.from(
    new Set((job.requiredSkills || []).map((s) => s.trim()).filter(Boolean))
  );
  const jobPreferred = Array.from(
    new Set((job.preferredSkills || []).map((s) => s.trim()).filter(Boolean))
  );

  const matchingSkills: string[] = [];
  const missingMandatorySkills: string[] = [];
  const missingPreferredSkills: string[] = [];

  for (const reqSkill of jobRequired) {
    const low = reqSkill.toLowerCase();
    const matched = Array.from(candidateSkills).some(
      (cs) => cs === low || cs.includes(low) || low.includes(cs)
    );
    if (matched) {
      matchingSkills.push(reqSkill);
    } else {
      missingMandatorySkills.push(reqSkill);
    }
  }

  for (const prefSkill of jobPreferred) {
    const low = prefSkill.toLowerCase();
    const matched = Array.from(candidateSkills).some(
      (cs) => cs === low || cs.includes(low) || low.includes(cs)
    );
    if (matched) {
      if (!matchingSkills.includes(prefSkill)) matchingSkills.push(prefSkill);
    } else {
      missingPreferredSkills.push(prefSkill);
    }
  }

  const skillMatchScore =
    jobRequired.length > 0
      ? Math.round((matchingSkills.length / (matchingSkills.length + missingMandatorySkills.length)) * 100)
      : 50; // Neutral 50 when listing did not specify structured skill tags

  // Title relevance
  const preferredRoles = context.profile?.preferredRoles || [
    'Java Developer',
    'Full Stack Developer',
    'Software Engineer',
    'Backend Developer',
    'Frontend Developer',
  ];
  const titleLower = job.title.toLowerCase();
  const titleMatches = preferredRoles.some((role) =>
    role
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .some((token) => titleLower.includes(token))
  );
  const titleScore = titleMatches ? 85 : 40;

  // Experience compatibility
  const requiredYears = estimateRequiredYears(job);
  const candidateYears = context.profile?.yearsExperience ?? 1;
  let experienceScore = 80;
  let experienceGap = 'Experience alignment looks reasonable';
  if (requiredYears !== null) {
    if (candidateYears >= requiredYears) {
      experienceScore = 95;
      experienceGap = `Meets requirement (${candidateYears} yrs vs ${requiredYears}+ yrs requested)`;
    } else if (requiredYears - candidateYears <= 1) {
      experienceScore = 70;
      experienceGap = `Slight stretch (${candidateYears} yrs vs ${requiredYears}+ yrs requested)`;
    } else {
      experienceScore = Math.max(20, 70 - (requiredYears - candidateYears) * 15);
      experienceGap = `Experience gap (${candidateYears} yrs vs ${requiredYears}+ yrs requested)`;
    }
  }

  const locationCompatible = checkLocationCompatibility(job, context.profile);
  const locationScore = locationCompatible ? 90 : 40;
  const salaryCompatible = checkSalaryCompatibility(job, context.profile);

  // Real semantic embeddings via Gemini / Ollama
  let semanticScore: number | undefined;
  let embeddingAvailable = false;
  let jobEmbedding = job.embedding;
  let candidateEmbedding = context.activeResume?.embedding || context.profile?.embedding;

  const ollamaOpts = context.ollamaBaseUrl
    ? { baseUrl: context.ollamaBaseUrl, embeddingModel: context.ollamaEmbeddingModel }
    : undefined;

  if (!candidateEmbedding?.length) {
    const candidateSummaryText = [
      context.profile?.headline || '',
      context.profile?.summary || '',
      context.activeResume?.rawText?.slice(0, 3500) || '',
      `Skills: ${Array.from(candidateSkills).join(', ')}`,
    ]
      .filter(Boolean)
      .join('\n');

    if (candidateSummaryText.trim().length > 20) {
      const embRes = await generateEmbedding(candidateSummaryText, ollamaOpts);
      if (embRes.ok) {
        candidateEmbedding = embRes.values;
      }
    }
  }

  if (!jobEmbedding?.length && (job.description || job.title)) {
    const jobText = `${job.title} at ${job.company}\nRequired: ${jobRequired.join(', ')}\n${(
      job.description || ''
    ).slice(0, 3500)}`;
    const embRes = await generateEmbedding(jobText, ollamaOpts);
    if (embRes.ok) {
      jobEmbedding = embRes.values;
    }
  }

  if (candidateEmbedding?.length && jobEmbedding?.length) {
    const cos = cosineSimilarity(candidateEmbedding, jobEmbedding);
    if (cos !== null) {
      embeddingAvailable = true;
      semanticScore = Math.max(0, Math.min(100, Math.round(((cos + 1) / 2) * 100)));
    }
  }

  // Deterministic composite score
  const baseComposite = Math.round(
    skillMatchScore * 0.45 +
      titleScore * 0.2 +
      experienceScore * 0.2 +
      locationScore * 0.15
  );

  const overallScore =
    embeddingAvailable && typeof semanticScore === 'number'
      ? Math.round(baseComposite * 0.72 + semanticScore * 0.28)
      : baseComposite;

  const positiveFactors: string[] = [];
  if (matchingSkills.length > 0) {
    positiveFactors.push(`Matched ${matchingSkills.length} key skills: ${matchingSkills.slice(0, 6).join(', ')}`);
  }
  if (locationCompatible) {
    positiveFactors.push(`Location/arrangement compatible (${job.location || job.workArrangement || 'Flexible'})`);
  }
  if (titleMatches) {
    positiveFactors.push(`Role title aligns with preferred tracks (${job.title})`);
  }
  if (embeddingAvailable && typeof semanticScore === 'number') {
    positiveFactors.push(`Vector semantic similarity: ${semanticScore}%`);
  }

  const rejectionRisks: string[] = [];
  if (missingMandatorySkills.length > 0) {
    rejectionRisks.push(`Missing listed skills: ${missingMandatorySkills.slice(0, 5).join(', ')}`);
  }
  if (!locationCompatible) {
    rejectionRisks.push(`Location mismatch: ${job.location || 'Unspecified'} vs preferred locations`);
  }
  if (requiredYears !== null && requiredYears - candidateYears > 1) {
    rejectionRisks.push(experienceGap);
  }
  if (jobRequired.length === 0) {
    rejectionRisks.push('Job description lacked explicit structured skill tags; manual JD review advised');
  }

  let explanation = `Deterministic compatibility score ${overallScore}% based on ${matchingSkills.length} matched skills, ${missingMandatorySkills.length} missing skills, ${experienceGap.toLowerCase()}, and location check.`;
  let aiAvailable = false;

  if (options?.includeAiReasoning !== false) {
    const aiRes = await generateStructuredJson<{
      explanation?: string;
      positiveFactors?: string[];
      rejectionRisks?: string[];
    }>({
      model: FAST_GEMINI_MODEL,
      prompt: `You are evaluating a real candidate-to-job fit. NEVER fabricate candidate skills or experience.

Candidate:
- Headline: ${context.profile?.headline || 'Not provided'}
- Years Experience: ${candidateYears}
- Verified Skills: ${Array.from(candidateSkills).join(', ') || 'None entered yet'}
- Experience Titles: ${context.experiences.map((e) => `${e.role} at ${e.company}`).join('; ') || 'None entered'}

Job:
- Title: ${job.title} at ${job.company}
- Location: ${job.location || 'Unspecified'}
- Required Skills Detected: ${jobRequired.join(', ') || 'None parsed'}
- Description Excerpt: ${(job.description || '').slice(0, 1800)}

Calculated Metrics:
- Overall Score: ${overallScore}%
- Matching Skills: ${matchingSkills.join(', ') || 'None'}
- Missing Skills: ${missingMandatorySkills.join(', ') || 'None'}
- Experience Note: ${experienceGap}

Return concise JSON:
{
  "explanation": "2-sentence honest fit summary",
  "positiveFactors": ["up to 3 concrete strengths"],
  "rejectionRisks": ["up to 3 concrete risks or gaps"]
}`,
    });

    if (aiRes.ok) {
      aiAvailable = true;
      if (aiRes.data.explanation) explanation = aiRes.data.explanation;
      if (Array.isArray(aiRes.data.positiveFactors) && aiRes.data.positiveFactors.length) {
        positiveFactors.splice(0, positiveFactors.length, ...aiRes.data.positiveFactors.slice(0, 4));
      }
      if (Array.isArray(aiRes.data.rejectionRisks) && aiRes.data.rejectionRisks.length) {
        rejectionRisks.splice(0, rejectionRisks.length, ...aiRes.data.rejectionRisks.slice(0, 4));
      }
    }
  }

  const category =
    jobRequired.length === 0 && !embeddingAvailable && !aiAvailable
      ? 'Needs Manual Review'
      : classifyMatchCategory(overallScore, missingMandatorySkills.length);

  return {
    overallScore,
    skillMatchScore,
    semanticScore,
    category,
    matchingSkills,
    missingMandatorySkills,
    missingPreferredSkills,
    experienceGap,
    locationCompatible,
    salaryCompatible,
    positiveFactors,
    rejectionRisks,
    explanation,
    aiAvailable,
    embeddingAvailable,
    jobEmbedding,
    candidateEmbedding,
  };
}

export function serializeMatchRecord(
  ownerUid: string,
  jobId: string,
  resumeId: string | undefined,
  output: ComputedMatchOutput
): Omit<JobMatchRecord, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    ownerUid,
    jobId,
    resumeId,
    overallScore: output.overallScore,
    skillMatchScore: output.skillMatchScore,
    semanticScore: output.semanticScore,
    category: output.category,
    matchingSkills: output.matchingSkills,
    missingMandatorySkills: output.missingMandatorySkills,
    missingPreferredSkills: output.missingPreferredSkills,
    experienceGap: output.experienceGap,
    locationCompatible: output.locationCompatible,
    salaryCompatible: output.salaryCompatible,
    positiveFactors: output.positiveFactors,
    rejectionRisks: output.rejectionRisks,
    explanation: output.explanation,
    aiAvailable: output.aiAvailable,
    embeddingAvailable: output.embeddingAvailable,
  };
}
