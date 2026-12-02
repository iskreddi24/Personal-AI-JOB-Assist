import { Type } from '@google/genai';
import * as cheerio from 'cheerio';
import {
  FAST_GEMINI_MODEL,
  generateStructuredJson,
  generateText,
  getGeminiClient,
  REASONING_GEMINI_MODEL,
} from './aiService';
import { evaluateAtsReadiness } from './resumeParserService';
import { assertSafeExternalUrl } from '../utils/ssrf';
import type {
  AtsReadinessReport,
  CandidateExperience,
  CandidateProfile,
  CandidateProject,
  CandidateSkill,
  CertificationRecord,
  CommunicationChannel,
  CommunicationTone,
  EducationRecord,
  InterviewQuestionItem,
  InterviewResponseItem,
  JobApplicationRecord,
  JobMatchRecord,
  JobRecord,
  ResumeRecord,
  ResumeTemplate,
} from '../../types/career';

export interface CandidateCareerBundle {
  profile: CandidateProfile | null;
  skills: CandidateSkill[];
  experiences: CandidateExperience[];
  projects: CandidateProject[];
  education: EducationRecord[];
  certifications: CertificationRecord[];
  activeResume: ResumeRecord | null;
}

function formatCandidateFactsForPrompt(bundle: CandidateCareerBundle): string {
  const skillList = bundle.skills.map((s) => `${s.name} (${s.proficiency})`).join(', ');
  const expText = bundle.experiences
    .map(
      (e) =>
        `- ${e.role} at ${e.company} (${e.startDate} - ${e.isCurrent ? 'Present' : e.endDate || 'N/A'}): ${(
          e.responsibilities || []
        ).join('; ')} | Tech: ${(e.technologies || []).join(', ')}`
    )
    .join('\n');
  const projText = bundle.projects
    .map(
      (p) =>
        `- ${p.title} [${(p.technologies || []).join(', ')}]: ${p.description} ${(
          p.highlights || []
        ).join('; ')}`
    )
    .join('\n');
  const eduText = bundle.education
    .map((ed) => `- ${ed.degree}${ed.fieldOfStudy ? ` in ${ed.fieldOfStudy}` : ''}, ${ed.institution} (${ed.endYear || ''})`)
    .join('\n');
  const certText = bundle.certifications.map((c) => `- ${c.name} (${c.issuer})`).join('\n');

  return `CANDIDATE FACTS (SOURCE OF TRUTH — DO NOT INVENT ANYTHING BEYOND THIS):
Name: ${bundle.profile?.fullName || 'Candidate'}
Headline: ${bundle.profile?.headline || 'Not provided'}
Email: ${bundle.profile?.email || 'Not provided'}
Phone: ${bundle.profile?.phone || 'Not provided'}
Location: ${bundle.profile?.location || 'Not provided'}
Notice Period: ${bundle.profile?.noticePeriod || 'Not provided'}
Summary: ${bundle.profile?.summary || 'Not provided'}
Verified Skills: ${skillList || bundle.activeResume?.extractedSkills?.join(', ') || 'None listed'}
Work Experience:
${expText || 'None listed'}
Projects:
${projText || 'None listed'}
Education:
${eduText || 'None listed'}
Certifications:
${certText || 'None listed'}
Uploaded Resume Excerpt:
${bundle.activeResume?.rawText?.slice(0, 3500) || 'No uploaded resume text'}
`;
}

export async function generateTailoredResume(params: {
  bundle: CandidateCareerBundle;
  job: JobRecord;
  template: ResumeTemplate;
}): Promise<
  | {
      ok: true;
      tailored: {
        title: string;
        summary: string;
        skills: string[];
        experiences: Array<{
          company: string;
          role: string;
          duration: string;
          location?: string;
          bullets: string[];
        }>;
        projects: Array<{
          title: string;
          technologies: string[];
          description: string;
          bullets: string[];
        }>;
        education: Array<{
          institution: string;
          degree: string;
          year?: string;
          grade?: string;
        }>;
        certifications: string[];
        achievements: string[];
        diffReport: {
          matchedKeywords: string[];
          missingQualifications: string[];
          reorganizedSections: string[];
          descriptionChanges: string[];
          parsingWarnings: string[];
        };
        atsAssessment: AtsReadinessReport;
      };
    }
  | { ok: false; error: string }
