import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Bot,
  Search,
  Sparkles,
  FileText,
  Briefcase,
  MessageSquareCode,
  Building2,
  Mail,
  Clock,
  UserCheck,
  Settings,
  LogOut,
  Menu,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/assistant', label: 'AI Career Assistant', icon: Bot },
    ],
  },
  {
    label: 'Discovery & Fit',
    items: [
      { to: '/discover', label: 'Discover Jobs', icon: Search },
      { to: '/matches', label: 'Job Matches', icon: Sparkles },
      { to: '/companies', label: 'Companies', icon: Building2 },
    ],
  },
  {
    label: 'Applications & Prep',
    items: [
      { to: '/resumes', label: 'Resume Studio', icon: FileText },
      { to: '/applications', label: 'Applications', icon: Briefcase },
      { to: '/interview-prep', label: 'Interview Prep', icon: MessageSquareCode },
      { to: '/communications', label: 'Communications', icon: Mail },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/automation', label: 'Automation', icon: Clock },
      { to: '/profile', label: 'Career Profile', icon: UserCheck },
      { to: '/settings', label: 'Settings & Health', icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/assistant': 'AI Career Assistant',
  '/discover': 'Discover Jobs',
  '/matches': 'Job Matches',
  '/resumes': 'Resume Studio',
  '/applications': 'Applications',
  '/interview-prep': 'Interview Prep',
  '/companies': 'Company Intelligence',
  '/communications': 'Recruiter Communications',
  '/automation': 'Search Automation',
  '/profile': 'Career Profile',
  '/settings': 'Settings & Diagnostics',
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { runningDiscovery, triggerDiscoveryRun, toastMessage, clearToast } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const pageTitle = ROUTE_TITLES[location.pathname] || 'Career Workspace';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="px-5 h-16 flex items-center justify-between border-b border-slate-200">
        <div>
          <p className="text-sm font-semibold text-slate-900 tracking-tight">Career Orchestrator</p>
          <p className="text-xs text-slate-500">Private Owner Workspace</p>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-blue-50 text-blue-700'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-200 bg-slate-50/70">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {user?.displayName || 'Workspace Owner'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile sidebar drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Workspace</span>
                <span>/</span>
                <span className="text-slate-600 font-medium truncate">{pageTitle}</span>
              </div>
              <h1 className="text-base font-semibold text-slate-900 truncate">{pageTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void triggerDiscoveryRun('manual')}
              disabled={runningDiscovery}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${runningDiscovery ? 'animate-spin' : ''}`} />
              <span>{runningDiscovery ? 'Scanning Boards...' : 'Run Job Discovery'}</span>
            </button>
          </div>
        </header>

        {toastMessage && (
          <div className="px-4 sm:px-6 pt-4 max-w-[1440px] w-full mx-auto">
            <div
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm ${
                toastMessage.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : toastMessage.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-blue-50 border-blue-200 text-blue-800'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {toastMessage.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : toastMessage.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <Info className="w-4 h-4 shrink-0" />
                )}
                <span>{toastMessage.text}</span>
              </div>
              <button
                type="button"
                onClick={clearToast}
                className="p-1 rounded hover:bg-black/5"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
