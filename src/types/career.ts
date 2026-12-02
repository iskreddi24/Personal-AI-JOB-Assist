export type SkillCategory = 'Frontend' | 'Backend' | 'Database' | 'Tools' | 'Practices' | 'Other';
export type SkillProficiency = 'Beginner' | 'Intermediate' | 'Proficient' | 'Advanced';

export type MatchCategory =
  | 'Excellent Match'
  | 'Strong Match'
  | 'Moderate Match'
  | 'Low Match'
  | 'Not Eligible'
  | 'Needs Manual Review'
  | 'AI Unavailable';

export type ApplicationStage =
  | 'Discovered'
  | 'Shortlisted'
  | 'Resume Generated'
  | 'Ready to Apply'
  | 'Applied'
  | 'Recruiter Contacted'
  | 'Assessment'
  | 'Interview Scheduled'
  | 'Interview Completed'
  | 'Offer Received'
  | 'Rejected'
  | 'Withdrawn';

export const APPLICATION_STAGES: ApplicationStage[] = [
  'Discovered',
  'Shortlisted',
  'Resume Generated',
  'Ready to Apply',
  'Applied',
  'Recruiter Contacted',
  'Assessment',
  'Interview Scheduled',
  'Interview Completed',
  'Offer Received',
  'Rejected',
  'Withdrawn',
];

export type ResumeTemplate =
  | 'Modern Professional'
  | 'Minimal ATS'
  | 'Java Full Stack'
  | 'Backend Developer'
  | 'Frontend Developer'
  | 'General Software Developer';

export const RESUME_TEMPLATES: ResumeTemplate[] = [
  'Modern Professional',
  'Minimal ATS',
  'Java Full Stack',
  'Backend Developer',
  'Frontend Developer',
  'General Software Developer',
];

export type CommunicationChannel =
  | 'linkedin_connect'
  | 'linkedin_followup'
  | 'email'
  | 'whatsapp'
  | 'hr_followup'
  | 'interview_confirm'
  | 'salary_discussion'
  | 'thank_you'
  | 'gmail_inbound';

export type CommunicationTone = 'Professional' | 'Concise' | 'Friendly' | 'Formal';

export type JobAdapterType =
  | 'greenhouse'
  | 'lever'
  | 'remotive'
  | 'arbeitnow'
  | 'remoteok'
  | 'career_page'
  | 'linkedin'
  | 'naukri'
  | 'indeed'
  | 'manual';

