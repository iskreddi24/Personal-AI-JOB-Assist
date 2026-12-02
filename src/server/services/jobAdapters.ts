import crypto from 'node:crypto';
import * as cheerio from 'cheerio';
import { assertSafeExternalUrl } from '../utils/ssrf';
import { generateStructuredJson, FAST_GEMINI_MODEL } from './aiService';
import type { JobAdapterType, JobSourceRecord } from '../../types/career';

export interface DiscoveredJobCandidate {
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
  description: string;
  responsibilities?: string[];
  requiredSkills?: string[];
  preferredSkills?: string[];
  educationRequirements?: string;
  originalUrl: string;
  applicationUrl?: string;
  canonicalUrl: string;
  fingerprint: string;
  postedAt?: string;
  recruiterInfo?: string;
  availabilityStatus: 'active' | 'closed' | 'unknown';
  scrapedAt: string;
  lastVerifiedAt: string;
}

export interface AdapterExecutionResult {
  sourceId?: string;
  sourceName: string;
  adapterType: JobAdapterType;
  status: 'healthy' | 'blocked' | 'unavailable' | 'unconfigured' | 'error';
  reason?: string;
  jobs: DiscoveredJobCandidate[];
}

export interface JobDiscoveryInput {
  sources: JobSourceRecord[];
  keywords: string[];
  locations: string[];
  excludeKeywords?: string[];
  excludeBpo?: boolean;
  excludeTraining?: boolean;
  existingCanonicalUrls: string[];
  existingFingerprints: string[];
  onProgress?: (event: {
    sourceName: string;
    adapterType: JobAdapterType;
    status: string;
    found: number;
    message: string;
  }) => void;
}

const KNOWN_SKILLS = [
  'Java',
  'Spring Boot',
  'Spring',
  'Hibernate',
  'JPA',
  'Microservices',
  'REST API',
  'React',
  'TypeScript',
  'JavaScript',
  'Node.js',
  'Express',
  'SQL',
  'PostgreSQL',
  'MySQL',
  'MongoDB',
  'Redis',
  'Docker',
  'Kubernetes',
  'AWS',
  'Git',
  'HTML',
  'CSS',
  'Tailwind',
  'Python',
  'C++',
  'Kafka',
  'JUnit',
  'Maven',
  'Gradle',
  'CI/CD',
];

const DEFAULT_BPO_TERMS = [
  'voice process',
  'non-voice',
  'bpo',
  'call center',
  'telecaller',
  'customer care executive',
  'chat support',
  'inbound calls',
  'outbound sales',
];

const DEFAULT_TRAINING_TERMS = [
  'unpaid internship',
  'training cum placement',
  'pay after placement',
  'registration fee',
  'security deposit',
  'bond required',
];

export function normalizeCanonicalUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    const trackingParams = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'gh_src',
      'lever-source',
      'ref',
      'source',
    ];
    for (const p of trackingParams) {
      parsed.searchParams.delete(p);
    }
    parsed.hash = '';
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol}//${parsed.host.toLowerCase()}${pathname}${parsed.search}`;
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

export function computeJobFingerprint(title: string, company: string, description: string): string {
  const norm = `${title.trim().toLowerCase()}|${company.trim().toLowerCase()}|${description
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .slice(0, 600)}`;
  return crypto.createHash('sha256').update(norm).digest('hex');
}

export function stripHtml(html: string): string {
  if (!html) return '';
  const $ = cheerio.load(html);
  return $.text().replace(/\s+/g, ' ').trim();
}

export function extractSkillsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const skill of KNOWN_SKILLS) {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(lower)) {
      found.push(skill);
    }
  }
  return Array.from(new Set(found));
}

