import React, { useMemo, useState } from 'react';
import {
  Search,
  Globe,
  Plus,
  ExternalLink,
  Bookmark,
  Trash2,
  Briefcase,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Link2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { createSubdoc, deleteSubdoc, logAuditEvent, updateSubdoc } from '../lib/firestoreStore';
import type { JobAdapterType, JobApplicationRecord, JobRecord, JobSourceRecord } from '../types/career';

export const DiscoverJobsPage: React.FC = () => {
  const { user, apiFetch } = useAuth();
  const {
    jobSources,
    jobs,
    matches,
    applications,
    liveEvents,
    runningDiscovery,
    triggerDiscoveryRun,
    scoreSingleJob,
    showToast,
  } = useWorkspace();

  const [importUrl, setImportUrl] = useState('');
  const [importingUrl, setImportingUrl] = useState(false);

  const [newSourceType, setNewSourceType] = useState<JobAdapterType>('greenhouse');
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceTokenOrUrl, setNewSourceTokenOrUrl] = useState('');

  const [searchFilter, setSearchFilter] = useState('');
  const [selectedJob, setSelectedJob] = useState<JobRecord | null>(null);

  const [manualJobOpen, setManualJobOpen] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualCompany, setManualCompany] = useState('');
  const [manualLocation, setManualLocation] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const [manualSkills, setManualSkills] = useState('');
  const [manualDescription, setManualDescription] = useState('');

  const matchByJobId = useMemo(() => {
    const map = new Map<string, (typeof matches)[number]>();
    for (const m of matches) map.set(m.jobId, m);
    return map;
  }, [matches]);

  const appliedJobIds = useMemo(() => new Set(applications.map((a) => a.jobId)), [applications]);

  const filteredJobs = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter((j) =>
      `${j.title} ${j.company} ${j.location || ''} ${j.sourcePlatform} ${(j.requiredSkills || []).join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [jobs, searchFilter]);

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !importUrl.trim() || importingUrl) return;
    setImportingUrl(true);
    try {
      const res = await apiFetch<{ job: Omit<JobRecord, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'> }>(
        '/api/jobs/import-url',
        {
          method: 'POST',
          body: JSON.stringify({ url: importUrl.trim() }),
        }
      );

      const exists = jobs.some(
        (j) => j.canonicalUrl === res.job.canonicalUrl || j.fingerprint === res.job.fingerprint
      );
      if (exists) {
        showToast('info', 'This job posting is already saved in your workspace.');
        setImportUrl('');
        return;
      }

      const id = await createSubdoc<JobRecord>(user.uid, 'jobs', res.job);
      const createdJob: JobRecord = { ...res.job, id, ownerUid: user.uid };
      setSelectedJob(createdJob);
      setImportUrl('');
      await logAuditEvent(user.uid, 'IMPORT_JOB_URL', 'job', id, res.job.originalUrl);
      await scoreSingleJob(createdJob, true).catch(() => {});
      showToast('success', `Imported "${res.job.title}" at ${res.job.company}.`);
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to import job URL.');
    } finally {
      setImportingUrl(false);
    }
  };

  const handleSaveManualJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !manualTitle.trim() || !manualCompany.trim()) return;
    const now = new Date().toISOString();
    const url = manualUrl.trim() || `https://manual.entry/${Date.now()}`;
    const skillsArr = manualSkills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Omit<JobRecord, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'> = {
      sourceJobId: `manual:${Date.now()}`,
      sourcePlatform: 'Manual Entry',
      title: manualTitle.trim(),
      company: manualCompany.trim(),
      location: manualLocation.trim() || 'Unspecified',
      description: manualDescription.trim(),
      requiredSkills: skillsArr,
      originalUrl: url,
      applicationUrl: url,
      canonicalUrl: url.toLowerCase(),
      fingerprint: `${manualTitle.trim().toLowerCase()}-${manualCompany.trim().toLowerCase()}-${Date.now()}`,
      postedAt: now,
      availabilityStatus: 'active',
      scrapedAt: now,
      lastVerifiedAt: now,
    };

    const id = await createSubdoc<JobRecord>(user.uid, 'jobs', payload);
    const jobObj: JobRecord = { ...payload, id, ownerUid: user.uid };
    setSelectedJob(jobObj);
    setManualJobOpen(false);
    setManualTitle('');
    setManualCompany('');
    setManualLocation('');
    setManualUrl('');
    setManualSkills('');
    setManualDescription('');
    await scoreSingleJob(jobObj, true).catch(() => {});
    showToast('success', 'Manual job saved and queued for compatibility scoring.');
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newSourceName.trim() || !newSourceTokenOrUrl.trim()) return;
    await createSubdoc<JobSourceRecord>(user.uid, 'jobSources', {
      adapterType: newSourceType,
      name: newSourceName.trim(),
      boardTokenOrUrl: newSourceTokenOrUrl.trim(),
      accessType: newSourceType === 'career_page' ? 'html_extract' : 'official_api',
      enabled: true,
      healthStatus: 'healthy',
      jobsFoundCount: 0,
    });
    setNewSourceName('');
    setNewSourceTokenOrUrl('');
    showToast('success', 'Added new real job board source.');
  };

  const handleAddToPipeline = async (job: JobRecord) => {
    if (!user || !job.id) return;
    if (appliedJobIds.has(job.id)) {
      showToast('info', 'This job is already in your Application Tracker.');
      return;
    }
    const now = new Date().toISOString();
    await createSubdoc<JobApplicationRecord>(user.uid, 'applications', {
      jobId: job.id,
      company: job.company,
      jobTitle: job.title,
      jobUrl: job.applicationUrl || job.originalUrl,
      stage: 'Shortlisted',
      timeline: [{ stage: 'Shortlisted', timestamp: now, note: 'Shortlisted from Discover Jobs' }],
    });
    showToast('success', `Added ${job.title} at ${job.company} to Application Tracker.`);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Row: Import Single Job URL + Manual Entry */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleImportUrl}
          className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5"
        >
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-slate-900">Import Job by URL</h2>
            <button
              type="button"
              onClick={() => setManualJobOpen((v) => !v)}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              {manualJobOpen ? 'Hide Manual Form' : '+ Paste Job Text Manually'}
            </button>
          </div>
          <p className="text-xs text-slate-500 mb-3">
            Paste any public Greenhouse, Lever, or company career page URL. Portals that block
            scraping (LinkedIn/Naukri/Indeed) can be pasted manually using the button above.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="url"
                value={importUrl}
                onChange={(e) => setImportUrl(e.target.value)}
                placeholder="https://boards.greenhouse.io/company/jobs/12345"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={importingUrl || !importUrl.trim()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
            >
              {importingUrl ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
              <span>{importingUrl ? 'Importing...' : 'Import & Score'}</span>
            </button>
          </div>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Live Board Crawl</h3>
            <p className="text-xs text-slate-500 mt-1">
              Polls enabled public APIs &amp; configured company ATS boards with deduplication.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void triggerDiscoveryRun('manual')}
            disabled={runningDiscovery}
            className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60"
          >
            <Search className="w-4 h-4" />
            <span>{runningDiscovery ? 'Crawling Sources...' : 'Scan Enabled Boards Now'}</span>
          </button>
        </div>
      </div>

      {manualJobOpen && (
        <form
          onSubmit={handleSaveManualJob}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">
            Manual Job Entry (for restricted portals like LinkedIn / Naukri / Indeed)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              required
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="Job Title (e.g. Java Full Stack Developer)"
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <input
              required
              value={manualCompany}
              onChange={(e) => setManualCompany(e.target.value)}
              placeholder="Company Name"
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <input
              value={manualLocation}
              onChange={(e) => setManualLocation(e.target.value)}
              placeholder="Location (e.g. Hyderabad / Remote)"
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <input
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              placeholder="Original Posting URL"
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <input
            value={manualSkills}
            onChange={(e) => setManualSkills(e.target.value)}
            placeholder="Comma-separated required skills (e.g. Java, Spring Boot, React, MySQL)"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <textarea
            rows={4}
            value={manualDescription}
            onChange={(e) => setManualDescription(e.target.value)}
            placeholder="Paste full job description here..."
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setManualJobOpen(false)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
            >
              Save &amp; Score Job
            </button>
          </div>
        </form>
      )}

      {/* Live WebSocket Crawl Stream (shown only when events arrived in session) */}
      {liveEvents.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-700 mb-2">Live Discovery Progress</p>
          <div className="space-y-1 max-h-28 overflow-y-auto font-mono text-xs text-slate-600">
            {liveEvents.slice(0, 8).map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-3">
                <span className="truncate">{ev.message}</span>
                <span className="text-slate-400 shrink-0 tabular-nums">
                  {new Date(ev.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Job Sources Config & Health Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Configured Job Sources</h3>
            <p className="text-xs text-slate-500">
              Enable real public feeds or add Greenhouse, Lever, and company career pages.
            </p>
          </div>
          <form onSubmit={handleAddSource} className="flex flex-wrap items-center gap-2">
            <select
              value={newSourceType}
              onChange={(e) => setNewSourceType(e.target.value as JobAdapterType)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="greenhouse">Greenhouse Token</option>
              <option value="lever">Lever Slug</option>
              <option value="career_page">Career Page URL</option>
            </select>
            <input
              value={newSourceName}
              onChange={(e) => setNewSourceName(e.target.value)}
              placeholder="Label (e.g. Razorpay)"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <input
              value={newSourceTokenOrUrl}
              onChange={(e) => setNewSourceTokenOrUrl(e.target.value)}
              placeholder="Board token or URL"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Source</span>
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-medium">Source</th>
                <th className="py-2 px-3 font-medium">Adapter</th>
                <th className="py-2 px-3 font-medium">Token / URL</th>
                <th className="py-2 px-3 font-medium">Status</th>
                <th className="py-2 px-3 font-medium text-right">Enabled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobSources.map((src) => {
                const isRestricted = src.accessType === 'restricted';
                return (
                  <tr key={src.id}>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">{src.name}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">{src.adapterType}</td>
                    <td className="py-2.5 px-3 text-slate-500 max-w-xs truncate">
                      {src.adapterType === 'greenhouse' ||
                      src.adapterType === 'lever' ||
                      src.adapterType === 'career_page' ? (
                        <input
                          defaultValue={src.boardTokenOrUrl || ''}
                          placeholder="Enter token/slug or URL..."
                          onBlur={(e) => {
                            if (user && src.id && e.target.value !== (src.boardTokenOrUrl || '')) {
                              void updateSubdoc<JobSourceRecord>(user.uid, 'jobSources', src.id, {
                                boardTokenOrUrl: e.target.value.trim(),
                                enabled: Boolean(e.target.value.trim()),
                                healthStatus: e.target.value.trim() ? 'healthy' : 'unconfigured',
                              });
                            }
                          }}
                          className="w-full px-2 py-1 rounded border border-slate-200 text-xs"
                        />
                      ) : (
                        <span>{src.accessType === 'public_feed' ? 'Public API' : 'Restricted'}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          src.healthStatus === 'healthy'
                            ? 'text-emerald-700'
                            : src.healthStatus === 'blocked' || src.healthStatus === 'error'
                            ? 'text-rose-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {src.healthStatus === 'healthy' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        {src.healthStatus}
                      </span>
                      {src.lastError && (
                        <p className="text-[11px] text-slate-500 mt-0.5 max-w-md">{src.lastError}</p>
                      )}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <input
                        type="checkbox"
                        checked={src.enabled}
                        disabled={isRestricted}
                        onChange={(e) => {
                          if (user && src.id) {
                            void updateSubdoc<JobSourceRecord>(user.uid, 'jobSources', src.id, {
                              enabled: e.target.checked,
                            });
                          }
                        }}
                        className="h-4 w-4 accent-blue-600"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Discovered Jobs List + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Discovered Jobs ({filteredJobs.length})
            </h3>
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Filter by title, company, skill, location..."
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs w-full sm:w-64"
            />
          </div>

          {filteredJobs.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl">
              <p className="text-sm font-medium text-slate-700">No jobs discovered yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Run Job Discovery or import a job URL above to populate real openings.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
              {filteredJobs.map((job) => {
                const match = job.id ? matchByJobId.get(job.id) : undefined;
                const isSelected = selectedJob?.id === job.id;
                return (
                  <div
                    key={job.id}
                    onClick={() => setSelectedJob(job)}
                    className={`py-3.5 px-3 rounded-lg cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{job.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {job.company} · {job.location || 'Unspecified'} · {job.sourcePlatform}
                        </p>
                        {job.requiredSkills && job.requiredSkills.length > 0 && (
                          <p className="text-xs text-slate-600 mt-1.5 truncate">
                            Skills: {job.requiredSkills.slice(0, 6).join(', ')}
                          </p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        {match ? (
                          <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                            {match.overallScore}% fit
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Unscored</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Job Details Drawer */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          {!selectedJob ? (
            <div className="my-auto py-12 text-center text-xs text-slate-500">
              Select a job posting to inspect full details, verification links, and actions.
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h4 className="text-base font-semibold text-slate-900">{selectedJob.title}</h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  {selectedJob.company} · {selectedJob.location || 'Unspecified'}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Source: {selectedJob.sourcePlatform} ·{' '}
                  {selectedJob.postedAt
                    ? new Date(selectedJob.postedAt).toLocaleDateString()
                    : 'Date unknown'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleAddToPipeline(selectedJob)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>
                    {selectedJob.id && appliedJobIds.has(selectedJob.id)
                      ? 'In Pipeline'
                      : 'Add to Tracker'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (user && selectedJob.id) {
                      void updateSubdoc<JobRecord>(user.uid, 'jobs', selectedJob.id, {
                        shortlisted: !selectedJob.shortlisted,
                      });
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{selectedJob.shortlisted ? 'Shortlisted' : 'Shortlist'}</span>
                </button>
                <a
                  href={selectedJob.originalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Listing</span>
                </a>
                {user && selectedJob.id && (
                  <button
                    type="button"
                    onClick={() => {
                      void deleteSubdoc(user.uid, 'jobs', selectedJob.id!);
                      setSelectedJob(null);
                    }}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600"
                    aria-label="Delete job"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-700 mb-1.5">Description</p>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto">
                  {selectedJob.description || 'No description text stored.'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
