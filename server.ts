import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';

import {
  requireOwnerAuth,
  verifyFirebaseBearerToken,
  type AuthenticatedRequest,
} from './src/server/config/firebaseAdmin';
import { generateEmbedding } from './src/server/services/aiService';
import {
  extractTextFromResumeBuffer,
  evaluateAtsReadiness,
  parseResumeStructure,
} from './src/server/services/resumeParserService';
import {
  renderTailoredResumeDocx,
  renderTailoredResumePdf,
} from './src/server/services/resumeExportService';
import {
  importSingleJobFromUrl,
  runJobDiscoveryPipeline,
} from './src/server/services/jobAdapters';
import {
  scoreJobAgainstCandidate,
  serializeMatchRecord,
} from './src/server/services/matchingService';
import {
  evaluateInterviewAnswer,
  generateCoverLetter,
  generateInterviewQuestions,
  generateOutreachMessage,
  generateTailoredResume,
  researchCompanyIntelligence,
  runCareerAssistantTurn,
} from './src/server/services/careerAgentService';
import { getIntegrationHealthSnapshot } from './src/server/services/healthService';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
const server = http.createServer(app);

// Security headers (COOP/CSP relaxed only so AI Studio iframe + Firebase popup auth function cleanly)
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginOpenerPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

// Strict origin policy (never wildcard + credentials)
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const configuredOrigin = process.env.ALLOWED_ORIGIN?.trim();
  const allowedOrigins = new Set([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    ...(configuredOrigin ? [configuredOrigin] : []),
  ]);

  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Gmail-Token');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  return next();
});

app.use(express.json({ limit: '4mb' }));

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down.' },
});

const heavyAiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 35,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI generation rate limit reached. Please wait a moment.' },
});

app.use('/api', apiLimiter);

// Secure memory-only Multer upload (PDF & DOCX only, max 10 MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const lower = file.originalname.toLowerCase();
    const allowedMime =
      file.mimetype === 'application/pdf' ||
      file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const allowedExt = lower.endsWith('.pdf') || lower.endsWith('.docx');
    if (allowedMime || allowedExt) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and DOCX resume files are accepted.'));
    }
  },
});

// WebSocket Server for live crawl & pipeline progress updates
const wss = new WebSocketServer({ server, path: '/ws' });
const ownerSockets = new Map<string, Set<WebSocket>>();

wss.on('connection', async (ws, req) => {
  try {
    const url = new URL(req.url || '/', `http://localhost:${PORT}`);
    const token = url.searchParams.get('token');
    if (!token) {
      ws.close(1008, 'Authentication token required');
      return;
    }
    const decoded = await verifyFirebaseBearerToken(token);
    const set = ownerSockets.get(decoded.uid) || new Set<WebSocket>();
    set.add(ws);
    ownerSockets.set(decoded.uid, set);

    ws.send(
      JSON.stringify({
        type: 'connected',
        message: 'Live career agent stream connected.',
        timestamp: new Date().toISOString(),
      })
    );

    ws.on('close', () => {
      set.delete(ws);
      if (set.size === 0) ownerSockets.delete(decoded.uid);
    });
  } catch {
    ws.close(1008, 'Invalid authentication token');
  }
});

function broadcastToOwner(uid: string, payload: Record<string, unknown>) {
  const set = ownerSockets.get(uid);
  if (!set) return;
  const serialized = JSON.stringify({ ...payload, timestamp: new Date().toISOString() });
  for (const client of set) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(serialized);
    }
  }
}

// Public minimal liveness check (no secrets or internals exposed)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, status: 'online' });
});

// Authenticated live integration diagnostics
app.get('/api/health/integrations', requireOwnerAuth, async (req: AuthenticatedRequest, res: Response) => {
  const ollamaUrl = typeof req.query.ollamaUrl === 'string' ? req.query.ollamaUrl : undefined;
  const snapshot = await getIntegrationHealthSnapshot(ollamaUrl);
  res.json(snapshot);
});

