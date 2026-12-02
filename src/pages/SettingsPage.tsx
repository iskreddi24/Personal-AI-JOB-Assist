import React, { useEffect, useState } from 'react';
import { RefreshCw, CheckCircle2, AlertTriangle, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { saveOwnerProfile } from '../lib/firestoreStore';

interface HealthPayload {
  timestamp: string;
  serverStatus: string;
  firebaseConfigured: boolean;
  firebaseProjectId: string;
  gemini: { configured: boolean; reachable: boolean; error?: string };
  ollama: { baseUrl?: string; reachable: boolean; models?: string[]; error?: string };
  publicBoards: Array<{ name: string; reachable: boolean; statusCode?: number; note?: string }>;
  restrictedPortals: Array<{ name: string; status: string; note: string }>;
}

export const SettingsPage: React.FC = () => {
  const { user, apiFetch } = useAuth();
  const { profile, auditLogs, showToast } = useWorkspace();

  const [excludeBpo, setExcludeBpo] = useState(true);
  const [excludeTraining, setExcludeTraining] = useState(true);
  const [ollamaUrlInput, setOllamaUrlInput] = useState('');

  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setExcludeBpo(profile.excludeBpo ?? true);
    setExcludeTraining(profile.excludeTraining ?? true);
  }, [profile]);

  const runHealthDiagnostics = async () => {
    setCheckingHealth(true);
    try {
      const qs = ollamaUrlInput.trim()
        ? `?ollamaUrl=${encodeURIComponent(ollamaUrlInput.trim())}`
        : '';
      const res = await apiFetch<HealthPayload>(`/api/health/integrations${qs}`);
      setHealth(res);
    } catch (err: any) {
      showToast('error', err?.message || 'Integration diagnostics failed.');
    } finally {
      setCheckingHealth(false);
    }
  };

  useEffect(() => {
    if (user) void runHealthDiagnostics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Search Guardrails & Optional Ollama Endpoint */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Filtering &amp; AI Runtime Settings</h2>

          <label className="flex items-center gap-2.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={excludeBpo}
              onChange={(e) => setExcludeBpo(e.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />
            <span>Automatically exclude BPO, voice-process, telecaller, and support spam</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={excludeTraining}
              onChange={(e) => setExcludeTraining(e.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />
            <span>Exclude unpaid internships &amp; fee-based training-cum-placement listings</span>
          </label>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Optional Local Ollama URL (for local embeddings probe)
            </label>
            <input
              value={ollamaUrlInput}
              onChange={(e) => setOllamaUrlInput(e.target.value)}
              placeholder="http://localhost:11434"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (!user) return;
              void saveOwnerProfile(user.uid, { excludeBpo, excludeTraining });
              showToast('success', 'Saved filtering preferences.');
            }}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
          >
            Save Preferences
          </button>
        </div>

        {/* Live Integration Health Diagnostics */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Live Integration Health</h2>
            <button
              type="button"
              onClick={() => void runHealthDiagnostics()}
              disabled={checkingHealth}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
              <span>Re-check Live</span>
            </button>
          </div>

          {health && (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="font-medium text-slate-700">Firebase Firestore &amp; Auth</span>
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Connected ({health.firebaseProjectId})
                </span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="font-medium text-slate-700">Gemini AI &amp; Embeddings</span>
                {health.gemini.reachable ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {health.gemini.error || 'Unavailable'}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="font-medium text-slate-700">Optional Ollama Endpoint</span>
                <span className={health.ollama.reachable ? 'text-emerald-700' : 'text-slate-500'}>
                  {health.ollama.reachable
                    ? `Reachable (${health.ollama.models?.length || 0} models)`
                    : health.ollama.error || 'Not configured'}
                </span>
              </div>

              {health.publicBoards.map((b) => (
                <div
                  key={b.name}
                  className="flex items-center justify-between py-1.5 border-b border-slate-100"
                >
                  <span className="text-slate-700">{b.name}</span>
                  <span className={b.reachable ? 'text-emerald-700' : 'text-rose-700'}>
                    {b.reachable ? `HTTP ${b.statusCode}` : b.note || 'Unreachable'}
                  </span>
                </div>
              ))}

              {health.restrictedPortals.map((rp) => (
                <div
                  key={rp.name}
                  className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
                >
                  <span className="text-slate-700">{rp.name}</span>
                  <span className="text-amber-700">Blocked (Use Manual URL Import)</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Security & Audit Log Viewer */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <Shield className="w-4 h-4 text-slate-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            Workspace Security Audit Log ({auditLogs.length})
          </h3>
        </div>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500 py-6">No audit entries recorded yet.</p>
        ) : (
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Action</th>
                  <th className="py-2 px-3 font-medium">Resource</th>
                  <th className="py-2 pl-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.slice(0, 30).map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 font-mono font-medium text-slate-800">{log.action}</td>
                    <td className="py-2 px-3 text-slate-600">{log.resourceType}</td>
                    <td className="py-2 pl-3 text-slate-500 truncate max-w-md">{log.details || '—'}</td>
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
