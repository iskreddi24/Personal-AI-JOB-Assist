import React, { useEffect, useState } from 'react';
import { Clock, Play, Save, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { updateSubdoc } from '../lib/firestoreStore';
import type { JobSearchConfigRecord } from '../types/career';

export const AutomationPage: React.FC = () => {
  const { user } = useAuth();
  const {
    searchConfigs,
    searchExecutions,
    jobSources,
    runningDiscovery,
    triggerDiscoveryRun,
    showToast,
  } = useWorkspace();

  const cfg = searchConfigs[0];
  const [keywordsText, setKeywordsText] = useState('');
  const [locationsText, setLocationsText] = useState('');
  const [excludeText, setExcludeText] = useState('');
  const [intervalMinutes, setIntervalMinutes] = useState(180);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (!cfg) return;
    setKeywordsText((cfg.keywords || []).join(', '));
    setLocationsText((cfg.locations || []).join(', '));
    setExcludeText((cfg.excludeKeywords || []).join(', '));
    setIntervalMinutes(cfg.intervalMinutes || 180);
    setEnabled(Boolean(cfg.enabled));
  }, [cfg]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !cfg?.id) return;
    await updateSubdoc<JobSearchConfigRecord>(user.uid, 'searchConfigs', cfg.id, {
      keywords: keywordsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      locations: locationsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      excludeKeywords: excludeText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      intervalMinutes,
      enabled,
    });
    showToast('success', 'Saved search automation schedule & filters.');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSaveConfig}
          className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Scheduled Job Discovery Configuration
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Runs automatically while your workspace is open, or manually anytime via Run Now.
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
              <span>Auto-Run Enabled</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Target Keywords (Comma-separated)
              </label>
              <input
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Preferred Locations (Comma-separated)
              </label>
              <input
                value={locationsText}
                onChange={(e) => setLocationsText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Exclude Keywords
              </label>
              <input
                value={excludeText}
                onChange={(e) => setExcludeText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Polling Interval
              </label>
              <select
                value={intervalMinutes}
                onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
              >
                <option value={30}>Every 30 minutes</option>
                <option value={60}>Every 1 hour</option>
                <option value={180}>Every 3 hours</option>
                <option value={1440}>Daily (24 hours)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Configuration</span>
            </button>
            <button
              type="button"
              onClick={() => void triggerDiscoveryRun('manual')}
              disabled={runningDiscovery}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{runningDiscovery ? 'Running Crawl...' : 'Run Now'}</span>
            </button>
          </div>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Source Health Matrix</h3>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          <div className="space-y-2 text-xs">
            {jobSources.map((src) => (
              <div
                key={src.id}
                className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
              >
                <span className="truncate text-slate-700 pr-2">{src.name}</span>
                <span
                  className={`font-medium shrink-0 ${
                    src.healthStatus === 'healthy'
                      ? 'text-emerald-700'
                      : src.healthStatus === 'blocked' || src.healthStatus === 'error'
                      ? 'text-rose-700'
                      : 'text-amber-700'
                  }`}
                >
                  {src.healthStatus}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">
          Execution Run Logs ({searchExecutions.length})
        </h3>
        {searchExecutions.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            No search runs recorded yet. Trigger Run Now above to execute your first live discovery
            cycle.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Trigger</th>
                  <th className="py-2 px-3 font-medium">Status</th>
                  <th className="py-2 px-3 font-medium">New Jobs</th>
                  <th className="py-2 px-3 font-medium">Duplicates Skipped</th>
                  <th className="py-2 px-3 font-medium">Duration</th>
                  <th className="py-2 pl-3 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {searchExecutions.map((run) => (
                  <tr key={run.id}>
                    <td className="py-2.5 pr-3 capitalize font-medium text-slate-900">
                      {run.triggerType}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center gap-1">
                        {run.status === 'completed' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        )}
                        {run.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{run.newJobsCount}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{run.duplicateJobsCount}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {run.durationMs ? `${(run.durationMs / 1000).toFixed(1)}s` : '—'}
                    </td>
                    <td className="py-2.5 pl-3 text-slate-500 max-w-md truncate">
                      {run.failedSources?.length
                        ? run.failedSources.map((f) => `${f.source}: ${f.status}`).join('; ')
                        : 'All checked sources healthy'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