> {
  const facts = formatCandidateFactsForPrompt(params.bundle);

  const prompt = `You are a truthful career documentation assistant tailoring a resume for a specific job.
STRICT RULES:
1. NEVER invent employers, job titles, dates, degrees, certifications, metrics, or skills that are not explicitly present in CANDIDATE FACTS.
2. You MAY rephrase existing responsibilities and projects to emphasize relevant keywords from the target job ONLY where truthful.
3. Any required skill from the job that is NOT in CANDIDATE FACTS must be placed in diffReport.missingQualifications—NEVER added to the resume's skills or bullets.

${facts}

TARGET JOB:
Title: ${params.job.title}
Company: ${params.job.company}
Location: ${params.job.location || 'Unspecified'}
Required Skills: ${(params.job.requiredSkills || []).join(', ') || 'See description'}
Template Style: ${params.template}
Job Description:
${(params.job.description || '').slice(0, 3500)}

Return JSON matching:
{
  "title": "Tailored Resume - ${params.job.title} at ${params.job.company}",
  "summary": "2-3 sentence truthful professional summary tailored to this role",
  "skills": ["only real skills from candidate facts ordered by relevance to this job"],
  "experiences": [{ "company": "", "role": "", "duration": "", "location": "", "bullets": ["rephrased truthful bullets"] }],
  "projects": [{ "title": "", "technologies": [""], "description": "", "bullets": [""] }],
  "education": [{ "institution": "", "degree": "", "year": "", "grade": "" }],
  "certifications": [""],
  "achievements": [""],
  "diffReport": {
    "matchedKeywords": ["keywords from JD already supported by candidate facts"],
    "missingQualifications": ["JD requirements missing from candidate facts"],
    "reorganizedSections": ["which sections were prioritized for ${params.template}"],
    "descriptionChanges": ["short summary of how real bullets were reframed"],
    "parsingWarnings": ["honest warnings if any core JD skills are absent"]
  }
}`;

  const res = await generateStructuredJson<any>({
    model: REASONING_GEMINI_MODEL,
    prompt,
    temperature: 0.2,
  });

  if (!res.ok) {
    return { ok: false, error: 'error' in res ? res.error : 'AI request failed' };
  }

  const d = res.data;
  const plainTextForAts = [
    params.bundle.profile?.fullName || '',
    params.bundle.profile?.email || '',
    params.bundle.profile?.phone || '',
    d.summary || '',
    `Skills: ${(d.skills || []).join(', ')}`,
    ...(d.experiences || []).map((e: any) => `${e.role} ${e.company} ${(e.bullets || []).join(' ')}`),
    ...(d.projects || []).map((p: any) => `${p.title} ${p.description} ${(p.bullets || []).join(' ')}`),
    ...(d.education || []).map((ed: any) => `${ed.degree} ${ed.institution}`),
  ].join('\n');

  const atsAssessment = evaluateAtsReadiness(plainTextForAts, params.job.requiredSkills || []);

  return {
    ok: true,
    tailored: {
      title: d.title || `${params.job.title} — ${params.job.company}`,
      summary: d.summary || '',
      skills: Array.isArray(d.skills) ? d.skills : [],
      experiences: Array.isArray(d.experiences) ? d.experiences : [],
      projects: Array.isArray(d.projects) ? d.projects : [],
      education: Array.isArray(d.education) ? d.education : [],
      certifications: Array.isArray(d.certifications) ? d.certifications : [],
      achievements: Array.isArray(d.achievements) ? d.achievements : [],
      diffReport: {
        matchedKeywords: d.diffReport?.matchedKeywords || [],
        missingQualifications: d.diffReport?.missingQualifications || [],
        reorganizedSections: d.diffReport?.reorganizedSections || [],
        descriptionChanges: d.diffReport?.descriptionChanges || [],
        parsingWarnings: d.diffReport?.parsingWarnings || [],
      },
      atsAssessment,
    },
  };
}