export function isExcludedJob(
  title: string,
  description: string,
  options?: {
    excludeKeywords?: string[];
    excludeBpo?: boolean;
    excludeTraining?: boolean;
  }
): { excluded: boolean; reason?: string } {
  const haystack = `${title} ${description}`.toLowerCase();

  if (options?.excludeBpo !== false) {
    for (const term of DEFAULT_BPO_TERMS) {
      if (haystack.includes(term)) {
        return { excluded: true, reason: `Filtered out non-target BPO/voice keyword: "${term}"` };
      }
    }
  }

  if (options?.excludeTraining !== false) {
    for (const term of DEFAULT_TRAINING_TERMS) {
      if (haystack.includes(term)) {
        return { excluded: true, reason: `Filtered out unpaid/training fee keyword: "${term}"` };
      }
    }
  }

  if (options?.excludeKeywords?.length) {
    for (const kw of options.excludeKeywords) {
      const clean = kw.trim().toLowerCase();
      if (clean && haystack.includes(clean)) {
        return { excluded: true, reason: `Filtered by user exclusion keyword: "${clean}"` };
      }
    }
  }

  return { excluded: false };
}

function matchesSearchFilters(
  job: Pick<DiscoveredJobCandidate, 'title' | 'description' | 'location' | 'requiredSkills'>,
  keywords: string[],
  locations: string[]
): boolean {
  const text = `${job.title} ${job.description} ${(job.requiredSkills || []).join(' ')}`.toLowerCase();
  const kwMatches =
    !keywords.length ||
    keywords.some((k) => {
      const clean = k.trim().toLowerCase();
      if (!clean) return true;
      return text.includes(clean) || clean.split(/\s+/).every((part) => text.includes(part));
    });

  if (!kwMatches) return false;

  if (!locations.length) return true;
  const locText = `${job.location || ''} ${job.description}`.toLowerCase();
  return locations.some((loc) => {
    const clean = loc.trim().toLowerCase();
    if (!clean) return true;
    if (clean === 'remote' && locText.includes('remote')) return true;
    return locText.includes(clean);
  });
}

