import React, { useState } from 'react';
import {
  Globe,
  KeyRound,
  LogOut,
  Menu,
  X,
  Info,
  MessageSquare,
  BookOpen,
  ShieldCheck,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { ChangePasswordModal } from './ChangePasswordModal.jsx';
import { ContactUsModal } from './contactus.jsx';

export function DashboardShell({ roleTitle, sidebarNav, children }) {
  const { lang, toggleLanguage, t, user, logout, schoolInfo, systemState } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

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
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 px-2.5 py-2 text-xs font-medium text-teal-100 transition hover:bg-white/10 hover:text-white"
              >
                <Info className="h-3.5 w-3.5 shrink-0" />
                <span>About Us</span>
              </button>
              <button
                type="button"
                onClick={() => setContactOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 px-2.5 py-2 text-xs font-medium text-teal-100 transition hover:bg-white/10 hover:text-white"
              >
                <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                <span>Contact Us</span>
              </button>
            </div>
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
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setAboutOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 px-2.5 py-2 text-xs font-medium text-teal-100 transition hover:bg-white/10 hover:text-white"
                >
                  <Info className="h-3.5 w-3.5 shrink-0" />
                  <span>About Us</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setContactOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 px-2.5 py-2 text-xs font-medium text-teal-100 transition hover:bg-white/10 hover:text-white"
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                  <span>Contact Us</span>
                </button>
              </div>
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
      <ContactUsModal open={contactOpen} onClose={() => setContactOpen(false)} />

      {/* Redesigned About Us Modal (Top Hero + 3-Column Feature Grid) */}
      {aboutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs no-print"
          onClick={() => setAboutOpen(false)}
        >
          <div
            dir="ltr"
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Centered Hero Banner */}
            <div className="relative bg-academy-950 px-6 py-7 text-center text-white">
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="absolute right-4 top-4 rounded-lg p-1.5 text-teal-200/80 transition hover:bg-white/10 hover:text-white"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>

              <img
                src={schoolInfo?.logo_url || '/src/assets/images/default_school_crest_1797661240180.jpg'}
                alt={t('brand')}
                className="mx-auto h-14 w-14 rounded-2xl bg-white object-contain p-1.5 shadow-md"
              />
              <h2 className="mt-3 text-xl font-bold tracking-tight">
                {schoolInfo?.school_name_en || 'Al-Qalam Academy SMS'}
              </h2>
              <p className="mt-1 font-urdu-script text-sm text-teal-200">
                {schoolInfo?.school_name_ur || 'القلم اکیڈمی ہائر سیکنڈری اسکول'}
              </p>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-teal-100/80">
                A unified bilingual academic platform built for effortless Urdu &amp; English
                administration, assessment authoring, and student records.
              </p>
            </div>

            {/* 3-Column Feature Highlights */}
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="inline-flex rounded-lg bg-academy-100 p-2 text-academy-900">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <h3 className="mt-3 text-xs font-bold text-slate-900">
                    Bilingual Exam Engine
                  </h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    Compose MCQs, short &amp; long papers with scientific notation and instant A4 print layout.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="inline-flex rounded-lg bg-emerald-100 p-2 text-emerald-800">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <h3 className="mt-3 text-xs font-bold text-slate-900">
                    Role-Based Portals
                  </h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    Dedicated workflows for Super Admin, Admin, Faculty Coordinator, and Teachers.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="inline-flex rounded-lg bg-amber-100 p-2 text-amber-800">
                    <Layers className="h-4 w-4" />
                  </div>
                  <h3 className="mt-3 text-xs font-bold text-slate-900">
                    Attendance &amp; Ledger
                  </h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    Track daily classroom roll-call and hierarchical class/section fee balances in real time.
                  </p>
                </div>
              </div>

              {/* Footer Bar with Direct Jump to Contact Us */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <span className="text-xs text-slate-400">
                  Version 1.0 · © {new Date().getFullYear()} Al-Qalam Academy
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAboutOpen(false);
                      setContactOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-academy-700 bg-academy-50 px-3.5 py-2 text-xs font-semibold text-academy-900 transition hover:bg-academy-100"
                  >
                    <span>Contact Us</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAboutOpen(false)}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardShell;