export async function generateCoverLetter(params: {
  bundle: CandidateCareerBundle;
  job: JobRecord;
  tone: CommunicationTone;
}): Promise<{ ok: true; content: string } | { ok: false; error: string }> {
  const facts = formatCandidateFactsForPrompt(params.bundle);
  const prompt = `Write a tailored cover letter in a ${params.tone} tone.
STRICT RULES:
- Use ONLY real skills, projects, and experience from CANDIDATE FACTS.
- Do NOT fabricate recruiter names, metrics, or qualifications. Use "Hiring Team" if recruiter name is unknown.
- Keep it concise (3–4 paragraphs), specific to the company and role.

${facts}

TARGET JOB:
Role: ${params.job.title}
Company: ${params.job.company}
Location: ${params.job.location || 'Unspecified'}
Job Description: ${(params.job.description || '').slice(0, 2500)}
`;

  const res = await generateText({
    model: FAST_GEMINI_MODEL,
    prompt,
    temperature: 0.35,
  });

  return res.ok
    ? { ok: true, content: res.text }
    : { ok: false, error: 'error' in res ? res.error : 'AI text generation failed' };
}

export async function generateOutreachMessage(params: {
  bundle: CandidateCareerBundle;
  channel: CommunicationChannel;
  tone: CommunicationTone;
  job?: JobRecord | null;
  recipientName?: string;
  customContext?: string;
}): Promise<{ ok: true; subject?: string; body: string } | { ok: false; error: string }> {
  const facts = formatCandidateFactsForPrompt(params.bundle);
  const channelLabels: Record<CommunicationChannel, string> = {
    linkedin_connect: 'LinkedIn connection note (max 280 characters)',
    linkedin_followup: 'LinkedIn follow-up message after applying',
    email: 'Cold outreach email to hiring manager or HR',
    whatsapp: 'Concise professional WhatsApp message to recruiter',
    hr_followup: 'Polite application follow-up message after 5–7 days',
    interview_confirm: 'Interview slot confirmation message',
    salary_discussion: 'Salary expectation & compensation discussion reply',
    thank_you: 'Post-interview thank-you email',
    gmail_inbound: 'Reply to inbound recruiter email',
  };

  const prompt = `Draft a ${channelLabels[params.channel] || params.channel} in a ${params.tone} tone.
STRICT RULES:
- Use ONLY real facts from CANDIDATE FACTS.
- Do NOT invent email addresses, phone numbers, or recruiter names. Address as "${params.recipientName || 'Hiring Team'}".
${params.job ? `Target Role: ${params.job.title} at ${params.job.company}` : ''}
${params.customContext ? `Extra Context: ${params.customContext}` : ''}

${facts}

Return JSON: { "subject": "optional short email subject or empty string for chat/LinkedIn notes", "body": "message text" }`;

  const res = await generateStructuredJson<{ subject?: string; body: string }>({
    model: FAST_GEMINI_MODEL,
    prompt,
    temperature: 0.3,
  });

  if (!res.ok) return { ok: false, error: 'error' in res ? res.error : 'AI message failed' };
  return {
    ok: true,
    subject: res.data.subject || undefined,
    body: res.data.body,
  };
}

export async function researchCompanyIntelligence(params: {
  companyName: string;
  website?: string;
  careersUrl?: string;
  knownJobs?: JobRecord[];
}): Promise<
  | {
      ok: true;
      overview: string;
      techStack: string[];
      sources: string[];
      aiBriefing: string;
      verifiedWebsiteFetched: boolean;
    }
  | { ok: false; error: string }