// Parse uploaded PDF/DOCX resume + compute ATS readiness + optional embedding
app.post(
  '/api/resumes/parse',
  requireOwnerAuth,
  heavyAiLimiter,
  upload.single('file'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No resume file uploaded.' });
      }

      const rawText = await extractTextFromResumeBuffer(
        req.file.buffer,
        req.file.mimetype,
        req.file.originalname
      );

      if (!rawText.trim()) {
        return res.status(422).json({
          error:
            'No readable text could be extracted from this file. If this is a scanned image PDF, export a text-selectable PDF or DOCX and try again.',
        });
      }

      const structured = await parseResumeStructure(rawText);
      const atsReadiness = evaluateAtsReadiness(rawText, structured.extractedSkills);
      const ollamaBaseUrl =
        typeof req.body?.ollamaBaseUrl === 'string' ? req.body.ollamaBaseUrl : undefined;
      const emb = await generateEmbedding(
        rawText.slice(0, 4000),
        ollamaBaseUrl ? { baseUrl: ollamaBaseUrl } : undefined
      );

      return res.json({
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        rawText,
        ...structured,
        atsReadiness,
        embedding: emb.ok ? emb.values : undefined,
        embeddingAvailable: emb.ok,
      });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'Failed to parse resume file.' });
    }
  }
);

// Binary PDF export for Tailored Resume
app.post('/api/resumes/export/pdf', requireOwnerAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { resume, profile } = req.body || {};
    if (!resume || !resume.title) {
      return res.status(400).json({ error: 'Tailored resume payload is required.' });
    }
    const pdfBuffer = await renderTailoredResumePdf(resume, profile || {});
    const safeFileName = `${(resume.title || 'tailored-resume').replace(/[^a-z0-9-_]+/gi, '_')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
    return res.send(pdfBuffer);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to export PDF resume.' });
  }
});

// Binary DOCX export for Tailored Resume
app.post('/api/resumes/export/docx', requireOwnerAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { resume, profile } = req.body || {};
    if (!resume || !resume.title) {
      return res.status(400).json({ error: 'Tailored resume payload is required.' });
    }
    const docxBuffer = await renderTailoredResumeDocx(resume, profile || {});
    const safeFileName = `${(resume.title || 'tailored-resume').replace(/[^a-z0-9-_]+/gi, '_')}.docx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
    return res.send(docxBuffer);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to export DOCX resume.' });
  }
});

// Truthful AI Tailored Resume Builder
app.post('/api/resumes/tailor', requireOwnerAuth, heavyAiLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const { bundle, job, template } = req.body || {};
  if (!bundle || !job) {
    return res.status(400).json({ error: 'Candidate bundle and target job are required.' });
  }
  const result = await generateTailoredResume({
    bundle,
    job,
    template: template || 'Modern Professional',
  });
  if (!result.ok) {
    return res.status(503).json({ error: 'error' in result ? result.error : 'Tailoring failed' });
  }
  return res.json(result.tailored);
});

// Real Job Board Discovery Pipeline
app.post('/api/jobs/discover', requireOwnerAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      sources = [],
      keywords = [],
      locations = [],
      excludeKeywords = [],
      excludeBpo = true,
      excludeTraining = true,
      existingCanonicalUrls = [],
      existingFingerprints = [],
    } = req.body || {};

    const ownerUid = req.owner!.uid;
    const output = await runJobDiscoveryPipeline({
      sources,
      keywords,
      locations,
      excludeKeywords,
      excludeBpo,
      excludeTraining,
      existingCanonicalUrls,
      existingFingerprints,
      onProgress: (ev) => broadcastToOwner(ownerUid, { type: 'discovery_progress', ...ev }),
    });

    broadcastToOwner(ownerUid, {
      type: 'discovery_complete',
      newJobsCount: output.newJobs.length,
      duplicateJobsCount: output.duplicateJobsCount,
      durationMs: output.durationMs,
    });

    return res.json(output);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Job discovery pipeline failed.' });
  }
});

// Manual Job URL Import (SSRF protected)
app.post('/api/jobs/import-url', requireOwnerAuth, heavyAiLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const { url } = req.body || {};
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'A valid HTTP/HTTPS job URL is required.' });
  }
  const result = await importSingleJobFromUrl(url);
  if (!result.ok) {
    const errStatus = 'status' in result ? result.status : 'error';
    const errReason = 'reason' in result ? result.reason : 'Failed to import job URL.';
    return res.status(errStatus === 'blocked' ? 422 : 400).json({ error: errReason, status: errStatus });
  }
  return res.json(result);
});