async function fetchWithTimeout(url: string, options?: RequestInit, timeoutMs = 12000): Promise<Response> {
  await assertSafeExternalUrl(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'PersonalAICareerAssistant/1.0 (+job-search-owner-tool)',
        Accept: 'application/json, text/html;q=0.9',
        ...(options?.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function runGreenhouseAdapter(source: JobSourceRecord): Promise<AdapterExecutionResult> {
  const token = source.boardTokenOrUrl?.trim();
  if (!token) {
    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'greenhouse',
      status: 'unconfigured',
      reason: 'Greenhouse board token is required (e.g. "razorpay", "postman", or "stripe").',
      jobs: [],
    };
  }

  const cleanToken = token.includes('greenhouse.io')
    ? token.replace(/.*greenhouse\.io\/([^/?#]+).*/i, '$1')
    : token;

  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(cleanToken)}/jobs?content=true`;
  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) {
      return {
        sourceId: source.id,
        sourceName: source.name,
        adapterType: 'greenhouse',
        status: res.status === 404 ? 'unavailable' : 'error',
        reason: `Greenhouse API returned HTTP ${res.status} for board "${cleanToken}".`,
        jobs: [],
      };
    }

    const payload = (await res.json()) as {
      jobs?: Array<{
        id: number;
        title: string;
        absolute_url: string;
        updated_at?: string;
        location?: { name?: string };
        content?: string;
      }>;
    };

    const now = new Date().toISOString();
    const jobs: DiscoveredJobCandidate[] = (payload.jobs || []).map((item) => {
      const description = stripHtml(item.content || '');
      const canonicalUrl = normalizeCanonicalUrl(item.absolute_url);
      return {
        sourceJobId: `greenhouse:${cleanToken}:${item.id}`,
        sourcePlatform: `Greenhouse (${cleanToken})`,
        title: item.title || 'Untitled Role',
        company: cleanToken.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        location: item.location?.name || 'Unspecified',
        workArrangement: /remote/i.test(item.location?.name || '') ? 'Remote' : 'Onsite / Hybrid',
        description,
        requiredSkills: extractSkillsFromText(`${item.title} ${description}`),
        originalUrl: item.absolute_url,
        applicationUrl: item.absolute_url,
        canonicalUrl,
        fingerprint: computeJobFingerprint(item.title || '', cleanToken, description),
        postedAt: item.updated_at || now,
        availabilityStatus: 'active',
        scrapedAt: now,
        lastVerifiedAt: now,
      };
    });

    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'greenhouse',
      status: 'healthy',
      jobs,
    };
  } catch (err: any) {
    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'greenhouse',
      status: 'error',
      reason: err?.message || 'Failed to reach Greenhouse public board API.',
      jobs: [],
    };
  }
}

export async function runLeverAdapter(source: JobSourceRecord): Promise<AdapterExecutionResult> {
  const token = source.boardTokenOrUrl?.trim();
  if (!token) {
    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'lever',
      status: 'unconfigured',
      reason: 'Lever company slug is required (e.g. "netflix" or "atlassian").',
      jobs: [],
    };
  }

  const slug = token.includes('lever.co')
    ? token.replace(/.*lever\.co\/([^/?#]+).*/i, '$1')
    : token;

  const url = `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`;
  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) {
      return {
        sourceId: source.id,
        sourceName: source.name,
        adapterType: 'lever',
        status: res.status === 404 ? 'unavailable' : 'error',
        reason: `Lever API returned HTTP ${res.status} for "${slug}".`,
        jobs: [],
      };
    }

    const items = (await res.json()) as Array<{
      id: string;
      text: string;
      hostedUrl: string;
      applyUrl?: string;
      createdAt?: number;
      workplaceType?: string;
      categories?: { location?: string; commitment?: string; team?: string };
      descriptionPlain?: string;
      lists?: Array<{ text: string; content: string }>;
    }>;

    const now = new Date().toISOString();
    const jobs: DiscoveredJobCandidate[] = (Array.isArray(items) ? items : []).map((item) => {
      const listText = (item.lists || [])
        .map((l) => `${l.text}: ${stripHtml(l.content)}`)
        .join(' ');
      const description = `${item.descriptionPlain || ''} ${listText}`.trim();
      const canonicalUrl = normalizeCanonicalUrl(item.hostedUrl);
      const company = slug.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

      return {
        sourceJobId: `lever:${slug}:${item.id}`,
        sourcePlatform: `Lever (${slug})`,
        title: item.text || 'Untitled Role',
        company,
        location: item.categories?.location || 'Unspecified',
        workArrangement: item.workplaceType || (/remote/i.test(item.categories?.location || '') ? 'Remote' : 'Unspecified'),
        employmentType: item.categories?.commitment,
        description,
        requiredSkills: extractSkillsFromText(`${item.text} ${description}`),
        originalUrl: item.hostedUrl,
        applicationUrl: item.applyUrl || item.hostedUrl,
        canonicalUrl,
        fingerprint: computeJobFingerprint(item.text || '', company, description),
        postedAt: item.createdAt ? new Date(item.createdAt).toISOString() : now,
        availabilityStatus: 'active',
        scrapedAt: now,
        lastVerifiedAt: now,
      };
    });

    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'lever',
      status: 'healthy',
      jobs,
    };
  } catch (err: any) {
    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'lever',
      status: 'error',
      reason: err?.message || 'Failed to fetch Lever postings API.',
      jobs: [],
    };
  }
}

export async function runRemotiveAdapter(
  source: JobSourceRecord,
  keywords: string[]
): Promise<AdapterExecutionResult> {
  const searchQuery = keywords.slice(0, 2).join(' ').trim();
  const url = searchQuery
    ? `https://remotive.com/api/remote-jobs?category=software-dev&search=${encodeURIComponent(searchQuery)}`
    : 'https://remotive.com/api/remote-jobs?category=software-dev&limit=40';

  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) {
      return {
        sourceId: source.id,
        sourceName: source.name,
        adapterType: 'remotive',
        status: 'error',
        reason: `Remotive public API returned HTTP ${res.status}.`,
        jobs: [],
      };
    }

    const data = (await res.json()) as {
      jobs?: Array<{
        id: number;
        url: string;
        title: string;
        company_name: string;
        job_type?: string;
        publication_date?: string;
        candidate_required_location?: string;
        salary?: string;
        description?: string;
        tags?: string[];
      }>;
    };

    const now = new Date().toISOString();
    const jobs: DiscoveredJobCandidate[] = (data.jobs || []).slice(0, 40).map((item) => {
      const description = stripHtml(item.description || '');
      const canonicalUrl = normalizeCanonicalUrl(item.url);
      return {
        sourceJobId: `remotive:${item.id}`,
        sourcePlatform: 'Remotive',
        title: item.title,
        company: item.company_name,
        location: item.candidate_required_location || 'Remote',
        workArrangement: 'Remote',
        employmentType: item.job_type,
        description,
        requiredSkills: Array.from(
          new Set([...(item.tags || []), ...extractSkillsFromText(`${item.title} ${description}`)])
        ),
        originalUrl: item.url,
        applicationUrl: item.url,
        canonicalUrl,
        fingerprint: computeJobFingerprint(item.title, item.company_name, description),
        postedAt: item.publication_date || now,
        availabilityStatus: 'active',
        scrapedAt: now,
        lastVerifiedAt: now,
      };
    });

    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'remotive',
      status: 'healthy',
      jobs,
    };
  } catch (err: any) {
    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'remotive',
      status: 'error',
      reason: err?.message || 'Remotive API request failed.',
      jobs: [],
    };
  }
}

