
import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { api } from '../services/api.js';

export function ForgotPass({ initialEmail = '', onBack }) {
  const [email, setEmail] = useState(initialEmail);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      const result = await api.forgotPassword(email.trim());

      setSuccess(result.message);
    } catch (err) {
      setError(err.message || 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f6f7f8] p-5">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-academy-100">
          <KeyRound className="h-6 w-6 text-academy-700" />
        </div>

        <h1 className="text-2xl font-semibold text-slate-900">
          Forgot Password?
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Enter your registered email address. Your account password will
          be reset to the default password assigned to your role.
        </p>

        {error && (
          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="h-5 w-5" />
              Password reset successful
            </div>
            <p className="mt-2">{success}</p>
            <p className="mt-2">
              Return to login and use your role's default password.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Registered Email
            </label>

            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                  setSuccess('');
                }}
                placeholder="name@alqalam.edu.pk"
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-academy-600 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !email.trim()}
            className="w-full rounded-lg bg-academy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-academy-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Resetting Password...' : 'Reset Password'}
          </button>
        </form>

        <button
          type="button"
          onClick={onBack}
          className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-academy-700 hover:text-academy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Login
        </button>
      </div>
    </div>
  );
}

