import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { Briefcase, Activity, CheckCircle, Clock, XSquare, MessageSquare, Terminal, ChevronRight, Play, RefreshCcw } from 'lucide-react';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [logs, setLogs] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [runningAgent, setRunningAgent] = useState(false);

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchLogsAndAlerts, 5000); // Poll logs/alerts every 5s
    return () => clearInterval(interval);
  }, []);

  const fetchDashboardData = async () => {
    try {
      const resStats = await axios.get('/api/dashboard/stats');
      setStats(resStats.data);
      const resLogs = await axios.get('/api/dashboard/logs');
      setLogs(resLogs.data);
      const resAlerts = await axios.get('/api/dashboard/alerts');
      setAlerts(resAlerts.data);
    } catch (err) {
      console.error('Error loading dashboard indicators:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchLogsAndAlerts = async () => {
    try {
      const resLogs = await axios.get('/api/dashboard/logs');
      setLogs(resLogs.data);
    } catch (e) {
      console.warn(e);
    }
  };

  const runJobMatchingAgentCycle = async () => {
    setRunningAgent(true);
    try {
      // Trigger a clean multi-agent execution pipeline
      await axios.post('/api/jobs/scrape', {
        keywords: 'Java Full Stack Developer',
        location: 'Hyderabad',
      });
      await axios.post('/api/jobs/match-all');
      await fetchDashboardData();
    } catch (e) {
      console.error(e);
    } finally {
      setRunningAgent(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-500 border-t-transparent" />
        <p className="text-sm font-mono text-slate-400">Synchronizing Local AI Memory Context...</p>
      </div>
    );
  }

  const cards = [
    { label: 'Total Applications', count: stats?.totalApplications, icon: Briefcase, color: 'text-[#141414]', bg: 'bg-[#ECEBE9]', border: 'border-[#141414]' },
    { label: 'Interviews Scheduled', count: stats?.interviews, icon: MessageSquare, color: 'text-blue-800', bg: 'bg-[#ECEBE9]', border: 'border-[#141414]' },
    { label: 'Assessment Tasks', count: stats?.assessment, icon: Activity, color: 'text-[#141414]', bg: 'bg-[#ECEBE9]', border: 'border-[#141414]' },
    { label: 'Active Applies', count: stats?.applied, icon: CheckCircle, color: 'text-emerald-700', bg: 'bg-[#ECEBE9]', border: 'border-[#141414]' },
    { label: 'Declined Profiles', count: stats?.rejected, icon: XSquare, color: 'text-red-700', bg: 'bg-[#ECEBE9]', border: 'border-[#141414]' },
    { label: 'Awaiting Reviews', count: stats?.pending, icon: Clock, color: 'text-[#141414]', bg: 'bg-[#ECEBE9]', border: 'border-[#141414]' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      
      {/* Header and Quick Run triggers */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b-2 border-[#141414] pb-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight uppercase italic font-serif text-[#141414]">System Control Panel</h2>
          <p className="text-[#141414]/70 text-xs font-mono tracking-widest mt-1 uppercase">
            LOCAL_INSTANCE: OLLAMA_LLM_L3_8B // JAVA_21_RUNTIME
          </p>
        </div>

        <button
          onClick={runJobMatchingAgentCycle}
          disabled={runningAgent}
          className="flex items-center gap-2 px-5 py-3 border-2 border-[#141414] bg-[#141414] hover:bg-transparent text-[#E4E3E0] hover:text-[#141414] font-mono font-bold text-xs uppercase tracking-tight transition-all cursor-pointer disabled:opacity-50"
        >
          {runningAgent ? (
            <>
              <RefreshCcw className="h-4 w-4 animate-spin" />
              Agent Crawl Active...
            </>
          ) : (
            <>
              <Play className="h-4 w-4 stroke-[2.5]" />
              Run Auto Match Crawlers
            </>
          )}
        </button>
      </div>

      {/* Numerical Stats Dashboard */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {cards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div key={idx} className={`border-2 ${card.border} ${card.bg} p-5 flex flex-col justify-between transition-transform`}>
              <div className="flex items-center justify-between pb-4">
                <span className="font-serif italic text-xs text-[#141414]/70">{card.label}</span>
                <div className={`${card.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="text-4xl font-mono tracking-tighter text-[#141414]">{card.count || 0}</p>
            </div>
          );
        })}
      </div>

      {/* Analytics and Data Representation area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Weekly Trend Recharts Graph */}
        <div className="lg:col-span-2 border-2 border-[#141414] bg-[#ECEBE9] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-[#141414] text-xs font-mono uppercase tracking-wider">Crawl & Application Trends</h3>
            <span className="text-[9px] font-mono text-[#E4E3E0] bg-[#141414] px-2 py-1 uppercase font-bold">Weekly Tracking</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats?.trend || []}>
                <defs>
                  <linearGradient id="appliedColor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#141414" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#141414" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="interviewColor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1e40af" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#1e40af" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#141414" opacity={0.15} />
                <XAxis dataKey="name" stroke="#141414" strokeWidth={1} fontSize={10} tickLine={false} />
                <YAxis stroke="#141414" strokeWidth={1} fontSize={10} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#ECEBE9', borderColor: '#141414', border: '2px solid #141414', color: '#141414' }} />
                <Area type="monotone" dataKey="Applied" stroke="#141414" strokeWidth={2.5} fillOpacity={1} fill="url(#appliedColor)" />
                <Area type="monotone" dataKey="Interviews" stroke="#1e40af" strokeWidth={2} fillOpacity={1} fill="url(#interviewColor)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ATS Score Distributions */}
        <div className="border-2 border-[#141414] bg-[#ECEBE9] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-[#141414] text-xs font-mono uppercase tracking-wider">JD Semantic Match Bands</h3>
            <span className="text-[9px] font-mono text-[#E4E3E0] bg-[#141414] px-2 py-1 uppercase font-bold">Scraped Matches</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats?.scoreDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#141414" opacity={0.15} />
                <XAxis dataKey="score" stroke="#141414" strokeWidth={1} fontSize={10} tickLine={false} />
                <YAxis stroke="#141414" strokeWidth={1} fontSize={10} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#ECEBE9', borderColor: '#141414', border: '2px solid #141414', color: '#141414' }} />
                <Bar dataKey="jobs" fill="#141414" radius={[0, 0, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Real-time multi-agent activity terminal */}
        <div className="lg:col-span-2 border-2 border-[#141414] bg-[#141414] overflow-hidden flex flex-col h-80">
          <div className="border-b-2 border-[#141414] px-5 py-4 bg-[#ECEBE9] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[#141414]" />
              <span className="font-mono text-xs font-bold uppercase tracking-tight text-[#141414]">Terminal - Orchestrator Consolidation logs</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-none bg-emerald-500 animate-pulse" />
              <span className="text-[9px] text-[#141414] font-mono font-bold uppercase">LIVE FEED</span>
            </div>
          </div>
          <div className="p-5 overflow-auto flex-1 font-mono text-[11px] space-y-2.5 bg-[#1A1A1A] text-[#00FF41] leading-relaxed">
            {logs.length === 0 ? (
              <p className="text-slate-600 italic">No agent log coordinates compiled yet in current turn.</p>
            ) : (
              logs.map((logItem, index) => (
                <div key={index} className="flex items-start gap-3 border-l border-slate-800 pl-3 transition-colors">
                  <span className="text-slate-500 shrink-0">{logItem.timestamp}</span>
                  <span className="text-slate-400 shrink-0">[{index === 0 ? 'ACTIVE_RUN' : 'INFO'}]</span>
                  <p className="text-[#00FF41] break-words">{logItem.message}</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Dynamic Email Alerts & Notifications feed */}
        <div className="border-2 border-[#141414] bg-[#ECEBE9] p-6 flex flex-col h-80">
          <div className="flex items-center justify-between pb-4 border-b border-[#141414] shrink-0">
            <h3 className="font-bold text-[#141414] text-xs font-mono uppercase tracking-wider">Active Recruiter Mailbox</h3>
            <span className="text-[9px] font-bold font-mono text-[#E4E3E0] bg-red-700 px-2 py-0.5">UNREAD</span>
          </div>
          <div className="overflow-auto flex-block flex-1 py-4 space-y-3">
            {alerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 h-full text-center">
                <p className="text-xs text-[#141414]/60 font-mono italic">No recruiter follow-ups found on active IMAP scanner.</p>
              </div>
            ) : (
              alerts.map((alertItem, idx) => (
                <div key={idx} className="border border-[#141414] bg-[#E4E3E0] p-4 space-y-2 hover:bg-[#141414] hover:text-[#E4E3E0] transition-colors group cursor-pointer text-[#141414] transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-[#141414]/70 group-hover:text-[#E4E3E0]/70 truncate max-w-[150px]">{alertItem.sender}</span>
                    <span className="text-[9px] font-bold font-mono text-[#141414] bg-[#D4D3D0] group-hover:bg-[#ECEBE9] group-hover:text-[#141414] px-2 py-0.5 border border-[#141414] transition-colors">
                      {alertItem.category}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold leading-tight line-clamp-1 group-hover:text-white">{alertItem.subject}</h4>
                  <p className="text-[11px] text-[#141414]/70 group-hover:text-[#E4E3E0]/80 line-clamp-2 leading-relaxed">
                    {alertItem.summary}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
