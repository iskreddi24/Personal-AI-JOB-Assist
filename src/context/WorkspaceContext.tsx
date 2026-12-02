import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import {
  createSubdoc,
  logAuditEvent,
  subscribeOwnerProfile,
  subscribeSubcollection,
  updateSubdoc,
  upsertJobMatch,
  type WorkspaceSubscriptions,
} from '../lib/firestoreStore';
import type {
  AIConversationRecord,
  AuditLogRecord,
  CandidateExperience,
  CandidateProfile,
  CandidateProject,
  CandidateSkill,
  CertificationRecord,
  CommunicationRecord,
  CompanyRecord,
  CoverLetterRecord,
  EducationRecord,
  InterviewSessionRecord,
  JobApplicationRecord,
  JobMatchRecord,
  JobRecord,
  JobSearchConfigRecord,
  JobSearchExecutionRecord,
  JobSourceRecord,
  ReminderRecord,
  ResumeRecord,
  TailoredResumeRecord,
} from '../types/career';

interface LiveFeedEvent {
  id: string;
  message: string;
  status: string;
  timestamp: string;
}

interface WorkspaceContextValue extends WorkspaceSubscriptions {
  loadingData: boolean;
  runningDiscovery: boolean;
  liveEvents: LiveFeedEvent[];
  toastMessage: { type: 'success' | 'error' | 'info'; text: string } | null;
  showToast: (type: 'success' | 'error' | 'info', text: string) => void;
  clearToast: () => void;
  triggerDiscoveryRun: (triggerType?: 'manual' | 'scheduled') => Promise<void>;
  scoreSingleJob: (job: JobRecord, includeAiReasoning?: boolean) => Promise<void>;
  scoreAllUnmatchedJobs: () => Promise<void>;
  getActiveResume: () => ResumeRecord | null;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const EMPTY_STATE: WorkspaceSubscriptions = {
  profile: null,
  skills: [],
  experiences: [],
  projects: [],
  education: [],
  certifications: [],
  resumes: [],
  tailoredResumes: [],
  jobSources: [],
  searchConfigs: [],
  searchExecutions: [],
  jobs: [],
  matches: [],
  applications: [],
  coverLetters: [],
  companies: [],
  communications: [],
  interviewSessions: [],
  reminders: [],
  conversations: [],
  auditLogs: [],
};

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, idToken, apiFetch } = useAuth();
  const [data, setData] = useState<WorkspaceSubscriptions>(EMPTY_STATE);
  const [loadingData, setLoadingData] = useState(true);
  const [runningDiscovery, setRunningDiscovery] = useState(false);
  const [liveEvents, setLiveEvents] = useState<LiveFeedEvent[]>([]);
  const [toastMessage, setToastMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const showToast = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    setToastMessage({ type, text });
  }, []);

  const clearToast = useCallback(() => setToastMessage(null), []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 5000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    if (!user) {
      setData(EMPTY_STATE);
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    const uid = user.uid;
    const unsubs = [
      subscribeOwnerProfile(uid, (profile) => {
        setData((prev) => ({ ...prev, profile }));
        setLoadingData(false);
      }),
      subscribeSubcollection<CandidateSkill>(uid, 'skills', (skills) =>
        setData((prev) => ({ ...prev, skills }))
      ),
      subscribeSubcollection<CandidateExperience>(uid, 'experiences', (experiences) =>
        setData((prev) => ({ ...prev, experiences }))
      ),
      subscribeSubcollection<CandidateProject>(uid, 'projects', (projects) =>
        setData((prev) => ({ ...prev, projects }))
      ),
      subscribeSubcollection<EducationRecord>(uid, 'education', (education) =>
        setData((prev) => ({ ...prev, education }))
      ),
      subscribeSubcollection<CertificationRecord>(uid, 'certifications', (certifications) =>
        setData((prev) => ({ ...prev, certifications }))
      ),
      subscribeSubcollection<ResumeRecord>(uid, 'resumes', (resumes) =>
        setData((prev) => ({ ...prev, resumes }))
      ),
      subscribeSubcollection<TailoredResumeRecord>(uid, 'tailoredResumes', (tailoredResumes) =>
        setData((prev) => ({ ...prev, tailoredResumes }))
      ),
      subscribeSubcollection<JobSourceRecord>(uid, 'jobSources', (jobSources) =>
        setData((prev) => ({ ...prev, jobSources }))
      ),
      subscribeSubcollection<JobSearchConfigRecord>(uid, 'searchConfigs', (searchConfigs) =>
        setData((prev) => ({ ...prev, searchConfigs }))
      ),
      subscribeSubcollection<JobSearchExecutionRecord>(
        uid,
        'searchRuns',
        (searchExecutions) => setData((prev) => ({ ...prev, searchExecutions }))
      ),
      subscribeSubcollection<JobRecord>(uid, 'jobs', (jobs) =>
        setData((prev) => ({ ...prev, jobs }))
      ),
      subscribeSubcollection<JobMatchRecord>(uid, 'jobMatches', (matches) =>
        setData((prev) => ({ ...prev, matches }))
      ),
      subscribeSubcollection<JobApplicationRecord>(uid, 'applications', (applications) =>
        setData((prev) => ({ ...prev, applications }))
      ),
      subscribeSubcollection<CoverLetterRecord>(uid, 'coverLetters', (coverLetters) =>
        setData((prev) => ({ ...prev, coverLetters }))
      ),
      subscribeSubcollection<CompanyRecord>(uid, 'companies', (companies) =>
        setData((prev) => ({ ...prev, companies }))
      ),
      subscribeSubcollection<CommunicationRecord>(uid, 'communications', (communications) =>
        setData((prev) => ({ ...prev, communications }))
      ),
      subscribeSubcollection<InterviewSessionRecord>(
        uid,
        'interviews',
        (interviewSessions) => setData((prev) => ({ ...prev, interviewSessions }))
      ),
      subscribeSubcollection<ReminderRecord>(uid, 'reminders', (reminders) =>
        setData((prev) => ({ ...prev, reminders }))
      ),
      subscribeSubcollection<AIConversationRecord>(uid, 'aiConversations', (conversations) =>
        setData((prev) => ({ ...prev, conversations }))
      ),
      subscribeSubcollection<AuditLogRecord>(uid, 'auditLogs', (auditLogs) =>
        setData((prev) => ({ ...prev, auditLogs }))
      ),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user]);

  // Authenticated WebSocket stream for live crawl progress
  useEffect(() => {
    if (!user || !idToken) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws?token=${encodeURIComponent(idToken)}`);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.message) {
          setLiveEvents((prev) => [
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              message: msg.message,
              status: msg.status || msg.type || 'info',
              timestamp: msg.timestamp || new Date().toISOString(),
            },
            ...prev.slice(0, 29),
          ]);
        }
      } catch {
        // ignore non-json
      }
    };
    return () => {
      ws.close();
    };
  }, [user, idToken]);

  const getActiveResume = useCallback((): ResumeRecord | null => {
    return data.resumes.find((r) => r.isActive) || data.resumes[0] || null;
  }, [data.resumes]);

  const dataRef = useRef(data);
  dataRef.current = data;

  const scoreSingleJob = useCallback(
    async (job: JobRecord, includeAiReasoning = true) => {
      if (!user || !job.id) return;
      const cur = dataRef.current;
      const activeResume = cur.resumes.find((r) => r.isActive) || cur.resumes[0] || null;

      const res = await apiFetch<{
        match: Omit<JobMatchRecord, 'id' | 'createdAt' | 'updatedAt'>;
      }>('/api/jobs/match', {
        method: 'POST',
        body: JSON.stringify({
          job,
          includeAiReasoning,
          context: {
            profile: cur.profile,
            skills: cur.skills,
            experiences: cur.experiences,
            projects: cur.projects,
            activeResume,
          },
        }),
      });

      await upsertJobMatch(user.uid, job.id, res.match);
    },
    [user, apiFetch]
  );

  const scoreAllUnmatchedJobs = useCallback(async () => {
    if (!user) return;
    const cur = dataRef.current;
    const matchedIds = new Set(cur.matches.map((m) => m.jobId));
    const unmatched = cur.jobs.filter((j) => j.id && !matchedIds.has(j.id));
    if (!unmatched.length) {
      showToast('info', 'All discovered jobs already have match evaluations.');
      return;
    }

    const activeResume = cur.resumes.find((r) => r.isActive) || cur.resumes[0] || null;
    const res = await apiFetch<{
      results: Array<{ jobId: string; match: Omit<JobMatchRecord, 'id' | 'createdAt' | 'updatedAt'> }>;
    }>('/api/jobs/match-batch', {
      method: 'POST',
      body: JSON.stringify({
        jobs: unmatched.slice(0, 25),
        includeAiReasoning: false,
        context: {
          profile: cur.profile,
          skills: cur.skills,
          experiences: cur.experiences,
          projects: cur.projects,
          activeResume,
        },
      }),
    });

    for (const item of res.results) {
      if (item.jobId) {
        await upsertJobMatch(user.uid, item.jobId, item.match);
      }
    }
    showToast('success', `Scored ${res.results.length} job postings against your profile.`);
  }, [user, apiFetch, showToast]);

  const triggerDiscoveryRun = useCallback(
    async (triggerType: 'manual' | 'scheduled' = 'manual') => {
      if (!user || runningDiscovery) return;
      setRunningDiscovery(true);
      try {
        const cur = dataRef.current;
        const cfg = cur.searchConfigs[0];
        const keywords = cfg?.keywords?.length
          ? cfg.keywords
          : cur.profile?.preferredRoles || ['Java', 'Full Stack', 'Software Engineer'];
        const locations = cfg?.locations?.length
          ? cfg.locations
          : cur.profile?.preferredLocations || ['Remote', 'Hyderabad'];

        const res = await apiFetch<{
          newJobs: Array<Omit<JobRecord, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>>;
          duplicateJobsCount: number;
          filteredOutCount: number;
          sourceResults: Array<{
            sourceId?: string;
            sourceName: string;
            adapterType: string;
            status: 'healthy' | 'blocked' | 'unavailable' | 'unconfigured' | 'error';
            reason?: string;
            jobs: any[];
          }>;
          durationMs: number;
        }>('/api/jobs/discover', {
          method: 'POST',
          body: JSON.stringify({
            sources: cur.jobSources,
            keywords,
            locations,
            excludeKeywords: cfg?.excludeKeywords || [],
            excludeBpo: cur.profile?.excludeBpo ?? true,
            excludeTraining: cur.profile?.excludeTraining ?? true,
            existingCanonicalUrls: cur.jobs.map((j) => j.canonicalUrl),
            existingFingerprints: cur.jobs.map((j) => j.fingerprint),
          }),
        });

        const nowIso = new Date().toISOString();
        for (const sr of res.sourceResults) {
          if (sr.sourceId) {
            await updateSubdoc<JobSourceRecord>(user.uid, 'jobSources', sr.sourceId, {
              healthStatus: sr.status,
              lastSyncAt: nowIso,
              lastError: sr.reason || '',
              jobsFoundCount: sr.jobs.length,
            });
          }
        }

        const savedJobs: JobRecord[] = [];
        for (const candidate of res.newJobs) {
          const newId = await createSubdoc<JobRecord>(user.uid, 'jobs', candidate);
          savedJobs.push({ ...candidate, id: newId, ownerUid: user.uid });
        }

        // Immediately compute transparent match scores for newly discovered jobs (up to 15)
        const activeResume = cur.resumes.find((r) => r.isActive) || cur.resumes[0] || null;
        if (savedJobs.length > 0) {
          try {
            const matchRes = await apiFetch<{
              results: Array<{
                jobId: string;
                match: Omit<JobMatchRecord, 'id' | 'createdAt' | 'updatedAt'>;
              }>;
            }>('/api/jobs/match-batch', {
              method: 'POST',
              body: JSON.stringify({
                jobs: savedJobs.slice(0, 15),
                includeAiReasoning: false,
                context: {
                  profile: cur.profile,
                  skills: cur.skills,
                  experiences: cur.experiences,
                  projects: cur.projects,
                  activeResume,
                },
              }),
            });
            for (const item of matchRes.results) {
              if (item.jobId) await upsertJobMatch(user.uid, item.jobId, item.match);
            }
          } catch {
            // Scoring errors do not discard discovered jobs
          }
        }

        const successfulSources = res.sourceResults
          .filter((s) => s.status === 'healthy')
          .map((s) => s.sourceName);
        const failedSources = res.sourceResults
          .filter((s) => s.status !== 'healthy')
          .map((s) => ({ source: s.sourceName, status: s.status, reason: s.reason || '' }));

        await createSubdoc<JobSearchExecutionRecord>(user.uid, 'searchRuns', {
          triggerType,
          status:
            successfulSources.length === 0
              ? 'failed'
              : failedSources.length > 0
              ? 'partial'
              : 'completed',
          sourcesChecked: res.sourceResults.map((s) => s.sourceName),
          successfulSources,
          failedSources,
          newJobsCount: savedJobs.length,
          duplicateJobsCount: res.duplicateJobsCount,
          durationMs: res.durationMs,
        });

        if (cfg?.id) {
          await updateSubdoc<JobSearchConfigRecord>(user.uid, 'searchConfigs', cfg.id, {
            lastRunAt: nowIso,
            nextRunAt: new Date(Date.now() + (cfg.intervalMinutes || 180) * 60000).toISOString(),
          });
        }

        await logAuditEvent(
          user.uid,
          'JOB_DISCOVERY_RUN',
          'jobSearch',
          undefined,
          `${triggerType}: +${savedJobs.length} new, ${res.duplicateJobsCount} duplicates skipped`
        );

        showToast(
          'success',
          `Discovery finished: ${savedJobs.length} new jobs saved (${res.duplicateJobsCount} duplicates skipped).`
        );
      } catch (err: any) {
        showToast('error', err?.message || 'Job discovery run failed.');
      } finally {
        setRunningDiscovery(false);
      }
    },
    [user, runningDiscovery, apiFetch, showToast]
  );

  // Active-session automated discovery timer when automation is explicitly enabled
  useEffect(() => {
    const cfg = data.searchConfigs[0];
    if (!user || !cfg?.enabled || !cfg.intervalMinutes) return;
    const ms = Math.max(15, cfg.intervalMinutes) * 60 * 1000;
    const timer = setInterval(() => {
      void triggerDiscoveryRun('scheduled');
    }, ms);
    return () => clearInterval(timer);
  }, [user, data.searchConfigs, triggerDiscoveryRun]);

  return (
    <WorkspaceContext.Provider
      value={{
        ...data,
        loadingData,
        runningDiscovery,
        liveEvents,
        toastMessage,
        showToast,
        clearToast,
        triggerDiscoveryRun,
        scoreSingleJob,
        scoreAllUnmatchedJobs,
        getActiveResume,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
