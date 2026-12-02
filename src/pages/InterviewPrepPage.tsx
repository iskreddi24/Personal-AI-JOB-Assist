import React, { useState } from 'react';
import { MessageSquareCode, Mic, MicOff, Send, Sparkles, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { createSubdoc, updateSubdoc } from '../lib/firestoreStore';
import type {
  InterviewQuestionItem,
  InterviewResponseItem,
  InterviewSessionRecord,
} from '../types/career';

export const InterviewPrepPage: React.FC = () => {
  const { user, apiFetch } = useAuth();
  const {
    profile,
    skills,
    experiences,
    projects,
    education,
    certifications,
    resumes,
    jobs,
    interviewSessions,
    showToast,
  } = useWorkspace();

  const [selectedJobId, setSelectedJobId] = useState('');
  const [generating, setGenerating] = useState(false);
  const [activeSession, setActiveSession] = useState<InterviewSessionRecord | null>(null);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [answerText, setAnswerText] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [listening, setListening] = useState(false);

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

  const handleStartSession = async () => {
    if (!user) return;
    const job = jobs.find((j) => j.id === selectedJobId) || jobs[0];
    if (!job) {
      showToast('error', 'Discover or import a job first to generate targeted interview prep.');
      return;
    }
    setGenerating(true);
    try {
      const res = await apiFetch<{ questions: InterviewQuestionItem[] }>('/api/interviews/generate', {
        method: 'POST',
        body: JSON.stringify({ bundle, job }),
      });

      const payload: Omit<InterviewSessionRecord, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'> = {
        jobId: job.id || job.sourceJobId,
        company: job.company,
        jobTitle: job.title,
        questions: res.questions,
        responses: [],
        status: 'in_progress',
      };

      const id = await createSubdoc<InterviewSessionRecord>(user.uid, 'interviews', payload);
      setActiveSession({ ...payload, id, ownerUid: user.uid });
      setActiveQuestionIdx(0);
      setAnswerText('');
      showToast('success', `Prepared ${res.questions.length} interview questions for ${job.title}.`);
    } catch (err: any) {
      showToast('error', err?.message || 'Could not generate interview questions.');
    } finally {
      setGenerating(false);
    }
  };

  const handleEvaluateAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeSession || !answerText.trim()) return;
    const question = activeSession.questions?.[activeQuestionIdx];
    const job = jobs.find((j) => j.id === activeSession.jobId) || {
      title: activeSession.jobTitle,
      company: activeSession.company,
      description: '',
    };
    if (!question) return;

    setEvaluating(true);
    try {
      const res = await apiFetch<{ evaluation: InterviewResponseItem }>('/api/interviews/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          bundle,
          job,
          question,
          userAnswer: answerText.trim(),
        }),
      });

      const updatedResponses = [...(activeSession.responses || []), res.evaluation];
      const avgScore = Math.round(
        updatedResponses.reduce(
          (acc, r) => acc + (r.technicalAccuracyScore + r.communicationScore) / 2,
          0
        ) / updatedResponses.length
      );

      if (activeSession.id) {
        await updateSubdoc<InterviewSessionRecord>(user.uid, 'interviews', activeSession.id, {
          responses: updatedResponses,
          readinessScore: avgScore,
          status:
            updatedResponses.length >= (activeSession.questions?.length || 0)
              ? 'completed'
              : 'in_progress',
        });
      }

      setActiveSession({
        ...activeSession,
        responses: updatedResponses,
        readinessScore: avgScore,
      });
      setAnswerText('');
    } catch (err: any) {
      showToast('error', err?.message || 'Answer evaluation failed.');
    } finally {
      setEvaluating(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('info', 'Browser voice dictation is unavailable here; type your answer below.');
      return;
    }
    if (listening) {
      setListening(false);
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    setListening(true);
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setAnswerText((prev) => `${prev} ${transcript}`.trim());
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const currentQuestion = activeSession?.questions?.[activeQuestionIdx];
  const latestEvalForCurrent = activeSession?.responses?.find(
    (r) => r.questionId === currentQuestion?.id
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Job-Specific Interview Simulator
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Practice technical, architecture, and HR questions grounded in your real projects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white max-w-xs"
          >
            <option value="">Select target job...</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} — {j.company}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void handleStartSession()}
            disabled={generating || jobs.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 text-white text-xs font-medium hover:bg-violet-700 disabled:opacity-50"
          >
            {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{generating ? 'Preparing...' : 'Start Mock Interview'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Past &amp; Active Sessions ({interviewSessions.length})
          </p>
          {interviewSessions.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No mock sessions started yet.</p>
          ) : (
            interviewSessions.map((sess) => (
              <button
                key={sess.id}
                type="button"
                onClick={() => {
                  setActiveSession(sess);
                  setActiveQuestionIdx(0);
                }}
                className={`w-full text-left p-3 rounded-lg border text-xs ${
                  activeSession?.id === sess.id
                    ? 'border-blue-300 bg-blue-50 text-blue-900 font-medium'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <p className="truncate">{sess.jobTitle}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {sess.company}
                  {typeof sess.readinessScore === 'number' ? ` · ${sess.readinessScore}%` : ''}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5">
          {!activeSession || !currentQuestion ? (
            <div className="py-16 text-center text-xs text-slate-500">
              <MessageSquareCode className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              Select a saved job above and click Start Mock Interview to practice.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <p className="text-xs font-medium text-violet-700 uppercase">
                    {currentQuestion.type} · {currentQuestion.topic}
                  </p>
                  <h3 className="text-base font-semibold text-slate-900 mt-1">
                    Q{activeQuestionIdx + 1}: {currentQuestion.question}
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  {(activeSession.questions || []).map((q, idx) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setActiveQuestionIdx(idx)}
                      className={`w-7 h-7 rounded-lg text-xs font-mono ${
                        idx === activeQuestionIdx
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleEvaluateAnswer} className="space-y-3">
                <textarea
                  rows={5}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Write or dictate your answer..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {listening ? <MicOff className="w-3.5 h-3.5 text-rose-600" /> : <Mic className="w-3.5 h-3.5" />}
                    <span>{listening ? 'Listening...' : 'Voice Input'}</span>
                  </button>
                  <button
                    type="submit"
                    disabled={evaluating || !answerText.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
                  >
                    {evaluating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>{evaluating ? 'Evaluating...' : 'Submit for AI Feedback'}</span>
                  </button>
                </div>
              </form>

              {latestEvalForCurrent && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                  <div className="flex items-center gap-6 font-mono">
                    <span>
                      Technical Accuracy:{' '}
                      <strong className="text-slate-900">
                        {latestEvalForCurrent.technicalAccuracyScore}%
                      </strong>
                    </span>
                    <span>
                      Communication:{' '}
                      <strong className="text-slate-900">
                        {latestEvalForCurrent.communicationScore}%
                      </strong>
                    </span>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800">Feedback</p>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">
                      {latestEvalForCurrent.feedback}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-emerald-700">Suggested Improved Answer</p>
                    <p className="text-slate-700 mt-0.5 leading-relaxed">
                      {latestEvalForCurrent.suggestedAnswer}
                    </p>
                  </div>
                  {latestEvalForCurrent.followUpQuestion && (
                    <div>
                      <p className="font-semibold text-violet-700">Likely Follow-Up Question</p>
                      <p className="text-slate-700 mt-0.5">{latestEvalForCurrent.followUpQuestion}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