// Single or Batch Job Matching
app.post('/api/jobs/match', requireOwnerAuth, heavyAiLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { job, context, includeAiReasoning = true } = req.body || {};
    if (!job || !context) {
      return res.status(400).json({ error: 'Job and candidate context are required.' });
    }
    const output = await scoreJobAgainstCandidate(job, context, { includeAiReasoning });
    const record = serializeMatchRecord(
      req.owner!.uid,
      job.id || job.sourceJobId,
      context.activeResume?.id,
      output
    );
    return res.json({
      match: record,
      jobEmbedding: output.jobEmbedding,
      candidateEmbedding: output.candidateEmbedding,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to score job compatibility.' });
  }
});

app.post('/api/jobs/match-batch', requireOwnerAuth, heavyAiLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { jobs = [], context, includeAiReasoning = false } = req.body || {};
    if (!Array.isArray(jobs) || !context) {
      return res.status(400).json({ error: 'Jobs array and candidate context are required.' });
    }
    const results = [];
    for (const job of jobs.slice(0, 25)) {
      const output = await scoreJobAgainstCandidate(job, context, { includeAiReasoning });
      results.push({
        jobId: job.id || job.sourceJobId,
        match: serializeMatchRecord(
          req.owner!.uid,
          job.id || job.sourceJobId,
          context.activeResume?.id,
          output
        ),
        jobEmbedding: output.jobEmbedding,
      });
    }
    return res.json({ results });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Batch matching failed.' });
  }
});

// Cover Letter & Recruiter Communication Generators
app.post(
  '/api/communications/cover-letter',
  requireOwnerAuth,
  heavyAiLimiter,
  async (req: AuthenticatedRequest, res: Response) => {
    const { bundle, job, tone = 'Professional' } = req.body || {};
    if (!bundle || !job) {
      return res.status(400).json({ error: 'Candidate bundle and job are required.' });
    }
    const result = await generateCoverLetter({ bundle, job, tone });
    if (!result.ok) {
      return res.status(503).json({ error: 'error' in result ? result.error : 'Cover letter generation failed' });
    }
    return res.json({ content: result.content });
  }
);

app.post(
  '/api/communications/message',
  requireOwnerAuth,
  heavyAiLimiter,
  async (req: AuthenticatedRequest, res: Response) => {
    const { bundle, channel, tone = 'Professional', job, recipientName, customContext } = req.body || {};
    if (!bundle || !channel) {
      return res.status(400).json({ error: 'Candidate bundle and channel are required.' });
    }
    const result = await generateOutreachMessage({
      bundle,
      channel,
      tone,
      job,
      recipientName,
      customContext,
    });
    if (!result.ok) {
      return res.status(503).json({ error: 'error' in result ? result.error : 'Outreach generation failed' });
    }
    return res.json(result);
  }
);

// Optional Gmail Workspace Integration (uses client-side Google OAuth token in header; never mocks)
app.post('/api/gmail/sync', requireOwnerAuth, async (req: AuthenticatedRequest, res: Response) => {
  const gmailToken = req.headers['x-gmail-token'];
  if (!gmailToken || typeof gmailToken !== 'string') {
    return res.status(400).json({
      error: 'Gmail OAuth access token not provided. Connect Gmail OAuth first to inspect recruiter emails.',
    });
  }

  try {
    const listRes = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10&q=' +
        encodeURIComponent('(interview OR recruiter OR application OR "shortlisted" OR "assessment")'),
      { headers: { Authorization: `Bearer ${gmailToken}` } }
    );
    if (!listRes.ok) {
      return res.status(listRes.status).json({
        error: `Gmail API returned HTTP ${listRes.status}. Ensure Gmail OAuth scope is granted and token is fresh.`,
      });
    }
    const listData = (await listRes.json()) as { messages?: Array<{ id: string }> };
    const messages = [];
    for (const item of (listData.messages || []).slice(0, 8)) {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(item.id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
        { headers: { Authorization: `Bearer ${gmailToken}` } }
      );
      if (msgRes.ok) {
        const msg = (await msgRes.json()) as any;
        const headers: Array<{ name: string; value: string }> = msg.payload?.headers || [];
        const getHeader = (n: string) => headers.find((h) => h.name.toLowerCase() === n)?.value || '';
        messages.push({
          id: msg.id,
          from: getHeader('from'),
          subject: getHeader('subject'),
          date: getHeader('date'),
          snippet: msg.snippet || '',
        });
      }
    }
    return res.json({ messages });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to query Gmail API.' });
  }
});