> {
  const sources: string[] = [];
  let fetchedSnippet = '';
  let verifiedWebsiteFetched = false;

  const urlsToTry = [params.website, params.careersUrl].filter((u): u is string => Boolean(u?.trim()));
  for (const rawUrl of urlsToTry) {
    try {
      const parsed = await assertSafeExternalUrl(rawUrl);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(parsed.toString(), {
        signal: controller.signal,
        headers: { 'User-Agent': 'PersonalAICareerAssistant/1.0' },
      });
      clearTimeout(timer);
      if (res.ok) {
        verifiedWebsiteFetched = true;
        sources.push(parsed.toString());
        const html = await res.text();
        const $ = cheerio.load(html);
        const metaDesc = $('meta[name="description"]').attr('content') || '';
        const title = $('title').text().trim();
        const text = $('main, body').first().text().replace(/\s+/g, ' ').trim().slice(0, 3500);
        fetchedSnippet += `\nSource ${parsed.toString()}:\nTitle: ${title}\nMeta: ${metaDesc}\nText: ${text}\n`;
      }
    } catch {
      // Ignore unreachable website; stay honest in response
    }
  }

  const jobTechs = Array.from(
    new Set((params.knownJobs || []).flatMap((j) => j.requiredSkills || []))
  );
  if (params.knownJobs?.length) {
    sources.push(`${params.knownJobs.length} discovered job postings in workspace`);
  }

  const aiRes = await generateStructuredJson<{
    overview: string;
    techStack: string[];
    aiBriefing: string;
  }>({
    model: FAST_GEMINI_MODEL,
    prompt: `Prepare an honest Company Intelligence brief for "${params.companyName}".
CRITICAL RULE:
- Clearly distinguish verified website/job-posting facts from general interview preparation notes.
- NEVER invent recruiter names, personal emails, or internal headcount/funding numbers that are not in the verified sources below.

Verified Website Data:
${fetchedSnippet || 'No company website URL was fetched or accessible.'}

Known Job Skills from Saved Postings:
${jobTechs.join(', ') || 'None'}

Return JSON:
{
  "overview": "Factual overview grounded in the fetched website/postings (or state clearly that no website was fetched)",
  "techStack": ["only technologies evidenced in job postings or website"],
  "aiBriefing": "Practical engineering & interview prep focus areas for applying to ${params.companyName}"
}`,
  });

  if (!aiRes.ok) {
    const errMsg = 'error' in aiRes ? aiRes.error : 'AI briefing unavailable';
    return {
      ok: true,
      overview: fetchedSnippet
        ? fetchedSnippet.slice(0, 600)
        : `No verified website fetch succeeded for ${params.companyName} and AI briefing is currently unavailable (${errMsg}).`,
      techStack: jobTechs,
      sources,
      aiBriefing: `AI unavailable: ${errMsg}`,
      verifiedWebsiteFetched,
    };
  }

  return {
    ok: true,
    overview: aiRes.data.overview,
    techStack: Array.from(new Set([...jobTechs, ...(aiRes.data.techStack || [])])),
    sources,
    aiBriefing: aiRes.data.aiBriefing,
    verifiedWebsiteFetched,
  };
}

export async function generateInterviewQuestions(params: {
  bundle: CandidateCareerBundle;
  job: JobRecord;
}): Promise<{ ok: true; questions: InterviewQuestionItem[] } | { ok: false; error: string }> {
  const facts = formatCandidateFactsForPrompt(params.bundle);

  const res = await generateStructuredJson<{ questions: InterviewQuestionItem[] }>({
    model: REASONING_GEMINI_MODEL,
    prompt: `Generate 8 tailored interview questions for this candidate applying to "${params.job.title}" at "${params.job.company}".
Include:
- 4 technical questions grounded in the job's stack & the candidate's real projects/experience
- 2 system/architecture or debugging questions
- 2 behavioral/HR questions (including realistic notice period / transition questions if relevant)

${facts}

Job Description:
${(params.job.description || '').slice(0, 3000)}

Return JSON:
{
  "questions": [
    {
      "id": "q1",
      "type": "technical" | "architecture" | "hr",
      "topic": "short topic label",
      "question": "full interview question",
      "keyPoints": ["3-4 concrete points an interviewer expects"]
    }
  ]
}`,
  });

  if (!res.ok) return { ok: false, error: 'error' in res ? res.error : 'Question generation failed' };
  return { ok: true, questions: res.data.questions || [] };
}

