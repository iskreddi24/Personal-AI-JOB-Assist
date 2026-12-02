import React from 'react';
import { ShieldCheck, Lock, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { signInWithGoogle, loading, authError } = useAuth();

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 shadow-xs">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">AI Job Application Agent</h1>
            <p className="text-xs text-slate-500">Private Single-Owner Career Assistant</p>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          Sign in with your verified Google account to unlock your private career workspace. The
          first verified account claims ownership and locks out all other accounts.
        </p>

        {authError && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors"
        >
          <span>{loading ? 'Verifying Account...' : 'Sign in with Google'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <div className="mt-6 pt-5 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-500">
          <Lock className="w-4 h-4 shrink-0 text-slate-400 mt-0.5" />
          <span>
            Firestore owner isolation enabled. Public sign-up is disabled and credentials never
            leave the server.
          </span>
        </div>
      </div>
    </div>
  );
};