app.post('/api/gmail/send', requireOwnerAuth, async (req: AuthenticatedRequest, res: Response) => {
  const gmailToken = req.headers['x-gmail-token'];
  const { to, subject, body, approved } = req.body || {};
  if (!gmailToken || typeof gmailToken !== 'string') {
    return res.status(400).json({ error: 'Gmail OAuth access token is required to send emails.' });
  }
  if (approved !== true) {
    return res.status(400).json({ error: 'Explicit user confirmation (approved: true) is required before sending.' });
  }
  if (!to || !subject || !body) {
    return res.status(400).json({ error: 'Recipient email, subject, and message body are required.' });
  }

  try {
    const rawMime = [`To: ${to}`, `Subject: ${subject}`, 'Content-Type: text/plain; charset="UTF-8"', '', body].join(
      '\r\n'
    );
    const encoded = Buffer.from(rawMime)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const sendRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${gmailToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: encoded }),
    });
    if (!sendRes.ok) {
      const errText = await sendRes.text();
      return res.status(sendRes.status).json({ error: `Gmail send failed: ${errText}` });
    }
    const result = await sendRes.json();
    return res.json({ sent: true, result });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to send email via Gmail.' });
  }
});

// Company Intelligence
app.post('/api/companies/research', requireOwnerAuth, heavyAiLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const { companyName, website, careersUrl, knownJobs } = req.body || {};
  if (!companyName || typeof companyName !== 'string') {
    return res.status(400).json({ error: 'Company name is required.' });
  }
  const intel = await researchCompanyIntelligence({ companyName, website, careersUrl, knownJobs });
  return res.json(intel);
});

// Interview Prep & Evaluation
app.post('/api/interviews/generate', requireOwnerAuth, heavyAiLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const { bundle, job } = req.body || {};
  if (!bundle || !job) {
    return res.status(400).json({ error: 'Candidate bundle and job are required.' });
  }
  const result = await generateInterviewQuestions({ bundle, job });
  if (!result.ok) {
    return res.status(503).json({ error: 'error' in result ? result.error : 'Question generation failed' });
  }
  return res.json({ questions: result.questions });
});

app.post('/api/interviews/evaluate', requireOwnerAuth, heavyAiLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const { bundle, job, question, userAnswer } = req.body || {};
  if (!bundle || !job || !question || !userAnswer) {
    return res.status(400).json({ error: 'Question, user answer, job, and bundle are required.' });
  }
  const result = await evaluateInterviewAnswer({ bundle, job, question, userAnswer });
  if (!result.ok) {
    return res.status(503).json({ error: 'error' in result ? result.error : 'Evaluation failed' });
  }
  return res.json({ evaluation: result.evaluation });
});

// Multi-Agent AI Career Assistant
app.post('/api/assistant/chat', requireOwnerAuth, heavyAiLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const { message, history = [], context } = req.body || {};
  if (!message || !context) {
    return res.status(400).json({ error: 'Message and workspace context are required.' });
  }
  const result = await runCareerAssistantTurn({ message, history, context });
  if (!result.ok) {
    return res.status(503).json({ error: 'error' in result ? result.error : 'Assistant failed' });
  }
  return res.json(result);
});

// Express error handler (including multer size/type rejections)
app.use((err: any, _req: Request, res: Response, _next: any) => {
  const status = err?.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
  res.status(status).json({ error: err?.message || 'Unexpected server error.' });
});

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Personal AI Career Assistant server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
