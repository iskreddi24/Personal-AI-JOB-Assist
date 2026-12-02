import React, { useState } from 'react';
import {
  Briefcase,
  ExternalLink,
  CalendarClock,
  CheckCircle2,
  Plus,
  Trash2,
  Columns3,
  Table2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  advanceApplicationStage,
  createSubdoc,
  deleteSubdoc,
  updateSubdoc,
} from '../lib/firestoreStore';
import {
  APPLICATION_STAGES,
  type ApplicationStage,
  type JobApplicationRecord,
  type ReminderRecord,
} from '../types/career';

export const ApplicationsPage: React.FC = () => {
  const { user } = useAuth();
  const { applications, reminders, tailoredResumes, coverLetters, showToast } = useWorkspace();

  const [viewMode, setViewMode] = useState<'board' | 'table'>('table');
  const [selectedApp, setSelectedApp] = useState<JobApplicationRecord | null>(null);

  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [confirmedSubmitted, setConfirmedSubmitted] = useState(false);

  const handleStageChange = async (app: JobApplicationRecord, nextStage: ApplicationStage) => {
    if (!user) return;
    if (nextStage === 'Applied' && app.stage !== 'Applied' && !confirmedSubmitted) {
      setSelectedApp(app);
      showToast(
        'info',
        'Review the Assisted Application Package and confirm external submission before marking Applied.'
      );
      return;
    }
    await advanceApplicationStage(user.uid, app, nextStage);
    if (selectedApp?.id === app.id) {
      setSelectedApp({ ...app, stage: nextStage });
    }
    setConfirmedSubmitted(false);
    showToast('success', `Moved ${app.company} to ${nextStage}.`);
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reminderTitle.trim() || !reminderDate) return;
    await createSubdoc<ReminderRecord>(user.uid, 'reminders', {
      applicationId: selectedApp?.id,
      title: reminderTitle.trim(),
      dueAt: new Date(reminderDate).toISOString(),
      completed: false,
    });
    setReminderTitle('');
    setReminderDate('');
    showToast('success', 'Follow-up reminder saved.');
  };

  const activePackageResume = selectedApp
    ? tailoredResumes.find((r) => r.jobId === selectedApp.jobId)
    : undefined;
  const activePackageCoverLetter = selectedApp
    ? coverLetters.find((c) => c.jobId === selectedApp.jobId)
    : undefined;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            12-Stage Application Pipeline ({applications.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Requires explicit human confirmation before marking any role as Applied.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
              viewMode === 'table'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'border-slate-200 text-slate-600'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>Table</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
              viewMode === 'board'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'border-slate-200 text-slate-600'
            }`}
          >
            <Columns3 className="w-3.5 h-3.5" />
            <span>Kanban</span>
          </button>
        </div>
      </div>

      {applications.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-200 rounded-xl p-12 text-center">
          <Briefcase className="w-6 h-6 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-700">No applications tracked yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Shortlist a real role from Discover Jobs or Job Matches to start tracking your pipeline.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4 font-medium">Role &amp; Company</th>
                <th className="py-3 px-4 font-medium">Current Stage</th>
                <th className="py-3 px-4 font-medium">Applied Date</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {applications.map((app) => (
                <tr
                  key={app.id}
                  onClick={() => {
                    setSelectedApp(app);
                    setConfirmedSubmitted(false);
                  }}
                  className={`cursor-pointer transition-colors ${
                    selectedApp?.id === app.id ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900">{app.jobTitle}</p>
                    <p className="text-slate-500">{app.company}</p>
                  </td>
                  <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={app.stage}
                      onChange={(e) => void handleStageChange(app, e.target.value as ApplicationStage)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      {APPLICATION_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600 tabular-nums">
                    {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : 'Not submitted'}
                  </td>
                  <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-2">
                      {app.jobUrl && (
                        <a
                          href={app.jobUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                          title="Open application URL"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {user && app.id && (
                        <button
                          type="button"
                          onClick={() => {
                            void deleteSubdoc(user.uid, 'applications', app.id!);
                            if (selectedApp?.id === app.id) setSelectedApp(null);
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600"
                          aria-label="Delete application"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-3">
          {APPLICATION_STAGES.map((stage) => {
            const items = applications.filter((a) => a.stage === stage);
            return (
              <div
                key={stage}
                className="w-64 shrink-0 bg-white border border-slate-200 rounded-xl p-3 flex flex-col"
              >
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-semibold text-slate-800">{stage}</p>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">{items.length}</span>
                </div>
                <div className="space-y-2 flex-1">
                  {items.map((app) => (
                    <div
                      key={app.id}
                      onClick={() => {
                        setSelectedApp(app);
                        setConfirmedSubmitted(false);
                      }}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer hover:border-blue-300"
                    >
                      <p className="text-xs font-semibold text-slate-900 truncate">{app.jobTitle}</p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{app.company}</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Application Workspace: Assisted Package + Timeline + Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          {!selectedApp ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              Select an application row or card above to inspect its Assisted Application Package,
              notes, and stage history.
            </p>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {selectedApp.jobTitle} — {selectedApp.company}
                  </h3>
                  <p className="text-xs text-slate-500">Current stage: {selectedApp.stage}</p>
                </div>
                {selectedApp.jobUrl && (
                  <a
                    href={selectedApp.jobUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open External Application Portal</span>
                  </a>
                )}
              </div>

              {/* Human-Confirmed Submission Gate */}
              {selectedApp.stage !== 'Applied' && (
                <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3">
                  <p className="text-xs font-semibold text-blue-900">
                    Assisted Application Package &amp; Submission Confirmation
                  </p>
                  <p className="text-xs text-blue-800">
                    Tailored Resume: {activePackageResume ? activePackageResume.title : 'Not generated yet'} · Cover Letter:{' '}
                    {activePackageCoverLetter ? 'Ready' : 'Not drafted yet'}
                  </p>
                  <label className="flex items-center gap-2 text-xs text-slate-800">
                    <input
                      type="checkbox"
                      checked={confirmedSubmitted}
                      onChange={(e) => setConfirmedSubmitted(e.target.checked)}
                      className="h-4 w-4 accent-blue-600"
                    />
                    <span>I confirm I have personally completed and submitted this application.</span>
                  </label>
                  <button
                    type="button"
                    disabled={!confirmedSubmitted}
                    onClick={() => void handleStageChange(selectedApp, 'Applied')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium disabled:opacity-40"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark as Applied</span>
                  </button>
                </div>
              )}

              {/* Notes Editor */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Application &amp; Recruiter Notes
                </label>
                <textarea
                  rows={3}
                  defaultValue={selectedApp.notes || ''}
                  onBlur={(e) => {
                    if (user && selectedApp.id && e.target.value !== (selectedApp.notes || '')) {
                      void updateSubdoc<JobApplicationRecord>(user.uid, 'applications', selectedApp.id, {
                        notes: e.target.value,
                      });
                    }
                  }}
                  placeholder="Recruiter name, interview feedback, salary range discussed..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                />
              </div>

              {/* Timeline */}
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">Stage History</p>
                <div className="space-y-2">
                  {(selectedApp.timeline || []).map((entry, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0"
                    >
                      <span className="font-medium text-slate-800">
                        {entry.stage} {entry.note ? `— ${entry.note}` : ''}
                      </span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {new Date(entry.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Follow-Up Reminders */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Follow-up Reminders</h3>
            <CalendarClock className="w-4 h-4 text-slate-400" />
          </div>

          <form onSubmit={handleAddReminder} className="space-y-2.5">
            <input
              required
              value={reminderTitle}
              onChange={(e) => setReminderTitle(e.target.value)}
              placeholder="e.g. Follow up with HR on Java role"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
            />
            <input
              required
              type="date"
              value={reminderDate}
              onChange={(e) => setReminderDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Reminder</span>
            </button>
          </form>

          <div className="space-y-2 pt-2 border-t border-slate-100 max-h-64 overflow-y-auto">
            {reminders.length === 0 ? (
              <p className="text-xs text-slate-500">No reminders scheduled.</p>
            ) : (
              reminders.map((rem) => (
                <div
                  key={rem.id}
                  className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                >
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rem.completed}
                      onChange={(e) => {
                        if (user && rem.id) {
                          void updateSubdoc<ReminderRecord>(user.uid, 'reminders', rem.id, {
                            completed: e.target.checked,
                          });
                        }
                      }}
                      className="mt-0.5 accent-blue-600"
                    />
                    <div>
                      <p className={rem.completed ? 'line-through text-slate-400' : 'text-slate-800'}>
                        {rem.title}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                        {new Date(rem.dueAt).toLocaleDateString()}
                      </p>
                    </div>
                  </label>
                  {user && rem.id && (
                    <button
                      type="button"
                      onClick={() => void deleteSubdoc(user.uid, 'reminders', rem.id!)}
                      className="text-slate-400 hover:text-rose-600"
                      aria-label="Delete reminder"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
