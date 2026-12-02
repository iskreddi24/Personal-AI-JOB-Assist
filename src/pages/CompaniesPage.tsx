import React, { useState } from 'react';
import { Building2, Search, Globe, Trash2, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { createSubdoc, deleteSubdoc } from '../lib/firestoreStore';
import type { CompanyRecord } from '../types/career';

export const CompaniesPage: React.FC = () => {
  const { user, apiFetch } = useAuth();
  const { companies, jobs, showToast } = useWorkspace();

  const [companyName, setCompanyName] = useState('');
  const [website, setWebsite] = useState('');
  const [careersUrl, setCareersUrl] = useState('');
  const [researching, setResearching] = useState(false);

  const handleResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !companyName.trim() || researching) return;
    setResearching(true);
    try {
      const relatedJobs = jobs.filter(
        (j) => j.company.toLowerCase() === companyName.trim().toLowerCase()
      );
      const res = await apiFetch<{
        overview: string;
        techStack: string[];
        sources: string[];
        aiBriefing: string;
      }>('/api/companies/research', {
        method: 'POST',
        body: JSON.stringify({
          companyName: companyName.trim(),
          website: website.trim() || undefined,
          careersUrl: careersUrl.trim() || undefined,
          knownJobs: relatedJobs,
        }),
      });

      await createSubdoc<CompanyRecord>(user.uid, 'companies', {
        name: companyName.trim(),
        website: website.trim() || undefined,
        careersUrl: careersUrl.trim() || undefined,
        overview: res.overview,
        techStack: res.techStack,
        sources: res.sources,
        aiBriefing: res.aiBriefing,
        researchedAt: new Date().toISOString(),
      });

      setCompanyName('');
      setWebsite('');
      setCareersUrl('');
      showToast('success', `Saved company intelligence brief for ${companyName.trim()}.`);
    } catch (err: any) {
      showToast('error', err?.message || 'Company research failed.');
    } finally {
      setResearching(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleResearch} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Research Target Company</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Fetches verified data from the company&apos;s public website/careers page (SSRF-safe)
            plus saved job postings—never fabricating contacts or metrics.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            required
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Company Name (e.g. Razorpay)"
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <input
            type="url"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="Optional Website (https://...)"
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <input
            type="url"
            value={careersUrl}
            onChange={(e) => setCareersUrl(e.target.value)}
            placeholder="Optional Careers Page URL"
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={researching || !companyName.trim()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          {researching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          <span>{researching ? 'Researching...' : 'Build Company Brief'}</span>
        </button>
      </form>

      {companies.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-200 rounded-xl p-12 text-center">
          <Building2 className="w-6 h-6 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-700">No companies researched yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Add a company above to compile verified stack signals and interview prep notes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {companies.map((comp) => (
            <div key={comp.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">{comp.name}</h3>
                  {comp.website && (
                    <a
                      href={comp.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline mt-0.5"
                    >
                      <Globe className="w-3 h-3" />
                      <span>{comp.website}</span>
                    </a>
                  )}
                </div>
                {user && comp.id && (
                  <button
                    type="button"
                    onClick={() => void deleteSubdoc(user.uid, 'companies', comp.id!)}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600"
                    aria-label="Delete company brief"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700">Verified Overview</p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{comp.overview}</p>
              </div>

              {comp.techStack && comp.techStack.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-700">Evidenced Tech Stack</p>
                  <p className="text-xs text-slate-600 mt-1">{comp.techStack.join(', ')}</p>
                </div>
              )}

              {comp.aiBriefing && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-xs font-semibold text-violet-700">AI Prep Focus</p>
                  <p className="text-xs text-slate-700 mt-1 leading-relaxed">{comp.aiBriefing}</p>
                </div>
              )}

              <p className="text-[11px] text-slate-400">
                Sources: {comp.sources?.length ? comp.sources.join(' · ') : 'None'}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