export async function runArbeitnowAdapter(source: JobSourceRecord): Promise<AdapterExecutionResult> {
  const url = 'https://www.arbeitnow.com/api/job-board-api';
  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) {
      return {
        sourceId: source.id,
        sourceName: source.name,
        adapterType: 'arbeitnow',
        status: 'error',
        reason: `Arbeitnow public API returned HTTP ${res.status}.`,
        jobs: [],
      };
    }

    const payload = (await res.json()) as {
      data?: Array<{
        slug: string;
        company_name: string;
        title: string;
        description: string;
        remote: boolean;
        url: string;
        tags?: string[];
        job_types?: string[];
        location?: string;
        created_at?: number;
      }>;
    };

    const now = new Date().toISOString();
    const jobs: DiscoveredJobCandidate[] = (payload.data || []).slice(0, 50).map((item) => {
      const description = stripHtml(item.description || '');
      const canonicalUrl = normalizeCanonicalUrl(item.url);
      return {
        sourceJobId: `arbeitnow:${item.slug}`,
        sourcePlatform: 'Arbeitnow',
        title: item.title,
        company: item.company_name,
        location: item.location || (item.remote ? 'Remote' : 'Unspecified'),
        workArrangement: item.remote ? 'Remote' : 'Onsite / Hybrid',
        employmentType: item.job_types?.[0],
        description,
        requiredSkills: Array.from(
          new Set([...(item.tags || []), ...extractSkillsFromText(`${item.title} ${description}`)])
        ),
        originalUrl: item.url,
        applicationUrl: item.url,
        canonicalUrl,
        fingerprint: computeJobFingerprint(item.title, item.company_name, description),
        postedAt: item.created_at ? new Date(item.created_at * 1000).toISOString() : now,
        availabilityStatus: 'active',
        scrapedAt: now,
        lastVerifiedAt: now,
      };
    });

    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'arbeitnow',
      status: 'healthy',
      jobs,
    };
  } catch (err: any) {
    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'arbeitnow',
      status: 'error',
      reason: err?.message || 'Arbeitnow API request failed.',
      jobs: [],
    };
  }
}

export async function runRemoteOkAdapter(source: JobSourceRecord): Promise<AdapterExecutionResult> {
  const url = 'https://remoteok.com/api';
  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) {
      return {
        sourceId: source.id,
        sourceName: source.name,
        adapterType: 'remoteok',
        status: res.status === 403 || res.status === 429 ? 'blocked' : 'error',
        reason: `RemoteOK public feed returned HTTP ${res.status}.`,
        jobs: [],
      };
    }

    const raw = (await res.json()) as Array<any>;
    const items = Array.isArray(raw) ? raw.filter((r) => r && r.id && r.position && r.company) : [];
    const now = new Date().toISOString();

    const jobs: DiscoveredJobCandidate[] = items.slice(0, 40).map((item) => {
      const description = stripHtml(item.description || '');
      const applyUrl = item.apply_url || item.url || `https://remoteok.com/remote-jobs/${item.id}`;
      const canonicalUrl = normalizeCanonicalUrl(item.url || applyUrl);
      return {
        sourceJobId: `remoteok:${item.id}`,
        sourcePlatform: 'RemoteOK',
        title: item.position,
        company: item.company,
        location: item.location || 'Remote',
        workArrangement: 'Remote',
        minSalary: typeof item.salary_min === 'number' && item.salary_min > 0 ? item.salary_min : undefined,
        maxSalary: typeof item.salary_max === 'number' && item.salary_max > 0 ? item.salary_max : undefined,
        currency: 'USD',
        description,
        requiredSkills: Array.from(
          new Set([
            ...(Array.isArray(item.tags) ? item.tags : []),
            ...extractSkillsFromText(`${item.position} ${description}`),
          ])
        ),
        originalUrl: item.url || applyUrl,
        applicationUrl: applyUrl,
        canonicalUrl,
        fingerprint: computeJobFingerprint(item.position, item.company, description),
        postedAt: item.date || now,
        availabilityStatus: 'active',
        scrapedAt: now,
        lastVerifiedAt: now,
      };
    });

    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'remoteok',
      status: 'healthy',
      jobs,
    };
  } catch (err: any) {
    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'remoteok',
      status: 'error',
      reason: err?.message || 'RemoteOK public feed failed.',
      jobs: [],
    };
  }
}

