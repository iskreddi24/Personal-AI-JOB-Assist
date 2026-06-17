import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Search, Compass, ShieldAlert, Award, FileSpreadsheet, Eye, Mail, Users, CheckCircle, RefreshCw } from 'lucide-react';

export default function JobSearch() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtering, setFiltering] = useState({ keywords: 'Java Full Stack Developer', location: 'Hyderabad' });
  const [selectedJob, setSelectedJob] = useState(null);
  const [drawerData, setDrawerData] = useState({ coverLetter: '', coldEmail: '', outreach: '', loading: false });
  const [matchingAll, setMatchingAll] = useState(false);
  const [applyState, setApplyState] = useState({ applying: false, confirmRequired: false, appId: null });

  useEffect(() => {
    fetchJobs();
  }, []);

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const response = await axios.get('/api/jobs');
      setJobs(response.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const triggerRealScraper = async () => {
    setLoading(true);
    try {
      const response = await axios.post('/api/jobs/scrape', filtering);
      setJobs(response.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const matchAllSemanticScores = async () => {
    setMatchingAll(true);
    try {
      const response = await axios.post('/api/jobs/match-all');
      setJobs(response.data);
    } catch (e) {
      console.error(e);
    } finally {
      setMatchingAll(false);
    }
  };

  const loadSidebarGenerations = async (job) => {
    setSelectedJob(job);
    setDrawerData({ coverLetter: '', coldEmail: '', outreach: '', loading: true });

    try {
      const resCL = await axios.get(`/api/jobs/${job.id}/cover-letter`);
      const resEmail = await axios.get(`/api/jobs/${job.id}/cold-email`);
      const resOutreach = await axios.get(`/api/jobs/${job.id}/hr-outreach`);

      setDrawerData({
        coverLetter: resCL.data.coverLetter,
        coldEmail: resEmail.data.coldEmail,
        outreach: resOutreach.data.outreach,
        loading: false,
      });
    } catch (e) {
      setDrawerData({ coverLetter: 'Error loading cover letter.', coldEmail: 'Error loading cold email.', outreach: 'Error details.', loading: false });
    }
  };

  const applyAutoFlow = async (job) => {
    setApplyState({ applying: true, confirmRequired: false, appId: null });
    try {
      const response = await axios.post('/api/applications/apply', { jobId: job.id });
      setApplyState({ applying: false, confirmRequired: true, appId: response.data.id });
      job.isApplied = true;
    } catch (e) {
      setApplyState({ applying: false, confirmRequired: false, appId: null });
    }
  };

  const approveSubmitAndApply = async () => {
    try {
      await axios.post('/api/applications/confirm-submit', { appId: applyState.appId });
      setApplyState({ applying: false, confirmRequired: false, appId: null });
      fetchJobs();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      
      {/* Title section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-[#141414] pb-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight uppercase italic font-serif text-[#141414]">Crawled Vacancies</h2>
          <p className="text-[#141414]/70 text-xs font-mono uppercase tracking-widest mt-1">
            Browse and match jobs extracted hourly by the Scraping Agent across portals.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={matchAllSemanticScores}
            disabled={matchingAll}
            className="flex items-center gap-1.5 px-4 py-2 border-2 border-[#141414] text-[#E4E3E0] bg-[#141414] hover:bg-transparent hover:text-[#141414] font-mono font-bold text-xs uppercase tracking-tight transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${matchingAll ? 'animate-spin' : ''}`} />
            Run Match score Checks
          </button>
        </div>
      </div>

      {/* Filter panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-2 border-[#141414] bg-[#ECEBE9] p-4 items-end">
        <div>
          <label className="block text-[10px] font-bold text-[#141414]/70 uppercase tracking-widest mb-1.5 font-mono">Search Keywords</label>
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#141414]/60" />
            <input
              type="text"
              className="w-full bg-white text-[#141414] pl-10 pr-4 py-2 border-2 border-[#141414] text-xs font-bold font-mono outline-none focus:bg-[#D4D3D0]"
              value={filtering.keywords}
              onChange={(e) => setFiltering({ ...filtering, keywords: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold text-[#141414]/70 uppercase tracking-widest mb-1.5 font-mono">Target Cities</label>
          <input
            type="text"
            className="w-full bg-white text-[#141414] px-4 py-2 border-2 border-[#141414] text-xs font-bold font-mono outline-none focus:bg-[#D4D3D0]"
            value={filtering.location}
            onChange={(e) => setFiltering({ ...filtering, location: e.target.value })}
          />
        </div>

        <button
          onClick={triggerRealScraper}
          className="w-full px-5 py-2.5 bg-[#141414] border-2 border-[#141414] text-[#E4E3E0] hover:bg-transparent hover:text-[#141414] font-bold text-xs uppercase tracking-widest transition-all font-mono cursor-pointer"
        >
          Scrape Portals Now
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Jobs Lists column */}
        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="text-center py-20 flex flex-col items-center justify-center gap-3">
              <div className="h-8 w-8 animate-spin border-4 border-[#141414] border-t-transparent" />
              <p className="text-xs text-[#141414] font-mono">Parsing Jobs Board selectors...</p>
            </div>
          ) : jobs.length === 0 ? (
            <div className="border border-[#141414] bg-[#ECEBE9] p-16 text-center flex flex-col items-center justify-center">
              <Compass className="h-9 w-9 text-[#141414]/50 mb-3" />
              <p className="text-sm font-bold text-[#141414] uppercase tracking-wider">No vacancies indexed</p>
              <button onClick={triggerRealScraper} className="mt-4 text-xs font-mono font-bold text-blue-800 hover:underline cursor-pointer">Scrape Board Targets</button>
            </div>
          ) : (
            jobs.map((job) => (
              <div 
                key={job.id} 
                onClick={() => loadSidebarGenerations(job)}
                className={`border-2 p-5 transition-all cursor-pointer relative overflow-hidden ${
                  selectedJob?.id === job.id 
                    ? 'border-[#141414] bg-[#D4D3D0]' 
                    : 'border-[#141414] bg-[#ECEBE9] hover:bg-[#D4D3D0]'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <h4 className="text-sm font-bold text-[#141414] uppercase tracking-tight font-mono">{job.title}</h4>
                      <span className="text-[9px] font-bold font-mono text-[#E4E3E0] bg-[#141414] px-2 py-0.5 border border-[#141414]">
                        {job.source}
                      </span>
                    </div>
                    <p className="text-xs font-serif italic text-[#141414]/70">{job.company} • <span>{job.location}</span></p>
                  </div>

                  {job.matchScore > 0 ? (
                    <div className="flex flex-col items-end">
                      <span className="text-xs font-mono font-bold text-[#E4E3E0] bg-blue-800 px-2.5 py-1 border border-[#141414] leading-none">
                        {job.matchScore}%
                      </span>
                      <span className="text-[8px] text-[#141414]/60 uppercase tracking-widest font-bold mt-1">Match Core</span>
                    </div>
                  ) : (
                    <span className="text-[9px] text-[#141414]/60 font-mono italic">NOT_EVALUATED</span>
                  )}
                </div>

                <p className="text-xs text-[#141414]/80 line-clamp-2 mt-4 leading-relaxed font-mono">
                  {job.description}
                </p>

                <div className="flex items-center justify-between border-t border-[#141414]/30 pt-4 mt-4">
                  <span className="text-[10px] font-mono text-[#141414]/70 font-semibold">{job.experienceLevel} • Expected {job.minSalary ? `${job.minSalary/100000} LPA` : 'Competitive'}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-[#141414] font-bold hover:underline flex items-center gap-1 font-mono uppercase tracking-tight">
                      <Eye className="h-3 w-3" /> Inspect Details
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Selected Job Drawer Panel */}
        <div className="lg:col-span-1 border-2 border-[#141414] bg-[#ECEBE9] p-5 md:p-6 space-y-6 lg:sticky lg:top-24">
          {selectedJob ? (
            <div className="space-y-6">
              
              {/* Header */}
              <div className="border-b border-[#141414]/30 pb-4.5 space-y-1">
                <span className="text-[9px] font-bold font-mono text-[#E4E3E0] bg-[#141414] px-2 py-1 uppercase tracking-wider">{selectedJob.company}</span>
                <h3 className="font-bold text-[#141414] text-md tracking-tight leading-tight pt-2 uppercase font-serif italic">{selectedJob.title}</h3>
                <p className="text-[10px] text-[#141414]/60 font-mono">{selectedJob.location}</p>
              </div>

              {/* Cover Letter Gen tab */}
              <div className="space-y-4">
                
                {drawerData.loading ? (
                  <div className="text-center py-10 flex flex-col items-center justify-center gap-2">
                    <span className="h-5 w-5 animate-spin border-2 border-[#141414] border-t-transparent" />
                    <p className="text-[10px] text-[#141414]/70 font-mono">Tailoring letter documents...</p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    
                    {/* Outreach / Outreach Note suggestions */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-[#141414] flex items-center gap-1.5 uppercase tracking-wider font-mono">
                        <Users className="h-3.5 w-3.5 text-blue-800" />
                        Target HR Recruitment Contacts
                      </h4>
                      <div className="bg-white text-[11px] font-medium p-4 border border-[#141414] leading-relaxed text-[#141414]/80 whitespace-pre-line font-mono max-h-36 overflow-auto">
                        {drawerData.outreach}
                      </div>
                    </div>

                    {/* Quick copy cold email outreach */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-[#141414] flex items-center gap-1.5 uppercase tracking-wider font-mono">
                        <Mail className="h-3.5 w-3.5 text-slate-700" />
                        Outreach Cold Email
                      </h4>
                      <div className="bg-white text-[11px] font-medium p-4 border border-[#141414] leading-relaxed text-[#141414] font-mono max-h-36 overflow-auto">
                        {drawerData.coldEmail}
                      </div>
                    </div>

                    {/* Easy Autoapply trigger action */}
                    <div className="border-t border-[#141414]/30 pt-5 space-y-4 font-semibold">
                      {applyState.confirmRequired ? (
                        <div className="bg-amber-500/5 p-4 border border-amber-500/25 space-y-3">
                          <div className="flex items-start gap-2">
                            <ShieldAlert className="h-4.5 w-4.5 text-amber-600 shrink-0 mt-0.5" />
                            <div>
                              <p className="text-xs font-bold text-[#141414] leading-tight font-mono uppercase">Automation Confirmed Hold!</p>
                              <p className="text-[10px] text-[#141414]/70 font-medium leading-relaxed mt-1 font-mono">Review the Playwright browser session now on your screen. Verify coordinates before submissions.</p>
                            </div>
                          </div>
                          <button
                            onClick={approveSubmitAndApply}
                            className="w-full text-[#E4E3E0] font-bold bg-[#141414] hover:bg-neutral-800 py-2 px-3 text-xs transition-colors shrink-none font-mono uppercase"
                          >
                            Approve and Submit Application
                          </button>
                        </div>
                      ) : selectedJob.isApplied ? (
                        <div className="flex items-center justify-center p-3 bg-white border border-emerald-600 gap-2 text-emerald-700 font-bold font-mono text-xs shrink-none">
                          <CheckCircle className="h-4 w-4 text-emerald-700" /> APPLICATION_REGISTERED
                        </div>
                      ) : (
                        <button
                          onClick={() => applyAutoFlow(selectedJob)}
                          className="w-full bg-[#141414] text-[#E4E3E0] font-bold py-3 px-4 hover:bg-transparent hover:text-[#141414] border-2 border-[#141414] transition-all text-xs font-mono uppercase tracking-widest flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Compass className="h-4 w-4 stroke-[2.5]" /> Auto-Apply with Playwright
                        </button>
                      )}
                    </div>

                  </div>
                )}

              </div>

            </div>
          ) : (
            <div className="text-center py-20 flex flex-col items-center justify-center text-[#141414]/60">
              <Compass className="h-8 w-8 text-[#141414]/40 mb-3" />
              <p className="text-sm font-bold uppercase tracking-wider font-mono">SELECT_JOB_LISTING</p>
              <p className="text-[11px] text-[#141414]/65 mt-1.5 max-w-[200px] leading-relaxed font-mono">Select any indexed card to generate custom outreach summaries, cover letters, and auto-submit hooks.</p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
