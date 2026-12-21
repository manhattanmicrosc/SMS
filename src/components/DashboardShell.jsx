import React, { useState } from 'react';
import {
  Globe,
  KeyRound,
  LogOut,
  Menu,
  X,
  Info,
  Mail,
  Linkedin,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { ChangePasswordModal } from './ChangePasswordModal.jsx';

export function DashboardShell({ roleTitle, sidebarNav, children }) {
  const { lang, toggleLanguage, t, user, logout, schoolInfo, systemState } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const displayName = lang === 'ur' ? user?.full_name_ur || user?.full_name : user?.full_name;
  const roleLabel = t(`role_${user?.role || 'teacher'}`);

  return (
    <div className="min-h-screen bg-[#f6f7f8] text-slate-900 flex">
      {/* Desktop Role-Specific Navigation Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 bg-academy-950 text-slate-100 no-print">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <img
            src={schoolInfo?.logo_url || '/src/assets/images/default_school_crest_1797661240180.jpg'}
            alt={t('brand')}
            referrerPolicy="no-referrer"
            className="h-10 w-10 rounded-lg bg-white object-contain p-1 shrink-0"
          />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-white">{t('brand')}</div>
            <div className="truncate text-xs text-teal-200/80">{roleLabel}</div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">{sidebarNav(() => {})}</div>

        <div className="border-t border-white/10 p-4 space-y-2">
          <div className="text-xs text-teal-100/80 truncate">{displayName}</div>
          <div className="text-xs text-teal-200/60 font-ltr truncate">{user?.email}</div>
          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPwModalOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white transition hover:bg-white/15"
            >
              <KeyRound className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t('changePassword')}</span>
            </button>
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-teal-100 transition hover:bg-white/10 hover:text-white"
            >
              <Info className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">About / Contact Developer</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-50 flex w-72 max-w-[82vw] flex-col bg-academy-950 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <span className="text-sm font-semibold text-white">{t('brand')}</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">
              {sidebarNav(() => setMobileOpen(false))}
            </div>
            <div className="border-t border-white/10 p-4 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setPwModalOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white transition hover:bg-white/15"
              >
                <KeyRound className="h-3.5 w-3.5 shrink-0" />
                <span>{t('changePassword')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setAboutOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-teal-100 transition hover:bg-white/10 hover:text-white"
              >
                <Info className="h-3.5 w-3.5 shrink-0" />
                <span>About / Contact Developer</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Single-Row Top Header */}
        <header className="app-topbar sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 h-16 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-sm sm:text-base font-semibold text-slate-900 whitespace-nowrap">
              {roleTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {systemState.logins_blocked && user?.role === 'super_admin' && (
              <span className="hidden md:inline text-xs font-medium text-red-700 whitespace-nowrap shrink-0">
                {t('loginsCurrentlyBlocked')}
              </span>
            )}
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <Globe className="h-3.5 w-3.5 text-academy-700 shrink-0" />
              <span>{t('switchLang')}</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1440px] w-full mx-auto print-only-full">
          {children}
        </main>
      </div>

      <ChangePasswordModal open={pwModalOpen} onClose={() => setPwModalOpen(false)} />

      {/* About / Contact Developer Modal */}
      {aboutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs no-print"
          onClick={() => setAboutOpen(false)}
        >
          <div
            dir="ltr"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between bg-academy-950 px-6 py-5 text-white">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-teal-200">
                  <Info className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold leading-tight">
                    Al-Qalam Academy SMS
                  </h2>
                  <p className="text-xs text-teal-200/80">
                    Bilingual School Management System
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="rounded-lg p-1.5 text-teal-200/80 transition hover:bg-white/10 hover:text-white"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="space-y-4 p-6 text-sm text-slate-600">
              <p className="leading-relaxed">
                Designed and engineered for seamless bilingual (Urdu &amp; English)
                academic administration, attendance tracking, fee management, and
                automated examination paper generation.
              </p>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Developer Contact
                </div>

                <a
                  href="mailto:developer@alqalam.edu.pk"
                  className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 transition hover:border-academy-600 hover:text-academy-900"
                >
                  <Mail className="h-4 w-4 shrink-0 text-academy-700" />
                  <span className="truncate">developer@alqalam.edu.pk</span>
                </a>

                <a
                  href="https://linkedin.com"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 transition hover:border-academy-600 hover:text-academy-900"
                >
                  <Linkedin className="h-4 w-4 shrink-0 text-sky-700" />
                  <span className="truncate">Connect on LinkedIn</span>
                </a>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
              <span className="text-xs text-slate-400">Version 1.0</span>
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="rounded-lg bg-academy-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-academy-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardShell;