export async function evaluateInterviewAnswer(params: {
  bundle: CandidateCareerBundle;
  job: JobRecord;
  question: InterviewQuestionItem;
  userAnswer: string;
}): Promise<{ ok: true; evaluation: InterviewResponseItem } | { ok: false; error: string }> {
  const facts = formatCandidateFactsForPrompt(params.bundle);

  const res = await generateStructuredJson<{
    technicalAccuracyScore: number;
    communicationScore: number;
    feedback: string;
    suggestedAnswer: string;
    followUpQuestion: string;
  }>({
    model: REASONING_GEMINI_MODEL,
    prompt: `Evaluate the candidate's interview answer honestly and constructively.
Use only real projects/experience from CANDIDATE FACTS when crafting the suggested improved answer.

${facts}

Target Role: ${params.job.title} at ${params.job.company}
Question (${params.question.type} - ${params.question.topic}): ${params.question.question}
Expected Key Points: ${params.question.keyPoints.join('; ')}

Candidate Answer:
"${params.userAnswer}"

Return JSON:
{
  "technicalAccuracyScore": 0-100 integer,
  "communicationScore": 0-100 integer,
  "feedback": "honest critique covering strengths and missing details",
  "suggestedAnswer": "concise strong answer grounded in the candidate's actual background",
  "followUpQuestion": "realistic interviewer follow-up question"
}`,
  });

  if (!res.ok) return { ok: false, error: 'error' in res ? res.error : 'Evaluation failed' };
  return {
    ok: true,
    evaluation: {
      questionId: params.question.id,
      question: params.question.question,
      answer: params.userAnswer,
      technicalAccuracyScore: Math.max(0, Math.min(100, Math.round(res.data.technicalAccuracyScore || 0))),
      communicationScore: Math.max(0, Math.min(100, Math.round(res.data.communicationScore || 0))),
      feedback: res.data.feedback || '',
      suggestedAnswer: res.data.suggestedAnswer || '',
      followUpQuestion: res.data.followUpQuestion || undefined,
    },
  };
}

export interface AssistantWorkspaceContext {
  profile: CandidateProfile | null;
  skills: CandidateSkill[];
  experiences: CandidateExperience[];
  projects: CandidateProject[];
  resumes: ResumeRecord[];
  jobs: JobRecord[];
  matches: JobMatchRecord[];
  applications: JobApplicationRecord[];
}

