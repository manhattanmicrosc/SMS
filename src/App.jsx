import React from 'react';
import { AppProvider, useApp } from './context/AppContext.jsx';
import { AuthScreen } from './components/AuthScreen.jsx';
import { FacultyDashboard } from './dashboards/FacultyDashboard.jsx';
import { TeacherDashboard } from './dashboards/TeacherDashboard.jsx';
import { AdminDashboard } from './dashboards/AdminDashboard.jsx';
import { SuperAdminDashboard } from './dashboards/SuperAdminDashboard.jsx';

function ToastBanner() {
  const { toast, clearToast } = useApp();
  if (!toast) return null;
  const isError = toast.type === 'error';
  return (
    <div className="fixed bottom-5 end-5 z-[60] no-print">
      <button
        type="button"
        onClick={clearToast}
        className={`rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg transition-colors ${
          isError
            ? 'border-red-300 bg-red-900 text-white'
            : 'border-emerald-300 bg-academy-950 text-white'
        }`}
      >
        {toast.message}
      </button>
    </div>
  );
}

function Router() {
  const { user, statusLoading, t } = useApp();

  if (statusLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f7f8] text-sm text-slate-600">
        {t('loading')}
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  switch (user.role) {
    case 'super_admin':
      return <SuperAdminDashboard />;
    case 'admin':
      return <AdminDashboard />;
    case 'faculty':
      return <FacultyDashboard />;
    case 'teacher':
      return <TeacherDashboard />;
    default:
      return <AuthScreen />;
  }
}

export default function App() {
  return (
    <AppProvider>
      <Router />
      <ToastBanner />
    </AppProvider>
  );
}
