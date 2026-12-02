import React, { useState } from 'react';
import { Mail, Copy, Sparkles, Send, RefreshCw, Trash2, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { createSubdoc, deleteSubdoc, logAuditEvent } from '../lib/firestoreStore';
import type {
  CommunicationChannel,
  CommunicationRecord,
  CommunicationTone,
  CoverLetterRecord,
} from '../types/career';

const OUTREACH_CHANNELS: Array<{ value: CommunicationChannel; label: string }> = [
  { value: 'linkedin_connect', label: 'LinkedIn Connection Note' },
  { value: 'linkedin_followup', label: 'LinkedIn Follow-up' },
  { value: 'email', label: 'Cold Recruiter Email' },
  { value: 'whatsapp', label: 'WhatsApp Message' },
  { value: 'hr_followup', label: 'HR Application Follow-up' },
  { value: 'interview_confirm', label: 'Interview Slot Confirmation' },
  { value: 'salary_discussion', label: 'Salary Expectation Reply' },
  { value: 'thank_you', label: 'Post-Interview Thank You' },
];

const TONES: CommunicationTone[] = ['Professional', 'Concise', 'Friendly', 'Formal'];

export const CommunicationsPage: React.FC = () => {
  const { user, gmailAccessToken, connectGmailOAuth, disconnectGmail, apiFetch } = useAuth();
  const {
    profile,
    skills,
    experiences,
    projects,
    education,
    certifications,
    resumes,
    jobs,
    coverLetters,
    communications,
    showToast,
  } = useWorkspace();

  const [selectedJobId, setSelectedJobId] = useState('');
  const [tone, setTone] = useState<CommunicationTone>('Professional');
  const [channel, setChannel] = useState<CommunicationChannel>('email');
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [customContext, setCustomContext] = useState('');

  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [generating, setGenerating] = useState(false);

  const [gmailMessages, setGmailMessages] = useState<
    Array<{ id: string; from: string; subject: string; date: string; snippet: string }>
  >([]);
  const [syncingGmail, setSyncingGmail] = useState(false);
  const [confirmGmailSend, setConfirmGmailSend] = useState(false);
  const [sendingGmail, setSendingGmail] = useState(false);

  const activeResume = resumes.find((r) => r.isActive) || resumes[0] || null;
  const bundle = {
    profile,
    skills,
    experiences,
    projects,
    education,
    certifications,
    activeResume,
  };

  const handleGenerateCoverLetter = async () => {
    if (!user) return;
    const job = jobs.find((j) => j.id === selectedJobId) || jobs[0];
    if (!job || !job.id) {
      showToast('error', 'Select a target job first to generate a cover letter.');
      return;
    }
    setGenerating(true);
    try {
      const res = await apiFetch<{ content: string }>('/api/communications/cover-letter', {
        method: 'POST',
        body: JSON.stringify({ bundle, job, tone }),
      });

      await createSubdoc<CoverLetterRecord>(user.uid, 'coverLetters', {
        jobId: job.id,
        company: job.company,
        jobTitle: job.title,
        tone,
        content: res.content,
      });

      setDraftSubject(`Application for ${job.title} — ${profile?.fullName || 'Candidate'}`);
      setDraftBody(res.content);
      showToast('success', `Generated and saved cover letter for ${job.company}.`);
    } catch (err: any) {
      showToast('error', err?.message || 'Cover letter generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateOutreach = async () => {
    if (!user) return;
    const job = jobs.find((j) => j.id === selectedJobId) || null;
    setGenerating(true);
    try {
      const res = await apiFetch<{ subject?: string; body: string }>(
        '/api/communications/message',
        {
          method: 'POST',
          body: JSON.stringify({
            bundle,
            channel,
            tone,
            job,
            recipientName: recipientName.trim() || undefined,
            customContext: customContext.trim() || undefined,
          }),
        }
      );

      setDraftSubject(res.subject || '');
      setDraftBody(res.body);

      await createSubdoc<CommunicationRecord>(user.uid, 'communications', {
        jobId: job?.id,
        channel,
        tone,
        recipient: recipientEmail.trim() || recipientName.trim() || undefined,
        subject: res.subject,
        body: res.body,
        status: 'draft',
      });
      showToast('success', 'Outreach draft created and saved.');
    } catch (err: any) {
      showToast('error', err?.message || 'Message generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSyncGmail = async () => {
    setSyncingGmail(true);
    try {
      const res = await apiFetch<{
        messages: Array<{ id: string; from: string; subject: string; date: string; snippet: string }>;
      }>('/api/gmail/sync', { method: 'POST' });
      setGmailMessages(res.messages || []);
      showToast('success', `Fetched ${res.messages?.length || 0} recent recruiter-related Gmail threads.`);
    } catch (err: any) {
      showToast('error', err?.message || 'Gmail sync failed.');
    } finally {
      setSyncingGmail(false);
    }
  };

  const handleSendViaGmail = async () => {
    if (!user || !confirmGmailSend || !recipientEmail.trim() || !draftBody.trim()) return;
    setSendingGmail(true);
    try {
      await apiFetch('/api/gmail/send', {
        method: 'POST',
        body: JSON.stringify({
          to: recipientEmail.trim(),
          subject: draftSubject.trim() || 'Job Application Follow-up',
          body: draftBody,
          approved: true,
        }),
      });
      await createSubdoc<CommunicationRecord>(user.uid, 'communications', {
        channel: 'email',
        tone,
        recipient: recipientEmail.trim(),
        subject: draftSubject.trim() || 'Job Application Follow-up',
        body: draftBody,
        status: 'approved_sent',
      });
      await logAuditEvent(user.uid, 'GMAIL_EMAIL_SENT', 'communication', undefined, recipientEmail.trim());
      setConfirmGmailSend(false);
      showToast('success', `Email sent cleanly to ${recipientEmail.trim()} via Gmail.`);
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to send email via Gmail.');
    } finally {
      setSendingGmail(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Generator Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Draft Communications &amp; Cover Letters</h2>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Target Job (Optional for outreach)</label>
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="">Select saved job...</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} — {j.company}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Channel / Template</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as CommunicationChannel)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs bg-white"
              >
                {OUTREACH_CHANNELS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tone</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as CommunicationTone)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs bg-white"
              >
                {TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <input
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            placeholder="Recruiter Name (leave blank if unknown)"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
          />
          <input
            type="email"
            value={recipientEmail}
            onChange={(e) => setRecipientEmail(e.target.value)}
            placeholder="Verified Recipient Email (optional)"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
          />
          <textarea
            rows={2}
            value={customContext}
            onChange={(e) => setCustomContext(e.target.value)}
            placeholder="Optional context (e.g. applied 5 days ago, available Tuesday 3 PM)"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void handleGenerateOutreach()}
              disabled={generating}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Draft Message</span>
            </button>
            <button
              type="button"
              onClick={() => void handleGenerateCoverLetter()}
              disabled={generating || jobs.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-violet-600 text-white text-xs font-medium hover:bg-violet-700 disabled:opacity-50"
            >
              <span>Cover Letter</span>
            </button>
          </div>
        </div>

        {/* Active Draft Editor + Optional Gmail Send */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Message / Letter Editor</h3>
            <button
              type="button"
              onClick={() => {
                if (!draftBody) return;
                void navigator.clipboard.writeText(
                  draftSubject ? `Subject: ${draftSubject}\n\n${draftBody}` : draftBody
                );
                showToast('success', 'Copied draft to clipboard.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </button>
          </div>

          <input
            value={draftSubject}
            onChange={(e) => setDraftSubject(e.target.value)}
            placeholder="Email subject (optional)"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <textarea
            rows={10}
            value={draftBody}
            onChange={(e) => setDraftBody(e.target.value)}
            placeholder="Generated cover letter or recruiter outreach message will appear here..."
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm leading-relaxed"
          />

          {/* Optional Gmail Send Confirmation Gate */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {!gmailAccessToken ? (
              <div className="flex items-center justify-between w-full gap-3">
                <p className="text-xs text-slate-600">
                  Gmail OAuth is optional. Connect your Google account with Gmail scopes to read
                  recruiter threads or send approved emails.
                </p>
                <button
                  type="button"
                  onClick={() => void connectGmailOAuth().catch((e) => showToast('error', e.message))}
                  className="shrink-0 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
                >
                  Connect Gmail
                </button>
              </div>
            ) : (
              <>
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={confirmGmailSend}
                    onChange={(e) => setConfirmGmailSend(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  <span>Confirm recipient ({recipientEmail || 'enter email'}) &amp; approve send</span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={disconnectGmail}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600"
                  >
                    Disconnect
                  </button>
                  <button
                    type="button"
                    disabled={!confirmGmailSend || !recipientEmail.trim() || !draftBody.trim() || sendingGmail}
                    onClick={() => void handleSendViaGmail()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium disabled:opacity-40"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingGmail ? 'Sending...' : 'Send via Gmail'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Gmail Recruiter Inbox Preview (when connected) + Saved History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-semibold text-slate-900">Gmail Recruiter Threads</h3>
            </div>
            {gmailAccessToken && (
              <button
                type="button"
                onClick={() => void handleSyncGmail()}
                disabled={syncingGmail}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingGmail ? 'animate-spin' : ''}`} />
                <span>Sync Inbox</span>
              </button>
            )}
          </div>
          {!gmailAccessToken ? (
            <p className="text-xs text-slate-500 py-6">
              Connect Gmail OAuth above to search real recruiter/interview emails from your inbox.
            </p>
          ) : gmailMessages.length === 0 ? (
            <p className="text-xs text-slate-500 py-6">
              Click Sync Inbox to load recent recruiter or interview threads.
            </p>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto">
              {gmailMessages.map((m) => (
                <div key={m.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <p className="font-semibold text-slate-900">{m.subject || '(No Subject)'}</p>
                  <p className="text-slate-500 mt-0.5">{m.from}</p>
                  <p className="text-slate-600 mt-1 line-clamp-2">{m.snippet}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Saved Drafts &amp; Cover Letters ({coverLetters.length + communications.length})
          </h3>
          <div className="space-y-2.5 max-h-72 overflow-y-auto">
            {coverLetters.map((cl) => (
              <div
                key={cl.id}
                onClick={() => {
                  setDraftSubject(`Cover Letter — ${cl.jobTitle} at ${cl.company}`);
                  setDraftBody(cl.content);
                }}
                className="p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer flex items-start justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    Cover Letter: {cl.jobTitle} ({cl.company})
                  </p>
                  <p className="text-slate-500 mt-0.5">Tone: {cl.tone}</p>
                </div>
                {user && cl.id && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void deleteSubdoc(user.uid, 'coverLetters', cl.id!);
                    }}
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Delete cover letter"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
            {communications.map((cm) => (
              <div
                key={cm.id}
                onClick={() => {
                  setDraftSubject(cm.subject || '');
                  setDraftBody(cm.body);
                }}
                className="p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer flex items-start justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {cm.channel} · {cm.status}
                  </p>
                  <p className="text-slate-500 mt-0.5 truncate max-w-md">{cm.body}</p>
                </div>
                {user && cm.id && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void deleteSubdoc(user.uid, 'communications', cm.id!);
                    }}
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Delete communication"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
