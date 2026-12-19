import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  Lock,
  Unlock,
  Trash2,
  Flame,
  RotateCcw,
  Users,
  Database,
  ScrollText,
} from 'lucide-react';
import { DashboardShell } from '../components/DashboardShell.jsx';
import { SqlSchemaViewer } from '../components/SqlSchemaViewer.jsx';
import { useApp } from '../context/AppContext.jsx';
import { api } from '../services/api.js';

function SuperAdminNav({ activeTab, setActiveTab, closeMobile, t }) {
  const items = [
    { id: 'overview', label: t('sa_overview'), icon: ShieldAlert },
    { id: 'users', label: t('sa_users'), icon: Users },
    { id: 'schema', label: t('sa_schema'), icon: Database },
    { id: 'audit', label: t('sa_audit'), icon: ScrollText },
  ];
  return (
    <nav className="space-y-1">
      {items.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setActiveTab(item.id);
              closeMobile();
            }}
            className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
              active ? 'bg-white/15 text-white' : 'text-teal-100/75 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function SuperAdminDashboard() {
  const { lang, t, showToast, setSystemState } = useApp();
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [confirmModal, setConfirmModal] = useState(null); // { type: 'drop' | 'destroy', phrase: '' }
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [ov, usrList] = await Promise.all([
        api.getSuperOverview(),
        api.getAdminUsers(),
      ]);
      setOverview(ov);
      setSystemState(ov.system_state);
      setUsers(usrList);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [setSystemState, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleLockdown = async () => {
    if (!overview) return;
    setBusy(true);
    try {
      const nextBlocked = !overview.system_state.logins_blocked;
      const res = await api.setLockdown(nextBlocked);
      setSystemState(res.system_state);
      showToast(nextBlocked ? t('loginsCurrentlyBlocked') : t('loginsCurrentlyOpen'), nextBlocked ? 'error' : 'success');
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const executeDangerAction = async (e) => {
    e.preventDefault();
    if (!confirmModal) return;
    setBusy(true);
    try {
      if (confirmModal.type === 'drop') {
        await api.dropDatabase(confirmModal.phrase);
        showToast(t('dbDroppedBadge'), 'error');
      } else {
        await api.destroySystem(confirmModal.phrase);
        showToast(t('systemDestroyedBadge'), 'error');
      }
      setConfirmModal(null);
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    setBusy(true);
    try {
      await api.restoreDatabase();
      showToast(t('systemActiveBadge'), 'success');
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (id, role) => {
    try {
      await api.approveUser(id, role);
      showToast(t('success'), 'success');
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRoleChange = async (id, role) => {
    try {
      await api.changeUserRole(id, role);
      showToast(t('success'), 'success');
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const state = overview?.system_state;
  const counts = overview?.counts || {};

  return (
    <DashboardShell
      roleTitle={t('sa_header_title')}
      sidebarNav={(closeMobile) => (
        <SuperAdminNav activeTab={activeTab} setActiveTab={setActiveTab} closeMobile={closeMobile} t={t} />
      )}
    >
      {activeTab === 'overview' && overview && (
        <div className="space-y-6">
          {/* Status Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{t('sa_header_title')}</h2>
              <p className="mt-1 text-xs text-slate-600">
                {state?.system_destroyed
                  ? t('systemDestroyedBadge')
                  : state?.db_dropped
                  ? t('dbDroppedBadge')
                  : state?.logins_blocked
                  ? t('loginsCurrentlyBlocked')
                  : t('systemActiveBadge')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleRestore}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg bg-academy-900 px-4 py-2 text-xs font-medium text-white hover:bg-academy-800 disabled:opacity-50 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{t('restoreDbBtn')}</span>
            </button>
          </div>

          {/* Live Table Row Counts */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-slate-700">{t('tableCountsTitle')}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {Object.entries(counts).map(([tbl, count]) => (
                <div key={tbl} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-mono text-slate-500">{tbl}</div>
                  <div className="mt-1.5 text-2xl font-semibold font-num text-slate-900">{count}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Core Super Admin Actions */}
          <div className="grid lg:grid-cols-3 gap-5">
            {/* 1. Block All Logins */}
            <div className="flex flex-col justify-between rounded-xl border border-amber-200 bg-white p-5 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-amber-800 font-semibold text-sm">
                  {state?.logins_blocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                  <span>{t('loginLockdownTitle')}</span>
                </div>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">{t('loginLockdownDesc')}</p>
                <div className="mt-3 text-xs font-semibold">
                  {state?.logins_blocked ? (
                    <span className="text-red-700">{t('loginsCurrentlyBlocked')}</span>
                  ) : (
                    <span className="text-emerald-700">{t('loginsCurrentlyOpen')}</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleToggleLockdown}
                className={`w-full rounded-lg px-4 py-2.5 text-xs font-semibold text-white transition-colors ${
                  state?.logins_blocked
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-amber-700 hover:bg-amber-800'
                }`}
              >
                {state?.logins_blocked ? t('restoreAllLogins') : t('blockAllLogins')}
              </button>
            </div>

            {/* 2. Drop Whole Database */}
            <div className="flex flex-col justify-between rounded-xl border border-red-200 bg-white p-5 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-red-700 font-semibold text-sm">
                  <Trash2 className="h-4 w-4" />
                  <span>{t('dropDbTitle')}</span>
                </div>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">{t('dropDbDesc')}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmModal({ type: 'drop', phrase: '' })}
                className="w-full rounded-lg bg-red-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-800"
              >
                {t('dropDbBtn')}
              </button>
            </div>

            {/* 3. Destroy Whole System */}
            <div className="flex flex-col justify-between rounded-xl border border-red-300 bg-red-50/40 p-5 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-red-900 font-semibold text-sm">
                  <Flame className="h-4 w-4" />
                  <span>{t('destroyTitle')}</span>
                </div>
                <p className="mt-2 text-xs text-slate-700 leading-relaxed">{t('destroyDesc')}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmModal({ type: 'destroy', phrase: '' })}
                className="w-full rounded-lg bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-900"
              >
                {t('destroyBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* USERS & APPROVALS */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">{t('sa_users')}</h2>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">{t('nameLabel')}</th>
                  <th className="px-4 py-3 text-start font-medium">{t('emailLabel')}</th>
                  <th className="px-4 py-3 text-start font-medium">{t('status')}</th>
                  <th className="px-4 py-3 text-start font-medium">{t('changeRole')}</th>
                  <th className="px-4 py-3 text-end font-medium">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{lang === 'ur' ? u.full_name_ur : u.full_name}</td>
                    <td className="px-4 py-3 font-ltr text-xs text-slate-600">{u.email}</td>
                    <td className="px-4 py-3 text-xs">{t(`st_${u.status}`)}</td>
                    <td className="px-4 py-3">
                      {u.role === 'super_admin' ? (
                        <span className="text-xs font-semibold text-academy-900">{t('role_super_admin')}</span>
                      ) : (
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          <option value="teacher">{t('role_teacher')}</option>
                          <option value="faculty">{t('role_faculty')}</option>
                          <option value="admin">{t('role_admin')}</option>
                        </select>
                      )}
                    </td>
                    <td className="px-4 py-3 text-end">
                      {u.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleApprove(u.id, u.role)}
                          className="rounded bg-emerald-700 px-3 py-1 text-xs text-white hover:bg-emerald-800"
                        >
                          {t('approveBtn')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'schema' && <SqlSchemaViewer />}

      {/* AUDIT LOGS */}
      {activeTab === 'audit' && overview && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">{t('sa_audit')}</h2>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">{t('date')}</th>
                  <th className="px-4 py-3 text-start font-medium">{t('emailLabel')}</th>
                  <th className="px-4 py-3 text-start font-medium">Action</th>
                  <th className="px-4 py-3 text-start font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.audit_logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-num text-slate-500 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-ltr text-slate-700">{log.actor_email}</td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-academy-900">{log.action}</td>
                    <td className="px-4 py-2.5 font-ltr text-slate-600">{log.target_summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Drop / Destroy */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={executeDangerAction}
            className="w-full max-w-md rounded-xl border border-red-300 bg-white p-6 shadow-2xl space-y-4"
          >
            <h3 className="text-base font-semibold text-red-800">
              {confirmModal.type === 'drop' ? t('dropDbTitle') : t('destroyTitle')}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {confirmModal.type === 'drop' ? t('dropDbDesc') : t('destroyDesc')}
            </p>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-800">
                {t('typePhraseLabel')}{' '}
                <code className="font-mono font-bold text-red-700">
                  {confirmModal.type === 'drop' ? 'DROP DATABASE' : 'DESTROY SYSTEM'}
                </code>
              </label>
              <input
                type="text"
                required
                dir="ltr"
                value={confirmModal.phrase}
                onChange={(e) => setConfirmModal({ ...confirmModal, phrase: e.target.value })}
                className="w-full rounded-lg border border-red-300 px-3 py-2 text-sm font-mono focus:border-red-600 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                disabled={
                  busy ||
                  confirmModal.phrase !== (confirmModal.type === 'drop' ? 'DROP DATABASE' : 'DESTROY SYSTEM')
                }
                className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-40"
              >
                {t('confirm')}
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}