export async function runCareerPageAdapter(source: JobSourceRecord): Promise<AdapterExecutionResult> {
  const targetUrl = source.boardTokenOrUrl?.trim();
  if (!targetUrl) {
    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'career_page',
      status: 'unconfigured',
      reason: 'Company career page URL is required.',
      jobs: [],
    };
  }

  try {
    const parsedUrl = await assertSafeExternalUrl(targetUrl);
    const res = await fetchWithTimeout(parsedUrl.toString());
    if (!res.ok) {
      return {
        sourceId: source.id,
        sourceName: source.name,
        adapterType: 'career_page',
        status: res.status === 403 || res.status === 429 ? 'blocked' : 'error',
        reason: `Career page returned HTTP ${res.status}.`,
        jobs: [],
      };
    }

    const html = await res.text();
    const $ = cheerio.load(html);
    const now = new Date().toISOString();
    const jobs: DiscoveredJobCandidate[] = [];

    // 1) Parse schema.org JobPosting JSON-LD blocks when present
    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const rawJson = $(el).html();
        if (!rawJson) return;
        const parsed = JSON.parse(rawJson);
        const list = Array.isArray(parsed)
          ? parsed
          : parsed['@graph']
          ? parsed['@graph']
          : [parsed];
        for (const item of list) {
          if (item && (item['@type'] === 'JobPosting' || item['@type']?.includes?.('JobPosting'))) {
            const title = String(item.title || '').trim();
            const company = String(item.hiringOrganization?.name || source.name || parsedUrl.hostname).trim();
            const description = stripHtml(String(item.description || ''));
            const jobUrl = item.url ? new URL(String(item.url), parsedUrl).toString() : parsedUrl.toString();
            if (title) {
              jobs.push({
                sourceJobId: `career:${parsedUrl.hostname}:${computeJobFingerprint(title, company, jobUrl).slice(0, 12)}`,
                sourcePlatform: `Career Page (${parsedUrl.hostname})`,
                title,
                company,
                location:
                  item.jobLocation?.address?.addressLocality ||
                  item.jobLocationType ||
                  'See listing',
                description,
                requiredSkills: extractSkillsFromText(`${title} ${description}`),
                originalUrl: jobUrl,
                applicationUrl: jobUrl,
                canonicalUrl: normalizeCanonicalUrl(jobUrl),
                fingerprint: computeJobFingerprint(title, company, description),
                postedAt: item.datePosted || now,
                availabilityStatus: 'active',
                scrapedAt: now,
                lastVerifiedAt: now,
              });
            }
          }
        }
      } catch {
        // Skip invalid JSON-LD block
      }
    });

    if (!jobs.length) {
      // 2) Fallback: extract job links matching /job|career|position|opening/
      const seenLinks = new Set<string>();
      $('a[href]').each((_, el) => {
        const text = $(el).text().replace(/\s+/g, ' ').trim();
        const href = $(el).attr('href');
        if (!href || text.length < 5 || text.length > 100) return;
        if (!/(engineer|developer|java|react|full stack|backend|frontend|software|sde)/i.test(text)) return;
        try {
          const full = new URL(href, parsedUrl).toString();
          const canonical = normalizeCanonicalUrl(full);
          if (seenLinks.has(canonical)) return;
          seenLinks.add(canonical);
          jobs.push({
            sourceJobId: `career:${parsedUrl.hostname}:${computeJobFingerprint(text, source.name, canonical).slice(0, 12)}`,
            sourcePlatform: `Career Page (${parsedUrl.hostname})`,
            title: text,
            company: source.name || parsedUrl.hostname,
            location: 'See career page',
            description: `Discovered on ${parsedUrl.hostname} career page: ${text}. Open listing URL to view full requirements.`,
            requiredSkills: extractSkillsFromText(text),
            originalUrl: full,
            applicationUrl: full,
            canonicalUrl: canonical,
            fingerprint: computeJobFingerprint(text, source.name || parsedUrl.hostname, full),
            postedAt: now,
            availabilityStatus: 'unknown',
            scrapedAt: now,
            lastVerifiedAt: now,
          });
        } catch {
          // Ignore malformed relative href
        }
      });
    }

    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'career_page',
      status: jobs.length > 0 ? 'healthy' : 'unavailable',
      reason:
        jobs.length > 0
          ? undefined
          : 'No machine-readable JobPosting JSON-LD or recognizable engineering role links were found on this page (it may render dynamically via JS). Try adding its Greenhouse/Lever token or using Manual URL Import.',
      jobs: jobs.slice(0, 30),
    };
  } catch (err: any) {
    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: 'career_page',
      status: 'error',
      reason: err?.message || 'Failed to inspect company career page.',
      jobs: [],
    };
  }
}

