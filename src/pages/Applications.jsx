import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Calendar, CheckCircle2, ChevronRight, HelpCircle, GraduationCap, RefreshCw, XSquare, Bookmark } from 'lucide-react';

export default function Applications() {
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedApp, setSelectedApp] = useState(null);
  const [prepLoading, setPrepLoading] = useState(false);
  const [preparations, setPrepData] = useState('');

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    setLoading(true);
    try {
      const response = await axios.get('/api/applications');
      setApps(response.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (appId, newStatus) => {
    try {
      await axios.put(`/api/applications/${appId}/status`, { status: newStatus });
      fetchApplications();
      if (selectedApp?.id === appId) {
        setSelectedApp({ ...selectedApp, status: newStatus });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const prepareInterviewQuestions = async (app) => {
    setSelectedApp(app);
    setPrepLoading(true);
    setPrepData('');

    try {
      const response = await axios.get(`/api/jobs/${app.job.id}/interview-prep`);
      setPrepData(response.data.preparation);
    } catch (e) {
      setPrepData('Failed loading technical prep queries. Fallback template loaded.');
    } finally {
      setPrepLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      
      {/* Title */}
      <div className="border-b-2 border-[#141414] pb-6">
        <h2 className="text-3xl font-bold tracking-tight uppercase italic font-serif text-[#141414]">Application Tracker</h2>
        <p className="text-[#141414]/75 text-xs font-mono uppercase tracking-widest mt-1">
          Review applied rosters, calendar coordinates, and launch the Technical Interview Prep Agent.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Applications List Column */}
        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="text-center py-20 flex flex-col items-center justify-center gap-2">
              <span className="h-5 w-5 animate-spin border-2 border-[#141414] border-t-transparent" />
              <p className="text-xs text-[#141414] font-mono">Syncing SQLite history records...</p>
            </div>
          ) : apps.length === 0 ? (
            <div className="border-2 border-dashed border-[#141414] bg-[#ECEBE9] p-16 text-center flex flex-col items-center justify-center">
              <Calendar className="h-9 w-9 text-[#141414]/55 mb-3" />
              <p className="text-sm font-bold text-[#141414] uppercase tracking-wider">Applications Archive is empty</p>
              <p className="text-xs text-[#141414]/60 mt-1 max-w-xs font-mono">Run auto matcher crawls and hit Easy Apply to list logs here.</p>
            </div>
          ) : (
            apps.map((app) => (
              <div 
                key={app.id}
                className={`border-2 p-5 relative overflow-hidden transition-all ${
                  selectedApp?.id === app.id 
                    ? 'border-[#141414] bg-[#D4D3D0]' 
                    : 'border-[#141414] bg-[#ECEBE9] hover:bg-[#D4D3D0]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono font-bold text-[#141414]/60">{new Date(app.appliedAt).toLocaleDateString()}</span>
                    <h4 className="text-sm font-bold text-[#141414] tracking-tight uppercase leading-none font-mono">{app.job.company}</h4>
                    <p className="text-xs font-serif italic text-[#141414]/70">{app.job.title}</p>
                  </div>

                  {/* Status Toggle options */}
                  <div className="flex flex-wrap items-center gap-1 bg-white p-1 border border-[#141414]">
                    {['Applied', 'Assessment', 'Interview', 'Rejected', 'Offer'].map((status) => (
                      <button
                        key={status}
                        onClick={() => updateStatus(app.id, status)}
                        className={`px-2 py-1 text-[9px] font-bold uppercase transition-all cursor-pointer ${
                          app.status === status
                            ? 'bg-[#141414] text-[#E4E3E0] border border-[#141414] font-mono'
                            : 'text-[#141414]/50 hover:text-[#141414] font-mono'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#141414]/30 pt-4 mt-4">
                  <span className="text-[10px] text-[#141414]/60 font-mono">LOCATION: {app.job.location}</span>
                  <button
                    onClick={() => prepareInterviewQuestions(app)}
                    className="flex items-center gap-1.5 bg-[#141414] hover:bg-neutral-800 text-[#E4E3E0] py-1.5 px-3 border border-[#141414] text-[10px] font-bold font-mono uppercase transition-all cursor-pointer"
                  >
                    <GraduationCap className="h-3.5 w-3.5" />
                    Interview Prep Coach
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Selected Application Preparation Panel */}
        <div className="lg:col-span-1 border-2 border-[#141414] bg-[#ECEBE9] p-5 md:p-6 space-y-6 lg:sticky lg:top-24">
          {selectedApp ? (
            <div className="space-y-6">
              
              {/* Header */}
              <div className="border-b border-[#141414]/30 pb-4 space-y-1">
                <span className="text-[9px] font-bold font-mono text-[#E4E3E0] bg-[#141414] px-2 py-1 uppercase tracking-wider">{selectedApp.job.company}</span>
                <h3 className="font-bold text-[#141414] text-md tracking-tight pt-2 uppercase font-serif italic">{selectedApp.job.title} Coaching</h3>
              </div>

              {prepLoading ? (
                <div className="text-center py-12 flex flex-col items-center justify-center gap-2.5">
                  <span className="h-5 w-5 animate-spin border-2 border-[#141414] border-t-transparent" />
                  <p className="text-[10px] text-[#141414]/70 font-mono">Formulating mock scenarios...</p>
                </div>
              ) : preparations ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-1.5 text-[#141414] text-xs font-bold uppercase tracking-wider border-b border-[#141414] pb-2 font-mono">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                    <span>Prep Guide Output</span>
                  </div>
                  <div className="bg-white text-[11px] font-medium p-4 border border-[#141414] text-[#141414] leading-relaxed font-mono whitespace-pre-line max-h-96 overflow-auto scrollbar-thin">
                    {preparations}
                  </div>
                </div>
              ) : (
                <div className="text-center py-10">
                  <HelpCircle className="h-8 w-8 text-[#141414]/40 mx-auto mb-2" />
                  <p className="text-[11px] font-bold text-[#141414] uppercase font-mono">Launch interview coach</p>
                  <p className="text-[10px] text-[#141414]/65 max-w-[150px] mx-auto mt-1 leading-relaxed font-mono">Trigger questions compilation specifically curated for this JD.</p>
                </div>
              )}

            </div>
          ) : (
            <div className="text-center py-16 flex flex-col items-center justify-center text-[#141414]/65 font-mono">
              <Calendar className="h-8 w-8 text-[#141414]/40 mb-2" />
              <p className="text-xs font-bold uppercase tracking-wider text-[#141414]">No Option Selected</p>
              <p className="text-[11px] text-[#141414]/60 mt-2 max-w-[200px] leading-relaxed">Select an application card to trigger AI interviews, technical questions, and model response scenarios.</p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
