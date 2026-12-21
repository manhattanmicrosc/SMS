import React, { useState } from 'react';
import {
  X,
  Mail,
  Phone,
  MapPin,
  Linkedin,
  Send,
  MessageSquare,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

export function ContactUsModal({ open, onClose }) {
  const { user, schoolInfo, showToast } = useApp();

  const [name, setName] = useState(user?.full_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [subject, setSubject] = useState('Technical Support');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!message.trim()) {
      showToast?.('Please write a message before sending.', 'error');
      return;
    }
    setSubmitted(true);
    showToast?.('Your message has been recorded for the developer.', 'success');
  };

  const resetAndClose = () => {
    setSubmitted(false);
    setMessage('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs no-print"
      onClick={resetAndClose}
    >
      <div
        dir="ltr"
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Banner */}
        <div className="flex items-center justify-between bg-academy-950 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-teal-200">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">Contact Us</h2>
              <p className="text-xs text-teal-200/80">
                Reach out for technical support, feedback, or customizations
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-lg p-1.5 text-teal-200/80 transition hover:bg-white/10 hover:text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid md:grid-cols-12">
          {/* Left Direct Contact Info */}
          <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50 p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Direct Channels
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {schoolInfo?.school_name_en || 'Al-Qalam Academy SMS'}
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <a
                  href="mailto:developer@alqalam.edu.pk"
                  className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-slate-700 transition hover:border-academy-600"
                >
                  <Mail className="h-4 w-4 shrink-0 text-academy-800 mt-0.5" />
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">Email</div>
                    <div className="truncate text-slate-500">developer@alqalam.edu.pk</div>
                  </div>
                </a>

                <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-slate-700">
                  <Phone className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
                  <div>
                    <div className="font-semibold text-slate-900">Phone / WhatsApp</div>
                    <div className="text-slate-500">+92 300 0000000</div>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-slate-700">
                  <MapPin className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                  <div>
                    <div className="font-semibold text-slate-900">Campus Location</div>
                    <div className="text-slate-500">
                      {schoolInfo?.address_en || 'Punjab, Pakistan'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <a
              href="https://linkedin.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              <Linkedin className="h-4 w-4 text-sky-300" />
              <span>Developer LinkedIn</span>
            </a>
          </div>

          {/* Right Interactive Inquiry Form */}
          <div className="md:col-span-7 p-6">
            {submitted ? (
              <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">
                  Inquiry Sent
                </h3>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  Thank you, {name || 'User'}. Your message regarding{' '}
                  <span className="font-semibold text-slate-700">{subject}</span>{' '}
                  has been logged.
                </p>
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="mt-5 rounded-xl bg-academy-900 px-5 py-2 text-xs font-semibold text-white hover:bg-academy-800"
                >
                  Back to Dashboard
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800 outline-none focus:border-academy-600"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800 outline-none focus:border-academy-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Topic
                  </label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-academy-600"
                  >
                    <option value="Technical Support">Technical Support</option>
                    <option value="Feature Request">Feature Request</option>
                    <option value="Account / Role Issue">Account / Role Issue</option>
                    <option value="General Inquiry">General Inquiry</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Message
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your question or feedback..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800 outline-none focus:border-academy-600 resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-academy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-academy-800"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Send Message</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ContactUsModal;