export async function runRestrictedPlatformCheck(source: JobSourceRecord): Promise<AdapterExecutionResult> {
  const platformMap: Record<string, { robotsUrl: string; label: string }> = {
    linkedin: { robotsUrl: 'https://www.linkedin.com/robots.txt', label: 'LinkedIn' },
    naukri: { robotsUrl: 'https://www.naukri.com/robots.txt', label: 'Naukri' },
    indeed: { robotsUrl: 'https://www.indeed.com/robots.txt', label: 'Indeed' },
  };
  const info = platformMap[source.adapterType];
  if (!info) {
    return {
      sourceId: source.id,
      sourceName: source.name,
      adapterType: source.adapterType,
      status: 'unavailable',
      reason: 'Unsupported restricted adapter.',
      jobs: [],
    };
  }

  let extraNote = '';
  try {
    const res = await fetchWithTimeout(info.robotsUrl, undefined, 5000);
    extraNote = ` (robots/endpoint HTTP ${res.status})`;
  } catch {
    extraNote = '';
  }

  return {
    sourceId: source.id,
    sourceName: source.name,
    adapterType: source.adapterType,
    status: 'blocked',
    reason: `${info.label} restricts automated scraping and requires authenticated partner API access${extraNote}. Use Manual Job URL Import or company Greenhouse/Lever ATS boards instead.`,
    jobs: [],
  };
}

export async function importSingleJobFromUrl(
  rawUrl: string
): Promise<
  | { ok: true; job: DiscoveredJobCandidate; aiUsed: boolean }
  | { ok: false; status: 'blocked' | 'error'; reason: string }
