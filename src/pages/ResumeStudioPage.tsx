import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Upload,
  FileText,
  Sparkles,
  Download,
  CheckCircle2,
  Trash2,
  Loader2,
  Save,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  createSubdoc,
  deleteSubdoc,
  logAuditEvent,
  setActiveResume,
  updateSubdoc,
} from '../lib/firestoreStore';
import {
  RESUME_TEMPLATES,
  type ResumeRecord,
  type ResumeTemplate,
  type TailoredResumeRecord,
} from '../types/career';

export const ResumeStudioPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialJobId = searchParams.get('jobId') || '';

  const { user, apiFetch } = useAuth();
  const {
    profile,
    skills,
    experiences,
    projects,
    education,
    certifications,
    resumes,
    tailoredResumes,
    jobs,
    showToast,
  } = useWorkspace();

  const [versionLabel, setVersionLabel] = useState('Full Stack Resume');
  const [uploading, setUploading] = useState(false);

  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [selectedTemplate, setSelectedTemplate] = useState<ResumeTemplate>('Modern Professional');
  const [generatingTailored, setGeneratingTailored] = useState(false);

  const [activeTailored, setActiveTailored] = useState<TailoredResumeRecord | null>(null);
  const [editSummary, setEditSummary] = useState('');
  const [editSkillsText, setEditSkillsText] = useState('');
  const [exportingType, setExportingType] = useState<'pdf' | 'docx' | null>(null);

  useEffect(() => {
    if (initialJobId) setSelectedJobId(initialJobId);
  }, [initialJobId]);

  useEffect(() => {
    if (!activeTailored && tailoredResumes.length > 0) {
      const first = tailoredResumes[0];
      setActiveTailored(first);
      setEditSummary(first.summary || '');
      setEditSkillsText((first.skills || []).join(', '));
    }
  }, [tailoredResumes, activeTailored]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);

      const parsed = await apiFetch<any>('/api/resumes/parse', {
        method: 'POST',
        body: fd,
      });

      const id = await createSubdoc<ResumeRecord>(user.uid, 'resumes', {
        versionLabel: versionLabel.trim() || file.name,
        fileName: parsed.fileName,
        mimeType: parsed.mimeType,
        fileSize: parsed.fileSize,
        rawText: parsed.rawText,
        extractedSkills: parsed.extractedSkills || [],
        extractedExperience: parsed.extractedExperience || [],
        extractedProjects: parsed.extractedProjects || [],
        extractedEducation: parsed.extractedEducation || [],
        extractedCertifications: parsed.extractedCertifications || [],
        atsReadiness: parsed.atsReadiness,
        isActive: resumes.length === 0,
        embedding: parsed.embedding,
      });

      await logAuditEvent(user.uid, 'UPLOAD_RESUME', 'resume', id, parsed.fileName);
      showToast('success', `Parsed and saved "${file.name}" (${parsed.extractedSkills?.length || 0} skills detected).`);
    } catch (err: any) {
      showToast('error', err?.message || 'Resume upload/parse failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleGenerateTailored = async () => {
    if (!user) return;
    const job = jobs.find((j) => j.id === selectedJobId) || jobs[0];
    if (!job || !job.id) {
      showToast('error', 'Select or discover a target job first before tailoring a resume.');
      return;
    }

    const activeResume = resumes.find((r) => r.isActive) || resumes[0] || null;
    setGeneratingTailored(true);
    try {
      const tailored = await apiFetch<Omit<TailoredResumeRecord, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>>(
        '/api/resumes/tailor',
        {
          method: 'POST',
          body: JSON.stringify({
            template: selectedTemplate,
            job,
            bundle: {
              profile,
              skills,
              experiences,
              projects,
              education,
              certifications,
              activeResume,
            },
          }),
        }
      );

      const payload: Omit<TailoredResumeRecord, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'> = {
        ...tailored,
        jobId: job.id,
        sourceResumeId: activeResume?.id,
        template: selectedTemplate,
      };
      const newId = await createSubdoc<TailoredResumeRecord>(user.uid, 'tailoredResumes', payload);
      const saved: TailoredResumeRecord = { ...payload, id: newId, ownerUid: user.uid };
      setActiveTailored(saved);
      setEditSummary(saved.summary || '');
      setEditSkillsText((saved.skills || []).join(', '));
      await logAuditEvent(user.uid, 'GENERATE_TAILORED_RESUME', 'tailoredResume', newId, job.title);
      showToast('success', `Generated truthful tailored resume for ${job.title} at ${job.company}.`);
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to generate tailored resume.');
    } finally {
      setGeneratingTailored(false);
    }
  };

  const handleSaveTailoredEdits = async () => {
    if (!user || !activeTailored?.id) return;
    const updatedSkills = editSkillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    await updateSubdoc<TailoredResumeRecord>(user.uid, 'tailoredResumes', activeTailored.id, {
      summary: editSummary,
      skills: updatedSkills,
    });
    setActiveTailored({ ...activeTailored, summary: editSummary, skills: updatedSkills });
    showToast('success', 'Saved edits to tailored resume.');
  };

  const handleExport = async (format: 'pdf' | 'docx') => {
    if (!activeTailored) return;
    setExportingType(format);
    try {
      const mergedResume: TailoredResumeRecord = {
        ...activeTailored,
        summary: editSummary,
        skills: editSkillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const blob = await apiFetch<Blob>(`/api/resumes/export/${format}`, {
        method: 'POST',
        body: JSON.stringify({ resume: mergedResume, profile }),
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(mergedResume.title || 'tailored_resume').replace(/[^a-z0-9-_]+/gi, '_')}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      showToast('error', err?.message || `Failed to export ${format.toUpperCase()}.`);
    } finally {
      setExportingType(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Multi-Version Upload + Uploaded Resumes List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-1">Upload Base Resume (PDF / DOCX)</h2>
          <p className="text-xs text-slate-500 mb-4">
            Store specialized versions (Java Backend, React Frontend, Full Stack) and mark one active.
          </p>

          <label className="block text-xs font-medium text-slate-700 mb-1">Version Label</label>
          <input
            type="text"
            value={versionLabel}
            onChange={(e) => setVersionLabel(e.target.value)}
            placeholder="e.g. Java Full Stack Resume"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm mb-3"
          />

          <label className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-xl p-6 cursor-pointer hover:bg-slate-50 transition-colors">
            {uploading ? (
              <Loader2 className="w-6 h-6 text-blue-600 animate-spin mb-2" />
            ) : (
              <Upload className="w-6 h-6 text-slate-400 mb-2" />
            )}
            <span className="text-xs font-medium text-slate-700">
              {uploading ? 'Extracting text & ATS readiness...' : 'Choose PDF or DOCX (max 10 MB)'}
            </span>
            <input
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Saved Resume Versions ({resumes.length})
          </h3>
          {resumes.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
              No resumes uploaded yet. Upload your PDF or DOCX resume to extract skills and run ATS
              readiness checks.
            </div>
          ) : (
            <div className="space-y-3">
              {resumes.map((res) => (
                <div
                  key={res.id}
                  className={`p-4 rounded-xl border ${
                    res.isActive ? 'border-blue-300 bg-blue-50/40' : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-blue-600" />
                        <p className="text-sm font-semibold text-slate-900">{res.versionLabel}</p>
                        {res.isActive && (
                          <span className="text-[11px] font-medium text-blue-700">· Active</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {res.fileName} · {res.extractedSkills?.length || 0} skills parsed
                        {res.atsReadiness
                          ? ` · Structural ATS Readiness: ${res.atsReadiness.overallReadinessPercent}%`
                          : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!res.isActive && res.id && user && (
                        <button
                          type="button"
                          onClick={() => void setActiveResume(user.uid, res.id!)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Set Active
                        </button>
                      )}
                      {res.id && user && (
                        <button
                          type="button"
                          onClick={() => void deleteSubdoc(user.uid, 'resumes', res.id!)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600"
                          aria-label="Delete resume"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {res.atsReadiness && (
                    <p className="text-[11px] text-slate-500 mt-2">
                      {res.atsReadiness.formattingNotes.join(' ')} ({res.atsReadiness.disclaimer})
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Truthful Tailored Resume Builder */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Truthful Tailored Resume Studio
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Reorganizes and reframes your verified experience &amp; projects without inventing claims.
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

            <select
              value={selectedTemplate}
              onChange={(e) => setSelectedTemplate(e.target.value as ResumeTemplate)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
            >
              {RESUME_TEMPLATES.map((tpl) => (
                <option key={tpl} value={tpl}>
                  {tpl}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void handleGenerateTailored()}
              disabled={generatingTailored || jobs.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 text-white text-xs font-medium hover:bg-violet-700 disabled:opacity-50"
            >
              {generatingTailored ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{generatingTailored ? 'Tailoring...' : 'Generate Tailored Resume'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Saved Tailored Resumes List */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Tailored Versions ({tailoredResumes.length})
            </p>
            {tailoredResumes.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                Generate your first job-specific resume using the controls above.
              </p>
            ) : (
              tailoredResumes.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => {
                    setActiveTailored(tr);
                    setEditSummary(tr.summary || '');
                    setEditSkillsText((tr.skills || []).join(', '));
                  }}
                  className={`w-full text-left p-3 rounded-lg border text-xs transition-colors ${
                    activeTailored?.id === tr.id
                      ? 'border-blue-300 bg-blue-50 text-blue-900 font-medium'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <p className="truncate">{tr.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{tr.template}</p>
                </button>
              ))
            )}
          </div>

          {/* Inline Editor + Diff Report + PDF/DOCX Export */}
          <div className="lg:col-span-3">
            {!activeTailored ? (
              <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                Select or generate a tailored resume to edit, inspect diffs, and download as PDF or
                DOCX.
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{activeTailored.title}</h3>
                    <p className="text-xs text-slate-500">Template: {activeTailored.template}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSaveTailoredEdits()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Edits</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExport('pdf')}
                      disabled={exportingType === 'pdf'}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{exportingType === 'pdf' ? 'Exporting...' : 'Download PDF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExport('docx')}
                      disabled={exportingType === 'docx'}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{exportingType === 'docx' ? 'Exporting...' : 'Download DOCX'}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Professional Summary (Editable)
                  </label>
                  <textarea
                    rows={3}
                    value={editSummary}
                    onChange={(e) => setEditSummary(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tailored Skills Order (Comma-separated)
                  </label>
                  <input
                    type="text"
                    value={editSkillsText}
                    onChange={(e) => setEditSkillsText(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                  />
                </div>

                {/* Truthful Diff Report */}
                {activeTailored.diffReport && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <div>
                      <p className="font-semibold text-emerald-700 flex items-center gap-1.5 mb-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Matched JD Keywords
                      </p>
                      <p className="text-slate-700">
                        {activeTailored.diffReport.matchedKeywords?.join(', ') || 'None'}
                      </p>
                      <p className="font-semibold text-slate-800 mt-3 mb-1">Reframed Highlights</p>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                        {activeTailored.diffReport.descriptionChanges?.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="font-semibold text-amber-700 mb-1">
                        Missing Qualifications (Truthfully Excluded)
                      </p>
                      <p className="text-slate-700">
                        {activeTailored.diffReport.missingQualifications?.join(', ') ||
                          'No major missing qualifications'}
                      </p>
                      {activeTailored.diffReport.parsingWarnings?.length > 0 && (
                        <>
                          <p className="font-semibold text-slate-800 mt-3 mb-1">Honest Warnings</p>
                          <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                            {activeTailored.diffReport.parsingWarnings.map((w, i) => (
                              <li key={i}>{w}</li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
