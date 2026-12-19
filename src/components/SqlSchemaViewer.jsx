import React, { useEffect, useState } from 'react';
import { Download, Copy, Check } from 'lucide-react';
import { api } from '../services/api.js';
import { useApp } from '../context/AppContext.jsx';

export function SqlSchemaViewer() {
  const { t, showToast } = useApp();
  const [sql, setSql] = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api
      .getSchemaSql()
      .then((res) => setSql(res.sql || ''))
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const handleDownload = () => {
    const blob = new Blob([sql], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'schema.sql';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Clipboard unavailable', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{t('viewSql')}</h2>
          <p className="text-xs text-slate-500">
            MySQL 8+ &amp; PostgreSQL 14+ DDL · users, courses, enrollments, attendance, dues, paper_bank, exams
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy SQL'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-academy-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-academy-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t('downloadSql')}</span>
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
        {loading ? (
          <div className="p-6 text-sm text-slate-400">{t('loading')}</div>
        ) : (
          <pre
            dir="ltr"
            className="max-h-[68vh] overflow-auto p-5 text-xs leading-relaxed text-teal-100 font-mono"
          >
            {sql}
          </pre>
        )}
      </div>
    </div>
  );
}