export interface CandidateProfile {
  ownerUid: string;
  fullName: string;
  headline?: string;
  email: string;
  phone?: string;
  location?: string;
  currentCompany?: string;
  yearsExperience?: number;
  noticePeriod?: string;
  immediateJoiner?: boolean;
  preferredRoles?: string[];
  preferredLocations?: string[];
  minSalaryLpa?: number;
  workModes?: string[];
  excludeTraining?: boolean;
  excludeBpo?: boolean;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  summary?: string;
  embedding?: number[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CandidateSkill {
  id?: string;
  ownerUid: string;
  name: string;
  category: SkillCategory;
  proficiency: SkillProficiency;
  yearsUsed?: number;
  verified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CandidateExperience {
  id?: string;
  ownerUid: string;
  company: string;
  role: string;
  location?: string;
  startDate: string;
  endDate?: string;
  isCurrent: boolean;
  responsibilities?: string[];
  achievements?: string[];
  technologies?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CandidateProject {
  id?: string;
  ownerUid: string;
  title: string;
  role?: string;
  duration?: string;
  technologies?: string[];
  description: string;
  highlights?: string[];
  repoUrl?: string;
  liveUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EducationRecord {
  id?: string;
  ownerUid: string;
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  startYear?: string;
  endYear?: string;
  grade?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CertificationRecord {
  id?: string;
  ownerUid: string;
  name: string;
  issuer: string;
  issueDate?: string;
  credentialId?: string;
  credentialUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AtsReadinessReport {
  overallReadinessPercent: number;
  keywordCoveragePercent: number;
  sectionsFound: string[];
  sectionsMissing: string[];
  contactChecks: {
    hasEmail: boolean;
    hasPhone: boolean;
    hasLinks: boolean;
  };
  formattingNotes: string[];
  missingTargetKeywords: string[];
  disclaimer: string;
}

export interface ResumeRecord {
  id?: string;
  ownerUid: string;
  versionLabel: string;
  fileName: string;
  mimeType?: string;
  fileSize?: number;
  rawText: string;
  extractedSkills?: string[];
  extractedExperience?: Array<{
    company: string;
    role: string;
    duration?: string;
    highlights?: string[];
  }>;
  extractedProjects?: Array<{
    title: string;
    technologies?: string[];
    description?: string;
  }>;
  extractedEducation?: Array<{
    institution: string;
    degree: string;
    year?: string;
  }>;
  extractedCertifications?: string[];
  atsReadiness?: AtsReadinessReport;
  isActive: boolean;
  embedding?: number[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TailoredResumeRecord {
  id?: string;
  ownerUid: string;
  jobId: string;
  sourceResumeId?: string;
  template: ResumeTemplate;
  title: string;
  summary?: string;
  skills?: string[];
  experiences?: Array<{
    company: string;
    role: string;
    duration: string;
    location?: string;
    bullets: string[];
  }>;
  projects?: Array<{
    title: string;
    technologies: string[];
    description: string;
    bullets: string[];
  }>;
  education?: Array<{
    institution: string;
    degree: string;
    year?: string;
    grade?: string;
  }>;
  certifications?: string[];
  achievements?: string[];
  diffReport?: {
    matchedKeywords: string[];
    missingQualifications: string[];
    reorganizedSections: string[];
    descriptionChanges: string[];
    parsingWarnings: string[];
  };
  atsAssessment?: AtsReadinessReport;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobSourceRecord {
  id?: string;
  ownerUid: string;
  adapterType: JobAdapterType;
  name: string;
  boardTokenOrUrl?: string;
  accessType?: 'official_api' | 'public_feed' | 'html_extract' | 'manual_import' | 'restricted';
  enabled: boolean;
  healthStatus: 'healthy' | 'blocked' | 'unavailable' | 'unconfigured' | 'error';
  lastSyncAt?: string;
  lastError?: string;
  jobsFoundCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobSearchConfigRecord {
  id?: string;
  ownerUid: string;
  keywords: string[];
  locations: string[];
  workModes?: string[];
  minSalaryLpa?: number;
  experienceLevels?: string[];
  excludeKeywords?: string[];
  intervalMinutes: number;
  enabled: boolean;
  lastRunAt?: string;
  nextRunAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobSearchExecutionRecord {
  id?: string;
  ownerUid: string;
  triggerType: 'manual' | 'scheduled';
  status: 'completed' | 'partial' | 'failed';
  sourcesChecked?: string[];
  successfulSources?: string[];
  failedSources?: Array<{ source: string; status: string; reason: string }>;
  newJobsCount: number;
  duplicateJobsCount: number;
  updatedJobsCount?: number;
  durationMs?: number;
  errors?: string[];
  createdAt?: unknown;
}

export interface JobRecord {
  id?: string;
  ownerUid: string;
  sourceJobId: string;
  sourcePlatform: string;
  title: string;
  company: string;
  location?: string;
  workArrangement?: string;
  employmentType?: string;
  experienceLevel?: string;
  minSalary?: number;
  maxSalary?: number;
  currency?: string;
  description?: string;
  responsibilities?: string[];
  requiredSkills?: string[];
  preferredSkills?: string[];
  educationRequirements?: string;
  originalUrl: string;
  applicationUrl?: string;
  canonicalUrl: string;
  fingerprint: string;
  postedAt?: string;
  deadlineAt?: string;
  recruiterInfo?: string;
  availabilityStatus?: 'active' | 'closed' | 'unknown';
  shortlisted?: boolean;
  embedding?: number[];
  scrapedAt?: string;
  lastVerifiedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobMatchRecord {
  id?: string;
  ownerUid: string;
  jobId: string;
  resumeId?: string;
  overallScore: number;
  skillMatchScore?: number;
  semanticScore?: number;
  category: MatchCategory;
  matchingSkills?: string[];
  missingMandatorySkills?: string[];
  missingPreferredSkills?: string[];
  experienceGap?: string;
  locationCompatible?: boolean;
  salaryCompatible?: string;
  positiveFactors?: string[];
  rejectionRisks?: string[];
  explanation?: string;
  aiAvailable: boolean;
  embeddingAvailable: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ApplicationTimelineEntry {
  stage: ApplicationStage;
  timestamp: string;
  note?: string;
}

export interface JobApplicationRecord {
  id?: string;
  ownerUid: string;
  jobId: string;
  company: string;
  jobTitle: string;
  jobUrl?: string;
  stage: ApplicationStage;
  appliedResumeId?: string;
  tailoredResumeId?: string;
  coverLetterId?: string;
  recruiterName?: string;
  recruiterEmail?: string;
  salaryInfo?: string;
  notes?: string;
  appliedAt?: string;
  interviewAt?: string;
  followUpAt?: string;
  timeline?: ApplicationTimelineEntry[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CoverLetterRecord {
  id?: string;
  ownerUid: string;
  jobId: string;
  company: string;
  jobTitle: string;
  tone: CommunicationTone;
  content: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CompanyRecord {
  id?: string;
  ownerUid: string;
  name: string;
  website?: string;
  careersUrl?: string;
  location?: string;
  overview?: string;
  techStack?: string[];
  recruiters?: Array<{ name?: string; role?: string; email?: string; profileUrl?: string; source?: string }>;
  sources?: string[];
  aiBriefing?: string;
  researchedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommunicationRecord {
  id?: string;
  ownerUid: string;
  jobId?: string;
  applicationId?: string;
  channel: CommunicationChannel;
  tone: CommunicationTone;
  recipient?: string;
  subject?: string;
  body: string;
  status: 'draft' | 'approved_sent' | 'received' | 'archived';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InterviewQuestionItem {
  id: string;
  type: 'technical' | 'hr' | 'architecture';
  topic: string;
  question: string;
  keyPoints: string[];
}

export interface InterviewResponseItem {
  questionId: string;
  question: string;
  answer: string;
  technicalAccuracyScore: number;
  communicationScore: number;
  feedback: string;
  suggestedAnswer: string;
  followUpQuestion?: string;
}

export interface InterviewSessionRecord {
  id?: string;
  ownerUid: string;
  jobId: string;
  company: string;
  jobTitle: string;
  questions?: InterviewQuestionItem[];
  responses?: InterviewResponseItem[];
  readinessScore?: number;
  status: 'in_progress' | 'completed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReminderRecord {
  id?: string;
  ownerUid: string;
  applicationId?: string;
  title: string;
  dueAt: string;
  completed: boolean;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AIMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolsUsed?: string[];
  timestamp: string;
}

export interface AIConversationRecord {
  id?: string;
  ownerUid: string;
  title: string;
  messages: AIMessageItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogRecord {
  id?: string;
  ownerUid: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: string;
  createdAt?: unknown;
}