> {
  try {
    const parsedUrl = await assertSafeExternalUrl(rawUrl);
    const res = await fetchWithTimeout(parsedUrl.toString());
    if (!res.ok) {
      return {
        ok: false,
        status: res.status === 401 || res.status === 403 || res.status === 429 ? 'blocked' : 'error',
        reason: `Target URL returned HTTP ${res.status}. Many portals (LinkedIn/Naukri/Indeed) block automated fetches; paste the job text into Manual Job Entry if blocked.`,
      };
    }

    const html = await res.text();
    const $ = cheerio.load(html);
    const now = new Date().toISOString();

    // Check JSON-LD first
    let jsonLdTitle = '';
    let jsonLdCompany = '';
    let jsonLdDescription = '';
    let jsonLdLocation = '';
    let jsonLdPosted = '';

    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const parsed = JSON.parse($(el).html() || '{}');
        const list = Array.isArray(parsed) ? parsed : parsed['@graph'] ? parsed['@graph'] : [parsed];
        for (const item of list) {
          if (item?.['@type'] === 'JobPosting') {
            jsonLdTitle = String(item.title || '').trim();
            jsonLdCompany = String(item.hiringOrganization?.name || '').trim();
            jsonLdDescription = stripHtml(String(item.description || ''));
            jsonLdLocation = String(item.jobLocation?.address?.addressLocality || item.jobLocationType || '').trim();
            jsonLdPosted = String(item.datePosted || '');
          }
        }
      } catch {
        // Ignore invalid JSON-LD
      }
    });

    const pageTitle = $('title').text().trim();
    const bodyText = $('main, article, body').first().text().replace(/\s+/g, ' ').trim().slice(0, 9000);

    let title = jsonLdTitle || pageTitle.split('|')[0]?.split('-')[0]?.trim() || 'Imported Role';
    let company = jsonLdCompany || parsedUrl.hostname.replace(/^www\./, '').split('.')[0] || 'Unknown Company';
    let location = jsonLdLocation || 'See listing';
    let description = jsonLdDescription || bodyText;
    let responsibilities: string[] = [];
    let requiredSkills = extractSkillsFromText(`${title} ${description}`);
    let preferredSkills: string[] = [];
    let experienceLevel = '';
    let educationRequirements = '';
    let aiUsed = false;

    if (!jsonLdTitle || !jsonLdDescription) {
      const aiRes = await generateStructuredJson<{
        title?: string;
        company?: string;
        location?: string;
        workArrangement?: string;
        experienceLevel?: string;
        educationRequirements?: string;
        responsibilities?: string[];
        requiredSkills?: string[];
        preferredSkills?: string[];
        summaryDescription?: string;
      }>({
        model: FAST_GEMINI_MODEL,
        prompt: `Extract job details from this webpage text. Only include facts clearly stated in the text; leave fields empty if missing.\n\nURL: ${parsedUrl.toString()}\nPage Title: ${pageTitle}\nText:\n${bodyText.slice(0, 6500)}\n\nReturn JSON with keys: title, company, location, workArrangement, experienceLevel, educationRequirements, responsibilities (string[]), requiredSkills (string[]), preferredSkills (string[]), summaryDescription.`,
      });

      if (aiRes.ok) {
        aiUsed = true;
        if (aiRes.data.title) title = aiRes.data.title;
        if (aiRes.data.company) company = aiRes.data.company;
        if (aiRes.data.location) location = aiRes.data.location;
        if (aiRes.data.experienceLevel) experienceLevel = aiRes.data.experienceLevel;
        if (aiRes.data.educationRequirements) educationRequirements = aiRes.data.educationRequirements;
        if (Array.isArray(aiRes.data.responsibilities)) responsibilities = aiRes.data.responsibilities;
        if (Array.isArray(aiRes.data.requiredSkills) && aiRes.data.requiredSkills.length) {
          requiredSkills = Array.from(new Set([...requiredSkills, ...aiRes.data.requiredSkills]));
        }
        if (Array.isArray(aiRes.data.preferredSkills)) preferredSkills = aiRes.data.preferredSkills;
        if (aiRes.data.summaryDescription && !jsonLdDescription) {
          description = aiRes.data.summaryDescription;
        }
      }
    }

    const canonicalUrl = normalizeCanonicalUrl(parsedUrl.toString());
    return {
      ok: true,
      aiUsed,
      job: {
        sourceJobId: `manual:${computeJobFingerprint(title, company, canonicalUrl).slice(0, 14)}`,
        sourcePlatform: `Imported URL (${parsedUrl.hostname})`,
        title,
        company,
        location,
        experienceLevel: experienceLevel || undefined,
        educationRequirements: educationRequirements || undefined,
        description,
        responsibilities: responsibilities.length ? responsibilities : undefined,
        requiredSkills,
        preferredSkills: preferredSkills.length ? preferredSkills : undefined,
        originalUrl: parsedUrl.toString(),
        applicationUrl: parsedUrl.toString(),
        canonicalUrl,
        fingerprint: computeJobFingerprint(title, company, description),
        postedAt: jsonLdPosted || now,
        availabilityStatus: 'active',
        scrapedAt: now,
        lastVerifiedAt: now,
      },
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 'error',
      reason: err?.message || 'Failed to import job URL.',
    };
  }
}

