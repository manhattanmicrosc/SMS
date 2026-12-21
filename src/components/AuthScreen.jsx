import React, { useState } from 'react';
import { Globe, ShieldAlert, Lock, ArrowRight, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { api } from '../services/api.js';
import { ForgotPass } from './ForgotPass.jsx';

export function AuthScreen() {
  const { lang, dir, toggleLanguage, t, login, systemState, schoolInfo, showToast } = useApp();
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [fullNameUr, setFullNameUr] = useState('');
  const [phone, setPhone] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [requestedRole, setRequestedRole] = useState('teacher');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showForgotPass, setShowForgotPass] = useState(false);
if (showForgotPass) {
  return (
    <ForgotPass
      initialEmail={email}
      onBack={() => {
        setShowForgotPass(false);
        setError('');
        setSuccessMsg('');
      }}
    />
  );
}
  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await api.register({
        full_name: fullName.trim(),
        full_name_ur: fullNameUr.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        subject_specialty: specialty.trim(),
        role: requestedRole,
      });
      setSuccessMsg(res.message);
      showToast(res.message, 'success');
      setFullName('');
      setFullNameUr('');
      setEmail('');
      setPassword('');
      setPhone('');
      setSpecialty('');
      setMode('login');
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };


  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div className="min-h-screen bg-[#f6f7f8] grid lg:grid-cols-12">
      {/* Editorial Architectural Hero Column */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between overflow-hidden bg-academy-950 p-10 text-white">
        <img
          src="/src/assets/images/school_campus_hero_1797661240818.jpg"
          alt={t('brandFull')}
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-academy-950 via-academy-950/55 to-academy-950/35" />

        <div className="relative z-10 flex items-center gap-3.5">
          <img
            src={schoolInfo?.logo_url || '/src/assets/images/default_school_crest_1797661240180.jpg'}
            alt={t('brand')}
            referrerPolicy="no-referrer"
            className="h-12 w-12 rounded-xl bg-white object-contain p-1.5 shadow-sm"
          />
          <div>
            <div className="text-lg font-semibold text-white">{t('brand')}</div>
            <div className="text-xs text-teal-100/85">{t('systemSubtitle')}</div>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-4">
          <h2 className="text-3xl xl:text-4xl font-semibold text-white [text-wrap:balance]">
            {lang === 'ur' ? schoolInfo.school_name_ur : schoolInfo.school_name_en}
          </h2>
          <p className="text-sm xl:text-base text-slate-200/95">
            {lang === 'ur' ? schoolInfo.tagline_ur : schoolInfo.tagline_en}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs text-teal-100/90">
            <span>{t('role_faculty')}</span>
            <span aria-hidden="true">·</span>
            <span>{t('role_teacher')}</span>
            <span aria-hidden="true">·</span>
            <span>{t('role_admin')}</span>
            <span aria-hidden="true">·</span>
          </div>
        </div>
      </div>

      {/* Authentication Form Column */}
      <div className="flex flex-col justify-between lg:col-span-6 xl:col-span-5 bg-white p-6 sm:p-10 lg:p-12">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 lg:invisible">
            <img
              src={schoolInfo?.logo_url || '/src/assets/images/default_school_crest_1797661240180.jpg'}
              alt={t('brand')}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-lg border border-slate-200 bg-white object-contain p-1"
            />
            <span className="text-sm font-semibold text-slate-900">{t('brand')}</span>
          </div>

          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            <Globe className="h-3.5 w-3.5 text-academy-700" />
            <span>{t('switchLang')}</span>
          </button>
        </div>

        <div className="mx-auto w-full max-w-md py-8">
          {/* System Lockdown / Destroyed Notice */}
          {systemState.system_destroyed && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">
              <ShieldAlert className="h-5 w-5 shrink-0 text-red-700 mt-0.5" />
              <div>
                <div className="font-semibold">{t('systemDestroyedBadge')}</div>
                <p className="mt-1 text-xs leading-relaxed">
                  {lang === 'ur' ? systemState.lock_reason_ur || t('systemDestroyedBanner') : systemState.lock_reason_en || t('systemDestroyedBanner')}
                </p>
              </div>
            </div>
          )}

          {!systemState.system_destroyed && systemState.logins_blocked && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              <Lock className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
              <div>
                <div className="font-semibold">{t('loginsCurrentlyBlocked')}</div>
                <p className="mt-1 text-xs leading-relaxed">
                  {lang === 'ur' ? systemState.lock_reason_ur || t('systemLockedBanner') : systemState.lock_reason_en || t('systemLockedBanner')}
                </p>
              </div>
            </div>
          )}

          <h1 className="text-2xl font-semibold text-slate-900">
            {mode === 'login' ? t('loginTitle') : t('signupTitle')}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {mode === 'login' ? t('loginDesc') : t('signupDesc')}
          </p>

          {/* Segmented Mode Switch */}
          <div className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('loginTab')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('signupTab')}
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              {successMsg}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  {t('emailLabel')}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@alqalam.edu.pk"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 font-ltr focus:border-academy-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  {t('passwordLabel')}
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 font-ltr focus:border-academy-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-academy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-academy-800 disabled:opacity-60 transition-colors"
              >
                <span>{submitting ? t('loading') : t('signInBtn')}</span>
                <ArrowIcon className="h-4 w-4" />
              </button>
<button
    type="button"
    onClick={() => {
      setError('');
      setSuccessMsg('');
      setShowForgotPass(true);
    }}
    className="text-sm font-semibold text-academy-700 hover:text-academy-900 hover:underline transition-colors"
  >
    Forgot Password?
  </button>

            </form>
          ) : (
            <form onSubmit={handleSignup} className="mt-6 space-y-3.5">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {t('fullNameEn')}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 font-ltr"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {t('fullNameUr')}
                  </label>
                  <input
                    type="text"
                    value={fullNameUr}
                    onChange={(e) => setFullNameUr(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 font-urdu-script"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {t('requestedRole')}
                  </label>
                  <select
                    value={requestedRole}
                    onChange={(e) => setRequestedRole(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="teacher">{t('role_teacher')}</option>
                    <option value="faculty">{t('role_faculty')}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {t('specialty')}
                  </label>
                  <input
                    type="text"
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {t('emailLabel')}
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 font-ltr"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {t('phoneLabel')}
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 font-ltr"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {t('passwordLabel')}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 font-ltr"
                />
              </div>
<div className="flex justify-end">
  <button
    type="button"
    onClick={() => {
      setError('');
      setSuccessMsg('');
      setShowForgotPass(true);
    }}
    className="text-sm font-semibold text-academy-700 hover:text-academy-900 hover:underline transition-colors"
  >
    Forgot Password?
  </button>
</div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-academy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-academy-800 disabled:opacity-60 transition-colors"
              >
                {submitting ? t('saving') : t('submitSignupBtn')}
              </button>
            </form>
          )}</div>
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>© {new Date().getFullYear()} {t('brand')}</span>
          <span className="font-ltr">· RBAC</span>
        </div>
      </div>
    </div>
  );
}
