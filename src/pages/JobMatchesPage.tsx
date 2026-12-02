import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, CheckCircle2, AlertTriangle, RefreshCw, FileText, Briefcase } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { createSubdoc } from '../lib/firestoreStore';
import type { JobApplicationRecord, MatchCategory } from '../types/career';

export const JobMatchesPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { jobs, matches, applications, scoreAllUnmatchedJobs, scoreSingleJob, showToast } =
    useWorkspace();

  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [minScore, setMinScore] = useState<number>(0);
  const [scoringId, setScoringId] = useState<string | null>(null);

  const enrichedMatches = useMemo(() => {
    const matchMap = new Map(matches.map((m) => [m.jobId, m]));
    return jobs
      .map((job) => ({ job, match: job.id ? matchMap.get(job.id) : undefined }))
      .filter(({ match }) => {
        if (categoryFilter === 'ALL') return true;
        if (categoryFilter === 'UNSCORED') return !match;
        return match?.category === (categoryFilter as MatchCategory);
      })
      .filter(({ match }) => (match ? match.overallScore >= minScore : minScore === 0))
      .sort((a, b) => (b.match?.overallScore ?? -1) - (a.match?.overallScore ?? -1));
  }, [jobs, matches, categoryFilter, minScore]);

  const appliedIds = useMemo(() => new Set(applications.map((a) => a.jobId)), [applications]);

  const handleDeepEvaluate = async (jobId: string) => {
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return;
    setScoringId(jobId);
    try {
      await scoreSingleJob(job, true);
      showToast('success', `Updated detailed AI & embedding match for ${job.title}.`);
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to evaluate job.');
    } finally {
      setScoringId(null);
    }
  };

  const handleTrack = async (jobId: string) => {
    if (!user) return;
    const job = jobs.find((j) => j.id === jobId);
    if (!job || appliedIds.has(jobId)) return;
    const now = new Date().toISOString();
    await createSubdoc<JobApplicationRecord>(user.uid, 'applications', {
      jobId,
      company: job.company,
      jobTitle: job.title,
      jobUrl: job.applicationUrl || job.originalUrl,
      stage: 'Shortlisted',
      timeline: [{ stage: 'Shortlisted', timestamp: now, note: 'Added from Job Matches' }],
    });
    showToast('success', `Added ${job.title} to Application Tracker.`);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Transparent Fit &amp; Gap Scoring</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Combines deterministic skill/location/experience checks with real semantic vector
            similarity when embeddings are available.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
          >
            <option value="ALL">All Categories</option>
            <option value="Excellent Match">Excellent Match</option>
            <option value="Strong Match">Strong Match</option>
            <option value="Moderate Match">Moderate Match</option>
            <option value="Low Match">Low Match</option>
            <option value="Needs Manual Review">Needs Manual Review</option>
            <option value="UNSCORED">Unscored Jobs</option>
          </select>

          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span>Min Score:</span>
            <input
              type="number"
              min={0}
              max={100}
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value) || 0)}
              className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-mono tabular-nums"
            />
          </label>

          <button
            type="button"
            onClick={() => void scoreAllUnmatchedJobs()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Score Unmatched</span>
          </button>
        </div>
      </div>

      {enrichedMatches.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-700">No matching jobs found for current filters</p>
          <p className="text-xs text-slate-500 mt-1">
            Discover or import real jobs first, then evaluate them against your profile.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {enrichedMatches.map(({ job, match }) => (
            <div key={job.id} className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">{job.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {job.company} · {job.location || 'Unspecified'} · {job.sourcePlatform}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  {match ? (
                    <div className="text-right">
                      <p className="text-xl font-mono font-bold text-slate-900 tabular-nums">
                        {match.overallScore}%
                      </p>
                      <p className="text-xs text-slate-500">
                        {match.category}
                        {typeof match.semanticScore === 'number'
                          ? ` · Vector ${match.semanticScore}%`
                          : ' · No embedding'}
                      </p>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">Not evaluated yet</span>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => job.id && void handleDeepEvaluate(job.id)}
                      disabled={scoringId === job.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${scoringId === job.id ? 'animate-spin' : ''}`}
                      />
                      <span>{match ? 'Deep AI Check' : 'Evaluate'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/resumes?jobId=${job.id}`)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Tailor Resume</span>
                    </button>
                    {job.id && !appliedIds.has(job.id) && (
                      <button
                        type="button"
                        onClick={() => void handleTrack(job.id!)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                      >
                        <Briefcase className="w-3.5 h-3.5" />
                        <span>Shortlist</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {match && (
                <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-emerald-700 flex items-center gap-1.5 mb-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Matched Skills &amp; Strengths
                    </p>
                    <p className="text-slate-700">
                      {match.matchingSkills?.length
                        ? match.matchingSkills.join(', ')
                        : 'No structured skill tags matched'}
                    </p>
                    {match.positiveFactors?.slice(0, 2).map((f, idx) => (
                      <p key={idx} className="text-slate-500 mt-1">
                        • {f}
                      </p>
                    ))}
                  </div>

                  <div>
                    <p className="font-semibold text-amber-700 flex items-center gap-1.5 mb-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Missing Skills &amp; Risks
                    </p>
                    <p className="text-slate-700">
                      {match.missingMandatorySkills?.length
                        ? `Missing: ${match.missingMandatorySkills.join(', ')}`
                        : 'No mandatory skill gaps flagged'}
                    </p>
                    {match.rejectionRisks?.slice(0, 2).map((r, idx) => (
                      <p key={idx} className="text-slate-500 mt-1">
                        • {r}
                      </p>
                    ))}
                  </div>

                  <div>
                    <p className="font-semibold text-slate-800 mb-1">Fit Assessment</p>
                    <p className="text-slate-600 leading-relaxed">{match.explanation}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {match.experienceGap} · {match.salaryCompatible}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