export function deduplicateJobs(
  candidates: DiscoveredJobCandidate[],
  existingCanonicalUrls: Set<string>,
  existingFingerprints: Set<string>
): { uniqueJobs: DiscoveredJobCandidate[]; duplicateCount: number } {
  const uniqueJobs: DiscoveredJobCandidate[] = [];
  let duplicateCount = 0;

  for (const job of candidates) {
    if (existingCanonicalUrls.has(job.canonicalUrl) || existingFingerprints.has(job.fingerprint)) {
      duplicateCount++;
      continue;
    }
    existingCanonicalUrls.add(job.canonicalUrl);
    existingFingerprints.add(job.fingerprint);
    uniqueJobs.push(job);
  }

  return { uniqueJobs, duplicateCount };
}

export async function runJobDiscoveryPipeline(input: JobDiscoveryInput): Promise<{
  newJobs: DiscoveredJobCandidate[];
  duplicateJobsCount: number;
  filteredOutCount: number;
  sourceResults: AdapterExecutionResult[];
  durationMs: number;
}> {
  const start = Date.now();
  const enabledSources = input.sources.filter((s) => s.enabled);
  const sourceResults: AdapterExecutionResult[] = [];
  const rawCollected: DiscoveredJobCandidate[] = [];

  for (const source of enabledSources) {
    input.onProgress?.({
      sourceName: source.name,
      adapterType: source.adapterType,
      status: 'checking',
      found: 0,
      message: `Checking ${source.name} (${source.adapterType})...`,
    });

    let result: AdapterExecutionResult;
    switch (source.adapterType) {
      case 'greenhouse':
        result = await runGreenhouseAdapter(source);
        break;
      case 'lever':
        result = await runLeverAdapter(source);
        break;
      case 'remotive':
        result = await runRemotiveAdapter(source, input.keywords);
        break;
      case 'arbeitnow':
        result = await runArbeitnowAdapter(source);
        break;
      case 'remoteok':
        result = await runRemoteOkAdapter(source);
        break;
      case 'career_page':
        result = await runCareerPageAdapter(source);
        break;
      case 'linkedin':
      case 'naukri':
      case 'indeed':
        result = await runRestrictedPlatformCheck(source);
        break;
      default:
        result = {
          sourceId: source.id,
          sourceName: source.name,
          adapterType: source.adapterType,
          status: 'unconfigured',
          reason: 'Manual source adapter does not support batch polling.',
          jobs: [],
        };
    }

    sourceResults.push(result);
    rawCollected.push(...result.jobs);

    input.onProgress?.({
      sourceName: source.name,
      adapterType: source.adapterType,
      status: result.status,
      found: result.jobs.length,
      message:
        result.status === 'healthy'
          ? `${source.name}: fetched ${result.jobs.length} live postings`
          : `${source.name}: ${result.status} — ${result.reason || 'no postings'}`,
    });
  }

  let filteredOutCount = 0;
  const relevantJobs: DiscoveredJobCandidate[] = [];

  for (const job of rawCollected) {
    const excluded = isExcludedJob(job.title, job.description, {
      excludeKeywords: input.excludeKeywords,
      excludeBpo: input.excludeBpo,
      excludeTraining: input.excludeTraining,
    });
    if (excluded.excluded) {
      filteredOutCount++;
      continue;
    }

    // Apply keyword + location matching when filters are configured
    if (!matchesSearchFilters(job, input.keywords, input.locations)) {
      filteredOutCount++;
      continue;
    }

    relevantJobs.push(job);
  }

  const canonicalSet = new Set(input.existingCanonicalUrls);
  const fingerprintSet = new Set(input.existingFingerprints);
  const { uniqueJobs, duplicateCount } = deduplicateJobs(relevantJobs, canonicalSet, fingerprintSet);

  return {
    newJobs: uniqueJobs,
    duplicateJobsCount: duplicateCount,
    filteredOutCount,
    sourceResults,
    durationMs: Date.now() - start,
  };
}
