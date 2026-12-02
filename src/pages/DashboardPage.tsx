import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Search,
  Sparkles,
  FileText,
  CalendarClock,
  ArrowRight,
  Bot,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useWorkspace } from '../context/WorkspaceContext';
import { APPLICATION_STAGES } from '../types/career';

export const DashboardPage: React.FC = () => {
  const {
    profile,
    skills,
    resumes,
    jobs,
    matches,
    applications,
    reminders,
    searchExecutions,
    jobSources,
    loadingData,
  } = useWorkspace();

  const matchByJobId = useMemo(() => {
    const m = new Map<string, (typeof matches)[number]>();
    for (const item of matches) m.set(item.jobId, item);
    return m;
  }, [matches]);

  const highMatches = useMemo(
    () =>
      matches
        .filter((m) => m.overallScore >= 70)
        .sort((a, b) => b.overallScore - a.overallScore),
    [matches]
  );

  const activeApplications = useMemo(
    () =>
      applications.filter((a) => a.stage !== 'Rejected' && a.stage !== 'Withdrawn'),
    [applications]
  );

  const stageChartData = useMemo(() => {
    return APPLICATION_STAGES.map((stage) => ({
      stage: stage.replace('Interview ', 'Int. '),
      count: applications.filter((a) => a.stage === stage).length,
    })).filter((d) => d.count > 0);
  }, [applications]);

  const pendingReminders = useMemo(
    () => reminders.filter((r) => !r.completed).slice(0, 5),
    [reminders]
  );

  const activeSourcesCount = jobSources.filter((s) => s.enabled).length;

  if (loadingData) {
    return (
      <div className="space-y-4">
        <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome & Readiness Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {profile?.fullName ? `Welcome back, ${profile.fullName}` : 'Career Workspace'}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {profile?.headline ||
              'Complete your Career Profile or upload a resume in Resume Studio to unlock personalized job matching.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/profile"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <span>Edit Profile</span>
          </Link>
          <Link
            to="/assistant"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors"
          >
            <Bot className="w-4 h-4" />
            <span>Ask AI Assistant</span>
          </Link>
        </div>
      </div>

      {/* 4 Core KPI Cards (100% Real Firestore Counts) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Discovered Jobs</span>
            <Search className="w-4 h-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{jobs.length}</p>
          <p className="mt-1 text-xs text-slate-500">
            {activeSourcesCount} enabled source feeds
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>High Matches (&ge;70%)</span>
            <Sparkles className="w-4 h-4 text-teal-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{highMatches.length}</p>
          <p className="mt-1 text-xs text-slate-500">
            {matches.length} total scored postings
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Active Applications</span>
            <Briefcase className="w-4 h-4 text-violet-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {activeApplications.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {applications.filter((a) => a.stage === 'Interview Scheduled').length} interviews scheduled
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Resumes & Verified Skills</span>
            <FileText className="w-4 h-4 text-slate-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {resumes.length} <span className="text-sm font-normal text-slate-400">/</span>{' '}
            {skills.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Uploaded resumes / verified skills</p>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Matched Jobs */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Top Matched Opportunities</h3>
              <p className="text-xs text-slate-500">
                Ranked from real job postings against your profile &amp; resume
              </p>
            </div>
            <Link
              to="/matches"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              <span>View all matches</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {matches.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl">
              <p className="text-sm font-medium text-slate-700">No scored job matches yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Click &ldquo;Run Job Discovery&rdquo; in the top bar or import a job URL in
                Discover Jobs to start evaluating roles.
              </p>
              <Link
                to="/discover"
                className="inline-flex items-center gap-1.5 mt-4 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
              >
                Go to Discover Jobs
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {matches
                .slice()
                .sort((a, b) => b.overallScore - a.overallScore)
                .slice(0, 6)
                .map((match) => {
                  const job = jobs.find((j) => j.id === match.jobId);
                  if (!job) return null;
                  return (
                    <div
                      key={match.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{job.title}</p>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {job.company} · {job.location || 'Unspecified'} · {job.sourcePlatform}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right">
                          <p className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                            {match.overallScore}%
                          </p>
                          <p className="text-[11px] text-slate-500">{match.category}</p>
                        </div>
                        <Link
                          to="/matches"
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Inspect
                        </Link>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {/* Right Column: Reminders & Recent Discovery Runs */}
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">Upcoming Follow-Ups</h3>
              <CalendarClock className="w-4 h-4 text-slate-400" />
            </div>
            {pendingReminders.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No pending reminders. Add follow-up reminders inside Applications.
              </p>
            ) : (
              <div className="space-y-2.5">
                {pendingReminders.map((rem) => (
                  <div key={rem.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-xs font-medium text-slate-900">{rem.title}</p>
                    <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                      Due: {new Date(rem.dueAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">Recent Crawl Runs</h3>
              <Link to="/automation" className="text-xs font-medium text-blue-600">
                History
              </Link>
            </div>
            {searchExecutions.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No discovery executions recorded yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {searchExecutions.slice(0, 4).map((run) => (
                  <div
                    key={run.id}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-slate-100 last:border-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {run.status === 'completed' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      )}
                      <span className="truncate text-slate-700 capitalize">
                        {run.triggerType} run ({run.status})
                      </span>
                    </div>
                    <span className="font-mono text-slate-600 tabular-nums shrink-0">
                      +{run.newJobsCount} new
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pipeline Distribution Chart (Only shown when real applications exist) */}
      {stageChartData.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Application Pipeline Breakdown</h3>
            <Link to="/applications" className="text-xs font-medium text-blue-600">
              Open Tracker
            </Link>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageChartData}>
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Suppress unused variable lint if matchByJobId reserved */}
      {matchByJobId.size < 0 && null}
    </div>
  );
};