function executeSafeAgentTool(
  name: string,
  args: Record<string, any>,
  ctx: AssistantWorkspaceContext
): unknown {
  const matchByJobId = new Map<string, JobMatchRecord>();
  for (const m of ctx.matches) {
    if (m.jobId) matchByJobId.set(m.jobId, m);
  }

  switch (name) {
    case 'search_jobs': {
      const query = String(args.query || '').toLowerCase();
      const location = String(args.location || '').toLowerCase();
      return ctx.jobs
        .filter((j) => {
          const text = `${j.title} ${j.company} ${(j.requiredSkills || []).join(' ')} ${j.description || ''}`.toLowerCase();
          const okQuery = !query || text.includes(query);
          const okLoc = !location || (j.location || '').toLowerCase().includes(location);
          return okQuery && okLoc;
        })
        .slice(0, 10)
        .map((j) => ({
          id: j.id,
          title: j.title,
          company: j.company,
          location: j.location,
          score: j.id ? matchByJobId.get(j.id)?.overallScore : undefined,
          url: j.originalUrl,
        }));
    }

    case 'get_high_match_jobs': {
      const minScore = Number(args.minScore ?? 70);
      return ctx.matches
        .filter((m) => m.overallScore >= minScore)
        .sort((a, b) => b.overallScore - a.overallScore)
        .slice(0, 10)
        .map((m) => {
          const job = ctx.jobs.find((j) => j.id === m.jobId);
          return {
            jobId: m.jobId,
            title: job?.title || 'Unknown',
            company: job?.company || 'Unknown',
            overallScore: m.overallScore,
            category: m.category,
            matchingSkills: m.matchingSkills,
            missingMandatorySkills: m.missingMandatorySkills,
          };
        });
    }

    case 'compare_jobs': {
      const jobIds = Array.isArray(args.jobIds) ? args.jobIds : [];
      return jobIds.map((id: string) => {
        const job = ctx.jobs.find((j) => j.id === id);
        const match = matchByJobId.get(id);
        return {
          id,
          title: job?.title,
          company: job?.company,
          location: job?.location,
          requiredSkills: job?.requiredSkills,
          overallScore: match?.overallScore,
          missingMandatorySkills: match?.missingMandatorySkills,
          rejectionRisks: match?.rejectionRisks,
        };
      });
    }

    case 'find_missing_skills': {
      const freq = new Map<string, number>();
      for (const m of ctx.matches) {
        for (const s of m.missingMandatorySkills || []) {
          freq.set(s, (freq.get(s) || 0) + 1);
        }
      }
      return Array.from(freq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([skill, demandCount]) => ({ skill, demandCount }));
    }

    case 'get_applications_needing_followup': {
      const now = Date.now();
      return ctx.applications
        .filter((a) => {
          if (a.stage === 'Rejected' || a.stage === 'Withdrawn' || a.stage === 'Offer Received') {
            return false;
          }
          if (a.followUpAt && new Date(a.followUpAt).getTime() <= now) return true;
          if (a.stage === 'Applied' && a.appliedAt) {
            const days = (now - new Date(a.appliedAt).getTime()) / (1000 * 60 * 60 * 24);
            return days >= 5;
          }
          return false;
        })
        .map((a) => ({
          id: a.id,
          company: a.company,
          jobTitle: a.jobTitle,
          stage: a.stage,
          appliedAt: a.appliedAt,
          followUpAt: a.followUpAt,
        }));
    }

    case 'summarize_job_search': {
      const stageCounts: Record<string, number> = {};
      for (const a of ctx.applications) {
        stageCounts[a.stage] = (stageCounts[a.stage] || 0) + 1;
      }
      return {
        totalJobsSaved: ctx.jobs.length,
        totalScoredMatches: ctx.matches.length,
        highMatchesCount: ctx.matches.filter((m) => m.overallScore >= 70).length,
        totalApplications: ctx.applications.length,
        stageCounts,
        resumesCount: ctx.resumes.length,
        verifiedSkillsCount: ctx.skills.length,
      };
    }

    case 'analyze_rejection_or_no_call_trends': {
      const rejected = ctx.applications.filter((a) => a.stage === 'Rejected');
      const appliedOnly = ctx.applications.filter((a) => a.stage === 'Applied');
      const commonMissing = new Map<string, number>();
      for (const a of [...rejected, ...appliedOnly]) {
        const match = matchByJobId.get(a.jobId);
        for (const skill of match?.missingMandatorySkills || []) {
          commonMissing.set(skill, (commonMissing.get(skill) || 0) + 1);
        }
      }
      return {
        rejectedCount: rejected.length,
        staleAppliedCount: appliedOnly.length,
        frequentMissingSkillsInThoseRoles: Array.from(commonMissing.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8),
        rejectedNotes: rejected.map((r) => ({ company: r.company, role: r.jobTitle, notes: r.notes })),
      };
    }

    case 'prepare_interview_briefing': {
      const jobId = String(args.jobId || '');
      const job = ctx.jobs.find((j) => j.id === jobId) || ctx.jobs[0];
      if (!job) return { message: 'No jobs found in workspace yet.' };
      const match = job.id ? matchByJobId.get(job.id) : undefined;
      return {
        job: { title: job.title, company: job.company, requiredSkills: job.requiredSkills },
        match,
        candidateProjects: ctx.projects.map((p) => ({ title: p.title, technologies: p.technologies })),
      };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
}

export async function runCareerAssistantTurn(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  context: AssistantWorkspaceContext;
}): Promise<{ ok: true; reply: string; toolsUsed: string[] } | { ok: false; error: string }> {
  const client = getGeminiClient();
  if (!client) {
    return {
      ok: false,
      error: 'GEMINI_API_KEY is not configured on the server. Add it in environment settings to enable the AI Career Assistant.',
    };
  }

  const declarations = [
    {
      name: 'search_jobs',
      description: 'Search saved discovered jobs in the owner workspace by keyword or location.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'Skill, title, or company keyword' },
          location: { type: Type.STRING, description: 'Optional city or Remote filter' },
        },
      },
    },
    {
      name: 'get_high_match_jobs',
      description: 'Retrieve top matched jobs above a minimum compatibility score.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          minScore: { type: Type.NUMBER, description: 'Minimum match score 0-100' },
        },
      },
    },
    {
      name: 'compare_jobs',
      description: 'Compare specific saved jobs side-by-side.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          jobIds: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
    {
      name: 'find_missing_skills',
      description: 'Find the most frequently missing skills across all matched job postings.',
      parameters: { type: Type.OBJECT, properties: {} },
    },
    {
      name: 'get_applications_needing_followup',
      description: 'List active applications that are due for follow-up or stale after 5+ days.',
      parameters: { type: Type.OBJECT, properties: {} },
    },
    {
      name: 'summarize_job_search',
      description: 'Summarize overall counts of discovered jobs, matches, applications by stage, and profile assets.',
      parameters: { type: Type.OBJECT, properties: {} },
    },
    {
      name: 'analyze_rejection_or_no_call_trends',
      description: 'Analyze rejected or unresponded applications and missing skill patterns.',
      parameters: { type: Type.OBJECT, properties: {} },
    },
    {
      name: 'prepare_interview_briefing',
      description: 'Pull job details, match risks, and relevant candidate projects for interview preparation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          jobId: { type: Type.STRING },
        },
      },
    },
  ];

  const systemInstruction = `You are a private Personal AI Career Assistant for ${
    params.context.profile?.fullName || 'the workspace owner'
  }.
STRICT HONESTY RULES:
- Use the provided tools to inspect the owner's real saved jobs, matches, applications, and skills.
- NEVER invent jobs, company metrics, salary numbers, or candidate qualifications not present in the workspace context or tool outputs.
- If the workspace currently has 0 jobs, 0 resumes, or 0 applications, tell the user honestly and give clear next actions inside the app.
- Keep responses well-structured, concise, and actionable.`;

  const conversationContents = [
    ...params.history.slice(-8).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: [{ text: params.message }] },
  ];

  const toolsUsed: string[] = [];

  try {
    let response = await client.models.generateContent({
      model: REASONING_GEMINI_MODEL,
      contents: conversationContents,
      config: {
        systemInstruction,
        tools: [{ functionDeclarations: declarations }],
        temperature: 0.25,
      },
    });

    // Execute up to 3 tool-call rounds
    for (let step = 0; step < 3; step++) {
      const calls = response.functionCalls;
      if (!calls || calls.length === 0) break;

      const modelParts = response.candidates?.[0]?.content?.parts || [];
      conversationContents.push({ role: 'model', parts: modelParts as any });

      const functionResponseParts: any[] = [];
      for (const call of calls) {
        const fnName = call.name || '';
        if (fnName) toolsUsed.push(fnName);
        const result = executeSafeAgentTool(fnName, (call.args as Record<string, any>) || {}, params.context);
        functionResponseParts.push({
          functionResponse: {
            name: fnName,
            response: { result },
          },
        });
      }

      conversationContents.push({ role: 'user', parts: functionResponseParts });
      response = await client.models.generateContent({
        model: REASONING_GEMINI_MODEL,
        contents: conversationContents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: declarations }],
          temperature: 0.25,
        },
      });
    }

    return {
      ok: true,
      reply: response.text?.trim() || 'I checked your workspace data, but could not generate a summary.',
      toolsUsed: Array.from(new Set(toolsUsed)),
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'AI Career Assistant failed to process this request.',
    };
  }
}
