import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  LayoutDashboard,
  UserCheck,
  Shield,
  GraduationCap,
  Database,
  Download,
  ArrowUpDown,
  Search,
  RefreshCw,
} from 'lucide-react';
import { DashboardShell } from '../components/DashboardShell.jsx';
import { SqlSchemaViewer } from '../components/SqlSchemaViewer.jsx';
import { useApp } from '../context/AppContext.jsx';
import { api } from '../services/api.js';
import { formatCurrency } from '../i18n/translations.js';

function AdminNav({ activeTab, setActiveTab, closeMobile, t, pendingCount }) {
  const items = [
    { id: 'overview', label: t('adm_overview'), icon: LayoutDashboard },
    { id: 'approvals', label: t('adm_approvals'), icon: UserCheck, count: pendingCount },
    { id: 'roles', label: t('adm_roles'), icon: Shield },
    { id: 'students', label: t('adm_students'), icon: GraduationCap },
    { id: 'schema', label: t('adm_schema'), icon: Database },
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
            className={`flex w-full items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
              active ? 'bg-white/15 text-white' : 'text-teal-100/75 hover:bg-white/10 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {item.count > 0 && (
              <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-num text-xs font-semibold text-amber-300">
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

export function AdminDashboard() {
  const { lang, t, showToast, user: currentUser } = useApp();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [roleSelections, setRoleSelections] = useState({});

  // Role Management Filters
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');

  // Student Directory Filters & Sorting
  const [courseFilter, setCourseFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('marks'); // 'marks' | 'name' | 'roll_number' | 'attendance'
  const [sortDir, setSortDir] = useState('desc'); // 'asc' | 'desc'
  const [editingMarks, setEditingMarks] = useState({});

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [ana, usrList, crs] = await Promise.all([
        api.getAdminAnalytics(),
        api.getAdminUsers(),
        api.getCourses(false),
      ]);
      setAnalytics(ana ?? null);
      const rawUsers = Array.isArray(usrList) ? usrList : usrList?.users || [];
      // Completely exclude super_admin accounts from the Admin dashboard
      setUsers(rawUsers.filter((u) => u.role !== 'super_admin'));
      setCourses(Array.isArray(crs) ? crs : crs?.courses || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadStudents = useCallback(async () => {
    try {
      const list = await api.getStudents({
        course_id: courseFilter,
        class_name: classFilter,
        search,
        sort_by: sortBy,
        sort_dir: sortDir,
      });
      setStudents(Array.isArray(list) ? list : list?.students || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [courseFilter, classFilter, search, sortBy, sortDir, showToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const pendingUsers = useMemo(
    () => users.filter((u) => u.status === 'pending' && u.role !== 'super_admin'),
    [users]
  );

  const managedUsers = useMemo(() => {
    const query = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (u.role === 'super_admin' || u.status === 'pending') return false;
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (!query) return true;
      return (
        String(u.full_name || '').toLowerCase().includes(query) ||
        String(u.full_name_ur || '').toLowerCase().includes(query) ||
        String(u.email || '').toLowerCase().includes(query)
      );
    });
  }, [users, userSearch, userRoleFilter]);

  const uniqueClasses = useMemo(
    () => Array.from(new Set(courses.map((c) => c.class_name).filter(Boolean))).sort(),
    [courses]
  );

  const handleApprove = async (u) => {
    try {
      const assignedRole = roleSelections[u.id] || u.role;
      await api.approveUser(u.id, assignedRole);
      showToast(t('success'), 'success');
      loadAdminData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReject = async (id) => {
    try {
      await api.rejectUser(id);
      showToast(t('success'), 'success');
      loadAdminData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleChangeRole = async (id, role) => {
    try {
      await api.changeUserRole(id, role);
      showToast(t('success'), 'success');
      loadAdminData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleChangeStatus = async (id, status) => {
    try {
      await api.changeUserStatus(id, status);
      showToast(t('success'), 'success');
      loadAdminData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveMarks = async (enrollmentId) => {
    const val = Number(editingMarks[enrollmentId]);
    if (!Number.isFinite(val) || val < 0 || val > 100) return;
    try {
      await api.updateMarks(enrollmentId, val, 100);
      setEditingMarks((prev) => {
        const next = { ...prev };
        delete next[enrollmentId];
        return next;
      });
      showToast(t('success'), 'success');
      loadStudents();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const exportCsv = () => {
    const escapeCell = (v) => {
      const s = String(v ?? '');
      // Prevent CSV formula injection
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const header = ['Roll No', 'Name', 'Class', 'Section', 'Avg Marks', 'Grade', 'Attendance %', 'Pending Dues'];
    const rows = students.map((s) => [
      s.roll_number,
      s.full_name,
      s.class_name,
      s.section,
      s.avg_marks,
      s.grade,
      s.attendance?.percentage ?? 0,
      s.pending_dues,
    ]);
    const csv = [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'students-directory.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardShell
      roleTitle={t('adm_header_title')}
      sidebarNav={(closeMobile) => (
        <AdminNav
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          closeMobile={closeMobile}
          t={t}
          pendingCount={pendingUsers.length}
        />
      )}
    >
      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{t('adm_overview')}</h2>
              <p className="text-xs text-slate-500">{t('adm_header_title')}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                loadAdminData();
                loadStudents();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{t('refresh') || 'Refresh'}</span>
            </button>
          </div>

          {analytics ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-xs font-medium text-slate-500">{t('pendingRequests')}</div>
                <div className="mt-2 text-2xl font-bold font-num text-amber-700">
                  {pendingUsers.length}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-xs font-medium text-slate-500">{t('enrolledStudents')}</div>
                <div className="mt-2 text-2xl font-bold font-num text-slate-900">
                  {analytics.student_count ?? students.length}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-xs font-medium text-slate-500">{t('avgAttendance')}</div>
                <div className="mt-2 text-2xl font-bold font-num text-emerald-700">
                  {analytics.avg_attendance ?? 0}%
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-xs font-medium text-slate-500">{t('collectedDues')}</div>
                <div className="mt-2 text-2xl font-bold tabular-nums text-academy-800">
                  {formatCurrency(analytics.total_collected ?? 0, lang)}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              {t('loading')}
            </div>
          )}

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-semibold text-slate-900">{t('adm_approvals')}</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('approvals')}
                  className="text-xs font-medium text-academy-800 hover:underline"
                >
                  {t('actions')}
                </button>
              </div>
              {pendingUsers.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">{t('noData')}</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {pendingUsers.slice(0, 5).map((u) => (
                    <div key={u.id} className="flex items-center justify-between py-2.5 gap-3 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">
                          {lang === 'ur' ? u.full_name_ur : u.full_name}
                        </div>
                        <div className="text-xs text-slate-500 font-ltr truncate">{u.email}</div>
                      </div>
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 whitespace-nowrap">
                        {t(`role_${u.role}`)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-semibold text-slate-900">{t('adm_students')}</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('students')}
                  className="text-xs font-medium text-academy-800 hover:underline"
                >
                  {t('studentDirectory')}
                </button>
              </div>
              {students.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">{t('noData')}</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {students.slice(0, 5).map((s) => (
                    <div key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <div className="font-medium text-slate-900">{lang === 'ur' ? s.full_name_ur : s.full_name}</div>
                        <div className="text-xs text-slate-500">
                          <span className="font-num">{s.roll_number}</span> · {s.class_name}-{s.section}
                        </div>
                      </div>
                      <div className="text-end font-num text-xs">
                        <span className="font-semibold text-slate-900">{s.avg_marks}%</span>
                        <span className="ms-2 rounded bg-academy-50 px-1.5 py-0.5 font-semibold text-academy-800">
                          {s.grade}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ACCOUNT APPROVAL QUEUE */}
      {activeTab === 'approvals' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">{t('adm_approvals')}</h2>
            <span className="font-num text-xs text-slate-500">
              {pendingUsers.length} {t('pendingRequests')}
            </span>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            {pendingUsers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">{t('noData')}</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">{t('nameLabel')}</th>
                    <th className="px-4 py-3 text-start font-medium">{t('emailLabel')}</th>
                    <th className="px-4 py-3 text-start font-medium">{t('specialty')}</th>
                    <th className="px-4 py-3 text-start font-medium">{t('requestedRole')}</th>
                    <th className="px-4 py-3 text-end font-medium">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pendingUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{lang === 'ur' ? u.full_name_ur : u.full_name}</div>
                        <div className="text-xs text-slate-500">{u.phone || '---'}</div>
                      </td>
                      <td className="px-4 py-3 font-ltr text-xs text-slate-700">{u.email}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{u.subject_specialty || '---'}</td>
                      <td className="px-4 py-3">
                        <select
                          value={roleSelections[u.id] || u.role}
                          onChange={(e) => setRoleSelections({ ...roleSelections, [u.id]: e.target.value })}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                        >
                          <option value="teacher">{t('role_teacher')}</option>
                          <option value="faculty">{t('role_faculty')}</option>
                          <option value="admin">{t('role_admin')}</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-end">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleApprove(u)}
                            className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
                          >
                            {t('approveBtn')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReject(u.id)}
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 whitespace-nowrap"
                          >
                            {t('rejectBtn')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* PLATFORM ROLE MANAGEMENT (super_admin rows hidden) */}
      {activeTab === 'roles' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">{t('roleManagement')}</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder={t('search')}
                  className="rounded-lg border border-slate-300 bg-white ps-8 pe-3 py-1.5 text-xs"
                />
              </div>
              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="all">{t('filterAll')}</option>
                <option value="admin">{t('role_admin')}</option>
                <option value="faculty">{t('role_faculty')}</option>
                <option value="teacher">{t('role_teacher')}</option>
                <option value="student">{t('role_student') || 'Student'}</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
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
                {managedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-sm text-slate-500">
                      {t('noData')}
                    </td>
                  </tr>
                ) : (
                  managedUsers.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    const isStudent = u.role === 'student';
                    return (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">
                            {lang === 'ur' ? u.full_name_ur : u.full_name}
                          </div>
                          {u.roll_number && (
                            <div className="font-num text-xs text-slate-500">{u.roll_number}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-ltr text-xs text-slate-600">{u.email}</td>
                        <td className="px-4 py-3 text-xs">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 font-medium ${
                              u.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700'
                                : u.status === 'rejected' || u.status === 'suspended'
                                ? 'bg-red-50 text-red-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {t(`st_${u.status}`)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {isStudent ? (
                            <span className="text-xs font-medium text-slate-600">
                              {t('studentLabel')}
                            </span>
                          ) : (
                            <select
                              disabled={isSelf}
                              value={u.role}
                              onChange={(e) => handleChangeRole(u.id, e.target.value)}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs disabled:opacity-50"
                            >
                              <option value="teacher">{t('role_teacher')}</option>
                              <option value="faculty">{t('role_faculty')}</option>
                              <option value="admin">{t('role_admin')}</option>
                            </select>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end">
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() =>
                                handleChangeStatus(u.id, u.status === 'approved' ? 'suspended' : 'approved')
                              }
                              className={`rounded-lg border px-3 py-1 text-xs font-medium whitespace-nowrap ${
                                u.status === 'approved'
                                  ? 'border-red-200 text-red-700 hover:bg-red-50'
                                  : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {u.status === 'approved' ? t('suspendBtn') : t('reactivateBtn')}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STUDENT DIRECTORY & ANALYTICS */}
      {activeTab === 'students' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">{t('studentDirectory')}</h2>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t('exportCsv')}</span>
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('search')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">{t('filterAll')} — {t('courseLabel')}</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} · {lang === 'ur' ? c.title_ur : c.title_en}</option>
              ))}
            </select>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">{t('filterAll')} — {t('classLabel')}</option>
              {uniqueClasses.map((cls) => (
                <option key={cls} value={cls}>{cls}</option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="marks">{t('sortBy')}: {t('sortMarks')}</option>
              <option value="name">{t('sortBy')}: {t('sortName')}</option>
              <option value="roll_number">{t('sortBy')}: {t('sortRoll')}</option>
              <option value="attendance">{t('sortBy')}: {t('sortAttendance')}</option>
            </select>
            <button
              type="button"
              onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              <span>{sortDir === 'asc' ? t('asc') : t('desc')}</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">{t('rollNumber')}</th>
                  <th className="px-4 py-3 text-start font-medium">{t('nameLabel')}</th>
                  <th className="px-4 py-3 text-start font-medium">{t('classLabel')}</th>
                  <th className="px-4 py-3 text-end font-medium">{t('marksLabel')}</th>
                  <th className="px-4 py-3 text-center font-medium">{t('gradeLabel')}</th>
                  <th className="px-4 py-3 text-end font-medium">{t('attendanceLabel')} %</th>
                  <th className="px-4 py-3 text-start font-medium">{t('courseLabel')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-sm text-slate-500">{t('noData')}</td>
                  </tr>
                ) : (
                  students.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 align-top">
                      <td className="px-4 py-3 font-num text-xs font-semibold text-slate-800">{s.roll_number}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{lang === 'ur' ? s.full_name_ur : s.full_name}</div>
                        <div className="text-xs text-slate-500">{lang === 'ur' ? s.full_name : s.full_name_ur}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{s.class_name} · {s.section}</td>
                      <td className="px-4 py-3 text-end font-num text-xs font-semibold text-slate-900">{s.avg_marks}%</td>
                      <td className="px-4 py-3 text-center font-num text-xs font-semibold text-academy-800">{s.grade}</td>
                      <td className="px-4 py-3 text-end font-num text-xs">
                        <span className={(s.attendance?.percentage ?? 0) < 75 ? 'text-red-700 font-semibold' : 'text-emerald-700'}>
                          {s.attendance?.percentage ?? 0}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="space-y-1.5">
                          {(s.enrollments || []).map((enr) => (
                            <div key={enr.enrollment_id} className="flex items-center justify-between gap-2">
                              <span className="font-num text-slate-600">{enr.code}</span>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  value={editingMarks[enr.enrollment_id] ?? enr.marks_obtained}
                                  onChange={(e) => setEditingMarks({ ...editingMarks, [enr.enrollment_id]: e.target.value })}
                                  className="w-14 rounded border border-slate-200 px-1.5 py-0.5 text-end font-num text-xs"
                                />
                                {editingMarks[enr.enrollment_id] !== undefined && (
                                  <button
                                    type="button"
                                    onClick={() => handleSaveMarks(enr.enrollment_id)}
                                    className="rounded bg-academy-900 px-2 py-0.5 text-[11px] text-white"
                                  >
                                    {t('save')}
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SQL SCHEMA VIEWER */}
      {activeTab === 'schema' && <SqlSchemaViewer />}
    </DashboardShell>
  );
}

export default AdminDashboard;

