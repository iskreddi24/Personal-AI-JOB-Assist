import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { AppShell } from './components/AppShell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { AssistantPage } from './pages/AssistantPage';
import { DiscoverJobsPage } from './pages/DiscoverJobsPage';
import { JobMatchesPage } from './pages/JobMatchesPage';
import { ResumeStudioPage } from './pages/ResumeStudioPage';
import { ApplicationsPage } from './pages/ApplicationsPage';
import { InterviewPrepPage } from './pages/InterviewPrepPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { CommunicationsPage } from './pages/CommunicationsPage';
import { AutomationPage } from './pages/AutomationPage';
import { CareerProfilePage } from './pages/CareerProfilePage';
import { SettingsPage } from './pages/SettingsPage';

const ProtectedWorkspace: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-sm text-slate-500">
        Verifying private workspace session...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <WorkspaceProvider>
      <AppShell>
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/discover" element={<DiscoverJobsPage />} />
          <Route path="/matches" element={<JobMatchesPage />} />
          <Route path="/resumes" element={<ResumeStudioPage />} />
          <Route path="/applications" element={<ApplicationsPage />} />
          <Route path="/interview-prep" element={<InterviewPrepPage />} />
          <Route path="/companies" element={<CompaniesPage />} />
          <Route path="/communications" element={<CommunicationsPage />} />
          <Route path="/automation" element={<AutomationPage />} />
          <Route path="/profile" element={<CareerProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AppShell>
    </WorkspaceProvider>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <ProtectedWorkspace />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
