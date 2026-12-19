import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  CalendarCheck,
  Wallet,
  FileText,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  Upload,
} from 'lucide-react';
import { DashboardShell } from '../components/DashboardShell.jsx';
import { useApp } from '../context/AppContext.jsx';
import { api } from '../services/api.js';
import { formatCurrency } from '../i18n/translations.js';

function FacultyNav({ activeTab, setActiveTab, closeMobile, t }) {
  const items = [
    { id: 'overview', label: t('fac_overview'), icon: LayoutDashboard },
    { id: 'courses', label: t('fac_courses'), icon: BookOpen },
    { id: 'attendance', label: t('fac_attendance'), icon: CalendarCheck },
    { id: 'dues', label: t('fac_dues'), icon: Wallet },
    { id: 'paperbank', label: t('fac_paperbank'), icon: FileText },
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

export function FacultyDashboard() {
  const { lang, t, showToast, setSchoolInfo } = useApp();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  const [courses, setCourses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [attendanceData, setAttendanceData] = useState({ avg_percentage: 0, students: [] });
  const [attCourseFilter, setAttCourseFilter] = useState('');
  const [duesData, setDuesData] = useState({ totals: {}, tree: [] });
  const [expandedClasses, setExpandedClasses] = useState({});
  const [expandedSections, setExpandedSections] = useState({});
  const [questions, setQuestions] = useState([]);
  const [qCategoryFilter, setQCategoryFilter] = useState('');
  const [qCourseFilter, setQCourseFilter] = useState('');
  const [settings, setSettings] = useState(null);

  // Forms
  const [courseForm, setCourseForm] = useState({
    code: '', title_en: '', title_ur: '', class_name: 'Grade 9', section: 'A',
    credit_hours: 3, schedule_day: 'Mon - Fri', schedule_time: '09:00 - 09:50', room: 'Room 102', teacher_id: '',
  });
  const [studentForm, setStudentForm] = useState({
    full_name: '', full_name_ur: '', roll_number: '', class_name: 'Grade 9', section: 'A', guardian_name: '', phone: '',
  });
  const [enrollForm, setEnrollForm] = useState({ student_id: '', course_id: '' });
  const [dueForm, setDueForm] = useState({
    student_id: '', title_en: 'Term 3 Tuition Fee', title_ur: 'تیسری سہ ماہی ٹیوشن فیس', amount_due: 15000, due_date: new Date().toISOString().slice(0, 10),
  });
  const [payAmounts, setPayAmounts] = useState({});
  const [qForm, setQForm] = useState({
    course_id: '', category: 'mcq', difficulty: 'medium', marks: 1, question_ur: '', question_en: '',
    correct_option_idx: 0,
    options: [
      { ur: '', en: '' },
      { ur: '', en: '' },
      { ur: '', en: '' },
      { ur: '', en: '' },
    ],
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [crs, tch, stu, att, dues, pb, set] = await Promise.all([
        api.getCourses(false),
        api.getTeachers(),
        api.getStudents(),
        api.getAttendanceSummary({ course_id: attCourseFilter }),
        api.getDuesTree(),
        api.getPaperBank({}),
        api.getSettings(),
      ]);
      setCourses(crs);
      setTeachers(tch);
      setStudents(stu);
      setAttendanceData(att);
      setDuesData(dues);
      setQuestions(pb);
      setSettings(set);
      setSchoolInfo(set);

      if (crs.length > 0) {
        setEnrollForm((p) => ({ ...p, course_id: p.course_id || crs[0].id }));
        setQForm((p) => ({ ...p, course_id: p.course_id || crs[0].id }));
      }
      if (stu.length > 0) {
        setEnrollForm((p) => ({ ...p, student_id: p.student_id || stu[0].id }));
        setDueForm((p) => ({ ...p, student_id: p.student_id || stu[0].id }));
      }
      // Expand first class node automatically
      if (dues.tree.length > 0) {
        setExpandedClasses((prev) => ({ [dues.tree[0].class_name]: true, ...prev }));
        if (dues.tree[0].sections.length > 0) {
          const secKey = `${dues.tree[0].class_name}__${dues.tree[0].sections[0].section}`;
          setExpandedSections((prev) => ({ [secKey]: true, ...prev }));
        }
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [attCourseFilter, showToast, setSchoolInfo]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddCourse = async (e) => {
    e.preventDefault();
    try {
      await api.createCourse(courseForm);
      showToast(t('success'), 'success');
      setCourseForm({
        code: '', title_en: '', title_ur: '', class_name: 'Grade 9', section: 'A',
        credit_hours: 3, schedule_day: 'Mon - Fri', schedule_time: '09:00 - 09:50', room: 'Room 102', teacher_id: '',
      });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAssignTeacher = async (courseId, teacherId) => {
    try {
      await api.updateCourse(courseId, { teacher_id: teacherId || null });
      showToast(t('success'), 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteCourse = async (id) => {
    try {
      await api.deleteCourse(id);
      showToast(t('success'), 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddStudent = async (e) => {
    e.preventDefault();
    try {
      await api.createStudent(studentForm);
      showToast(t('success'), 'success');
      setStudentForm({ full_name: '', full_name_ur: '', roll_number: '', class_name: 'Grade 9', section: 'A', guardian_name: '', phone: '' });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleEnroll = async (e) => {
    e.preventDefault();
    try {
      await api.enrollStudent(enrollForm.student_id, enrollForm.course_id);
      showToast(t('success'), 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateDue = async (e) => {
    e.preventDefault();
    try {
      await api.createDue({ ...dueForm, amount_due: Number(dueForm.amount_due) });
      showToast(t('success'), 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handlePayDue = async (dueId, remaining) => {
    const val = Number(payAmounts[dueId] || remaining);
    if (!val || val <= 0) return;
    try {
      await api.payDue(dueId, val);
      setPayAmounts((prev) => ({ ...prev, [dueId]: '' }));
      showToast(t('success'), 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    try {
      await api.addQuestion({
        ...qForm,
        marks: Number(qForm.marks),
        options: qForm.category === 'mcq' ? qForm.options : null,
        correct_option_idx: qForm.category === 'mcq' ? Number(qForm.correct_option_idx) : null,
      });
      showToast(t('success'), 'success');
      setQForm((p) => ({
        ...p,
        question_ur: '',
        question_en: '',
        options: [{ ur: '', en: '' }, { ur: '', en: '' }, { ur: '', en: '' }, { ur: '', en: '' }],
      }));
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteQuestion = async (id) => {
    try {
      await api.deleteQuestion(id);
      showToast(t('success'), 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('PNG, JPEG, or WebP images only.', 'error');
      return;
    }
    if (file.size > 1_500_000) {
      showToast('Image must be under 1.5MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSettings((prev) => ({ ...prev, logo_url: String(reader.result) }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const updated = await api.updateSettings(settings);
      setSettings(updated);
      setSchoolInfo(updated);
      showToast(t('success'), 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const filteredQuestions = questions.filter(
    (q) =>
      (!qCategoryFilter || q.category === qCategoryFilter) &&
      (!qCourseFilter || q.course_id === qCourseFilter)
  );

  return (
    <DashboardShell
      roleTitle={t('fac_header_title')}
      sidebarNav={(closeMobile) => (
        <FacultyNav activeTab={activeTab} setActiveTab={setActiveTab} closeMobile={closeMobile} t={t} />
      )}
    >
      {loading && (
        <div className="mb-4 text-xs text-slate-500">{t('loading')}</div>
      )}

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">{t('totalCourses')}</div>
              <div className="mt-2 text-2xl font-semibold text-slate-900 font-num">{courses.length}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">{t('enrolledStudents')}</div>
              <div className="mt-2 text-2xl font-semibold text-slate-900 font-num">{students.length}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">{t('avgAttendance')}</div>
              <div className="mt-2 text-2xl font-semibold text-emerald-700 font-num">{attendanceData.avg_percentage}%</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">{t('pendingDues')}</div>
              <div className="mt-2 text-2xl font-semibold text-amber-700 tabular-nums">
                {formatCurrency(duesData.totals.total_pending || 0, lang)}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900 mb-3">{t('fac_courses')}</h2>
              <div className="divide-y divide-slate-100">
                {courses.slice(0, 5).map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-2.5 text-sm gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">
                        {lang === 'ur' ? c.title_ur : c.title_en}
                      </div>
                      <div className="text-xs text-slate-500">
                        <span className="font-num">{c.code}</span> · {c.class_name} ({c.section}) · {c.enrolled_count} {t('studentLabel')}
                      </div>
                    </div>
                    <span className="text-xs text-slate-600 whitespace-nowrap shrink-0">
                      {lang === 'ur' ? c.teacher_name_ur || '---' : c.teacher_name || '---'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900 mb-3">{t('paperBankTitle')}</h2>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xl font-semibold font-num text-slate-900">
                    {questions.filter((q) => q.category === 'mcq').length}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">{t('cat_mcq')}</div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xl font-semibold font-num text-slate-900">
                    {questions.filter((q) => q.category === 'short').length}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">{t('cat_short')}</div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xl font-semibold font-num text-slate-900">
                    {questions.filter((q) => q.category === 'long').length}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">{t('cat_long')}</div>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('paperbank')}
                  className="rounded-lg bg-academy-900 px-4 py-2 text-xs font-medium text-white hover:bg-academy-800 whitespace-nowrap"
                >
                  {t('addQuestion')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('dues')}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  {t('fac_dues')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* COURSES & ENROLLMENTS */}
      {activeTab === 'courses' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-3 gap-5">
            {/* Add Course */}
            <form onSubmit={handleAddCourse} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-academy-700" /> {t('addCourse')}
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  required
                  placeholder={t('courseCode')}
                  value={courseForm.code}
                  onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-ltr"
                />
                <input
                  required
                  placeholder={t('classLabel')}
                  value={courseForm.class_name}
                  onChange={(e) => setCourseForm({ ...courseForm, class_name: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <input
                required
                placeholder={t('courseTitleEn')}
                value={courseForm.title_en}
                onChange={(e) => setCourseForm({ ...courseForm, title_en: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-ltr"
              />
              <input
                required
                placeholder={t('courseTitleUr')}
                value={courseForm.title_ur}
                onChange={(e) => setCourseForm({ ...courseForm, title_ur: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-urdu-script"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  placeholder={t('sectionLabel')}
                  value={courseForm.section}
                  onChange={(e) => setCourseForm({ ...courseForm, section: e.target.value })}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  placeholder={t('scheduleTime')}
                  value={courseForm.schedule_time}
                  onChange={(e) => setCourseForm({ ...courseForm, schedule_time: e.target.value })}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-ltr col-span-2"
                />
              </div>
              <select
                value={courseForm.teacher_id}
                onChange={(e) => setCourseForm({ ...courseForm, teacher_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="">{t('assignTeacher')}</option>
                {teachers.map((tch) => (
                  <option key={tch.id} value={tch.id}>
                    {lang === 'ur' ? tch.full_name_ur : tch.full_name}
                  </option>
                ))}
              </select>
              <button type="submit" className="w-full rounded-lg bg-academy-900 py-2 text-xs font-medium text-white hover:bg-academy-800">
                {t('save')}
              </button>
            </form>

            {/* Enroll Student */}
            <form onSubmit={handleEnroll} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">{t('enrollStudent')}</h3>
              <select
                required
                value={enrollForm.student_id}
                onChange={(e) => setEnrollForm({ ...enrollForm, student_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.roll_number} — {lang === 'ur' ? s.full_name_ur : s.full_name} ({s.class_name}-{s.section})
                  </option>
                ))}
              </select>
              <select
                required
                value={enrollForm.course_id}
                onChange={(e) => setEnrollForm({ ...enrollForm, course_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {lang === 'ur' ? c.title_ur : c.title_en}
                  </option>
                ))}
              </select>
              <button type="submit" className="w-full rounded-lg bg-academy-900 py-2 text-xs font-medium text-white hover:bg-academy-800">
                {t('enrollStudent')}
              </button>
            </form>

            {/* Add Student */}
            <form onSubmit={handleAddStudent} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">{t('addStudent')}</h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder={t('rollNumber')}
                  value={studentForm.roll_number}
                  onChange={(e) => setStudentForm({ ...studentForm, roll_number: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-ltr"
                />
                <input
                  required
                  placeholder={t('classLabel')}
                  value={studentForm.class_name}
                  onChange={(e) => setStudentForm({ ...studentForm, class_name: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <input
                required
                placeholder={t('fullNameEn')}
                value={studentForm.full_name}
                onChange={(e) => setStudentForm({ ...studentForm, full_name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-ltr"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder={t('fullNameUr')}
                  value={studentForm.full_name_ur}
                  onChange={(e) => setStudentForm({ ...studentForm, full_name_ur: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-urdu-script"
                />
                <input
                  placeholder={t('sectionLabel')}
                  value={studentForm.section}
                  onChange={(e) => setStudentForm({ ...studentForm, section: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <input
                placeholder={t('guardianName')}
                value={studentForm.guardian_name}
                onChange={(e) => setStudentForm({ ...studentForm, guardian_name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
              <button type="submit" className="w-full rounded-lg bg-slate-900 py-2 text-xs font-medium text-white hover:bg-slate-800">
                {t('addStudent')}
              </button>
            </form>
          </div>

          {/* Course Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">{t('courseCode')}</th>
                  <th className="px-4 py-3 text-start font-medium">{t('courseLabel')}</th>
                  <th className="px-4 py-3 text-start font-medium">{t('classLabel')}</th>
                  <th className="px-4 py-3 text-start font-medium">{t('scheduleTime')}</th>
                  <th className="px-4 py-3 text-start font-medium">{t('assignTeacher')}</th>
                  <th className="px-4 py-3 text-end font-medium">{t('enrolledStudents')}</th>
                  <th className="px-4 py-3 text-end font-medium">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {courses.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-num text-xs font-semibold text-slate-800">{c.code}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{lang === 'ur' ? c.title_ur : c.title_en}</div>
                      <div className="text-xs text-slate-500">{lang === 'ur' ? c.title_en : c.title_ur}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{c.class_name} · {c.section}</td>
                    <td className="px-4 py-3 text-xs font-num text-slate-600">{c.schedule_time}</td>
                    <td className="px-4 py-3">
                      <select
                        value={c.teacher_id || ''}
                        onChange={(e) => handleAssignTeacher(c.id, e.target.value)}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs"
                      >
                        <option value="">---</option>
                        {teachers.map((tch) => (
                          <option key={tch.id} value={tch.id}>
                            {lang === 'ur' ? tch.full_name_ur : tch.full_name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-end font-num text-xs font-semibold">{c.enrolled_count}</td>
                    <td className="px-4 py-3 text-end">
                      <button
                        type="button"
                        onClick={() => handleDeleteCourse(c.id)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                        title={t('delete')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ATTENDANCE SUMMARIES */}
      {activeTab === 'attendance' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{t('attendanceBreakdown')}</h2>
              <p className="text-xs text-slate-500">
                {t('avgAttendance')}: <span className="font-num font-semibold text-academy-700">{attendanceData.avg_percentage}%</span>
              </p>
            </div>
            <select
              value={attCourseFilter}
              onChange={(e) => setAttCourseFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">{t('filterAll')} — {t('courseLabel')}</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {lang === 'ur' ? c.title_ur : c.title_en}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">{t('rollNumber')}</th>
                  <th className="px-4 py-3 text-start font-medium">{t('studentLabel')}</th>
                  <th className="px-4 py-3 text-start font-medium">{t('classLabel')}</th>
                  <th className="px-4 py-3 text-end font-medium">{t('st_present')}</th>
                  <th className="px-4 py-3 text-end font-medium">{t('st_late')}</th>
                  <th className="px-4 py-3 text-end font-medium">{t('st_absent')}</th>
                  <th className="px-4 py-3 text-end font-medium">{t('attendanceLabel')} %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendanceData.students.map((s) => {
                  const low = s.percentage < 75;
                  return (
                    <tr key={s.student_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-num text-xs font-medium">{s.roll_number}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {lang === 'ur' ? s.full_name_ur : s.full_name}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{s.class_name} · {s.section}</td>
                      <td className="px-4 py-3 text-end font-num text-xs text-emerald-700">{s.present}</td>
                      <td className="px-4 py-3 text-end font-num text-xs text-amber-700">{s.late}</td>
                      <td className="px-4 py-3 text-end font-num text-xs text-red-700">{s.absent}</td>
                      <td className="px-4 py-3 text-end">
                        <span className={`font-num text-xs font-semibold ${low ? 'text-red-700' : 'text-emerald-700'}`}>
                          {s.percentage}%
                        </span>
                        {low && (
                          <span className="ms-2 text-[11px] font-medium text-red-600">{t('lowAttendanceAlert')}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* HIERARCHICAL DUES TREE */}
      {activeTab === 'dues' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">{t('totalBilled')}</div>
              <div className="mt-1.5 text-xl font-semibold text-slate-900 tabular-nums">
                {formatCurrency(duesData.totals.total_due || 0, lang)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">{t('collectedDues')}</div>
              <div className="mt-1.5 text-xl font-semibold text-emerald-700 tabular-nums">
                {formatCurrency(duesData.totals.total_collected || 0, lang)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">{t('pendingDues')}</div>
              <div className="mt-1.5 text-xl font-semibold text-amber-700 tabular-nums">
                {formatCurrency(duesData.totals.total_pending || 0, lang)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">{t('overdueChallans')}</div>
              <div className="mt-1.5 text-xl font-semibold text-red-700 font-num">
                {duesData.totals.overdue_count || 0}
              </div>
            </div>
          </div>

          {/* Add Challan Form */}
          <form onSubmit={handleCreateDue} className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">{t('addChallan')}</h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <select
                required
                value={dueForm.student_id}
                onChange={(e) => setDueForm({ ...dueForm, student_id: e.target.value })}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.roll_number} — {lang === 'ur' ? s.full_name_ur : s.full_name}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder={t('feeTitleEn')}
                value={dueForm.title_en}
                onChange={(e) => setDueForm({ ...dueForm, title_en: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-ltr"
              />
              <input
                required
                type="number"
                min="1"
                placeholder={t('amountDue')}
                value={dueForm.amount_due}
                onChange={(e) => setDueForm({ ...dueForm, amount_due: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-num"
              />
              <input
                required
                type="date"
                value={dueForm.due_date}
                onChange={(e) => setDueForm({ ...dueForm, due_date: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-num"
              />
              <button type="submit" className="rounded-lg bg-academy-900 px-4 py-2 text-xs font-medium text-white hover:bg-academy-800 whitespace-nowrap">
                {t('addChallan')}
              </button>
            </div>
          </form>

          {/* Hierarchical Tree: Class -> Section -> Student */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">{t('duesTreeTitle')}</h2>

            {duesData.tree.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">{t('noData')}</p>
            ) : (
              <div className="space-y-2.5">
                {duesData.tree.map((cls) => {
                  const isClsOpen = Boolean(expandedClasses[cls.class_name]);
                  return (
                    <div key={cls.class_name} className="rounded-lg border border-slate-200 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setExpandedClasses((p) => ({ ...p, [cls.class_name]: !p[cls.class_name] }))}
                        className="flex w-full items-center justify-between bg-slate-50 px-4 py-3 text-sm hover:bg-slate-100"
                      >
                        <div className="flex items-center gap-2 font-semibold text-slate-900">
                          {isClsOpen ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
                          <span>{cls.class_name}</span>
                        </div>
                        <div className="flex items-center gap-4 text-xs tabular-nums">
                          <span className="text-emerald-700">{t('collectedDues')}: {formatCurrency(cls.total_collected, lang)}</span>
                          <span className="text-amber-700 font-semibold">{t('pendingDues')}: {formatCurrency(cls.total_pending, lang)}</span>
                        </div>
                      </button>

                      {isClsOpen && (
                        <div className="divide-y divide-slate-100 bg-white px-3 py-2 space-y-2">
                          {cls.sections.map((sec) => {
                            const secKey = `${cls.class_name}__${sec.section}`;
                            const isSecOpen = Boolean(expandedSections[secKey]);
                            return (
                              <div key={secKey} className="rounded-lg border border-slate-200/80 overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => setExpandedSections((p) => ({ ...p, [secKey]: !p[secKey] }))}
                                  className="flex w-full items-center justify-between px-4 py-2.5 text-xs hover:bg-slate-50"
                                >
                                  <div className="flex items-center gap-2 font-semibold text-slate-800">
                                    {isSecOpen ? <ChevronDown className="h-3.5 w-3.5 text-slate-500" /> : <ChevronRight className="h-3.5 w-3.5 text-slate-500" />}
                                    <span>{t('sectionLabel')} {sec.section}</span>
                                    <span className="text-slate-400">· {sec.students.length}</span>
                                  </div>
                                  <div className="flex items-center gap-3 tabular-nums">
                                    <span className="text-emerald-700">{formatCurrency(sec.total_collected, lang)}</span>
                                    <span className="text-red-700 font-medium">{formatCurrency(sec.total_pending, lang)}</span>
                                  </div>
                                </button>

                                {isSecOpen && (
                                  <div className="overflow-x-auto border-t border-slate-100">
                                    <table className="w-full text-xs">
                                      <thead className="bg-slate-50/70 text-slate-500">
                                        <tr>
                                          <th className="px-3 py-2 text-start font-medium">{t('rollNumber')}</th>
                                          <th className="px-3 py-2 text-start font-medium">{t('studentLabel')}</th>
                                          <th className="px-3 py-2 text-start font-medium">{t('feeTitleEn')}</th>
                                          <th className="px-3 py-2 text-end font-medium">{t('amountDue')}</th>
                                          <th className="px-3 py-2 text-end font-medium">{t('paidAmount')}</th>
                                          <th className="px-3 py-2 text-end font-medium">{t('remaining')}</th>
                                          <th className="px-3 py-2 text-start font-medium">{t('status')}</th>
                                          <th className="px-3 py-2 text-end font-medium">{t('recordPayment')}</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {sec.students.map((d) => (
                                          <tr key={d.id} className="hover:bg-slate-50/60">
                                            <td className="px-3 py-2 font-num">{d.roll_number}</td>
                                            <td className="px-3 py-2 font-medium text-slate-900">
                                              {lang === 'ur' ? d.student_name_ur : d.student_name}
                                            </td>
                                            <td className="px-3 py-2 text-slate-600">{lang === 'ur' ? d.title_ur : d.title_en}</td>
                                            <td className="px-3 py-2 text-end font-num">{d.amount_due.toLocaleString()}</td>
                                            <td className="px-3 py-2 text-end font-num text-emerald-700">{d.amount_paid.toLocaleString()}</td>
                                            <td className="px-3 py-2 text-end font-num font-semibold text-red-700">{d.remaining.toLocaleString()}</td>
                                            <td className="px-3 py-2">
                                              <span
                                                className={`font-medium ${
                                                  d.status === 'paid'
                                                    ? 'text-emerald-700'
                                                    : d.status === 'overdue'
                                                    ? 'text-red-700'
                                                    : 'text-amber-700'
                                                }`}
                                              >
                                                {t(`st_${d.status}`)}
                                              </span>
                                            </td>
                                            <td className="px-3 py-2 text-end">
                                              {d.remaining > 0 ? (
                                                <div className="inline-flex items-center gap-1.5">
                                                  <input
                                                    type="number"
                                                    min="1"
                                                    max={d.remaining}
                                                    placeholder={String(d.remaining)}
                                                    value={payAmounts[d.id] || ''}
                                                    onChange={(e) => setPayAmounts({ ...payAmounts, [d.id]: e.target.value })}
                                                    className="w-20 rounded border border-slate-300 px-2 py-1 text-xs font-num"
                                                  />
                                                  <button
                                                    type="button"
                                                    onClick={() => handlePayDue(d.id, d.remaining)}
                                                    className="rounded bg-academy-900 px-2.5 py-1 text-xs text-white hover:bg-academy-800 whitespace-nowrap"
                                                  >
                                                    {t('save')}
                                                  </button>
                                                </div>
                                              ) : (
                                                <span className="text-emerald-700 font-medium">{t('st_paid')}</span>
                                              )}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PAPER BANK BUILDER & SCHOOL LOGO / HEADER */}
      {activeTab === 'paperbank' && (
        <div className="space-y-6">
          {/* School Logo & Custom Exam Header */}
          {settings && (
            <form onSubmit={handleSaveSettings} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-slate-900">{t('schoolIdentity')}</h2>
                <div className="flex items-center gap-3">
                  <img
                    src={settings.logo_url}
                    alt="Logo"
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-lg border border-slate-200 object-contain p-1 bg-white"
                  />
                  <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{t('uploadLogo')}</span>
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={handleLogoUpload} />
                  </label>
                  <button
                    type="button"
                    onClick={() => setSettings({ ...settings, logo_url: '' })}
                    className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap"
                  >
                    {t('resetLogo')}
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  value={settings.school_name_ur}
                  onChange={(e) => setSettings({ ...settings, school_name_ur: e.target.value })}
                  placeholder={t('schoolNameUr')}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-urdu-script"
                />
                <input
                  value={settings.school_name_en}
                  onChange={(e) => setSettings({ ...settings, school_name_en: e.target.value })}
                  placeholder={t('schoolNameEn')}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-ltr"
                />
                <input
                  value={settings.exam_header_ur}
                  onChange={(e) => setSettings({ ...settings, exam_header_ur: e.target.value })}
                  placeholder={t('examHeaderUr')}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-urdu-script"
                />
                <input
                  value={settings.exam_header_en}
                  onChange={(e) => setSettings({ ...settings, exam_header_en: e.target.value })}
                  placeholder={t('examHeaderEn')}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-ltr"
                />
              </div>

              <div className="flex justify-end">
                <button type="submit" className="rounded-lg bg-academy-900 px-4 py-2 text-xs font-medium text-white hover:bg-academy-800">
                  {t('save')}
                </button>
              </div>
            </form>
          )}

          {/* Add Question Form */}
          <form onSubmit={handleAddQuestion} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">{t('addQuestion')}</h3>
            <div className="grid sm:grid-cols-4 gap-3">
              <select
                required
                value={qForm.course_id}
                onChange={(e) => setQForm({ ...qForm, course_id: e.target.value })}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {lang === 'ur' ? c.title_ur : c.title_en}
                  </option>
                ))}
              </select>
              <select
                value={qForm.category}
                onChange={(e) => {
                  const cat = e.target.value;
                  setQForm({ ...qForm, category: cat, marks: cat === 'mcq' ? 1 : cat === 'short' ? 4 : 8 });
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="mcq">{t('cat_mcq')}</option>
                <option value="short">{t('cat_short')}</option>
                <option value="long">{t('cat_long')}</option>
              </select>
              <select
                value={qForm.difficulty}
                onChange={(e) => setQForm({ ...qForm, difficulty: e.target.value })}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="easy">{t('diff_easy')}</option>
                <option value="medium">{t('diff_medium')}</option>
                <option value="hard">{t('diff_hard')}</option>
              </select>
              <input
                type="number"
                min="1"
                value={qForm.marks}
                onChange={(e) => setQForm({ ...qForm, marks: e.target.value })}
                placeholder={t('marksLabel')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-num"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <textarea
                rows={2}
                placeholder={t('questionUr')}
                value={qForm.question_ur}
                onChange={(e) => setQForm({ ...qForm, question_ur: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-urdu-script"
              />
              <textarea
                rows={2}
                placeholder={t('questionEn')}
                value={qForm.question_en}
                onChange={(e) => setQForm({ ...qForm, question_en: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-ltr"
              />
            </div>

            {qForm.category === 'mcq' && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                {qForm.options.map((opt, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 p-2.5 space-y-1.5 bg-slate-50/50">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="radio"
                        name="correctOpt"
                        checked={Number(qForm.correct_option_idx) === idx}
                        onChange={() => setQForm({ ...qForm, correct_option_idx: idx })}
                      />
                      <span>{t('optionLabel')} {idx + 1}</span>
                    </label>
                    <input
                      placeholder="UR"
                      value={opt.ur}
                      onChange={(e) => {
                        const next = [...qForm.options];
                        next[idx] = { ...next[idx], ur: e.target.value };
                        setQForm({ ...qForm, options: next });
                      }}
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-urdu-script"
                    />
                    <input
                      placeholder="EN"
                      value={opt.en}
                      onChange={(e) => {
                        const next = [...qForm.options];
                        next[idx] = { ...next[idx], en: e.target.value };
                        setQForm({ ...qForm, options: next });
                      }}
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-ltr"
                    />
                  </div>
                ))}
              </div>
            )}

            <button type="submit" className="rounded-lg bg-academy-900 px-5 py-2 text-xs font-medium text-white hover:bg-academy-800">
              {t('addQuestion')}
            </button>
          </form>

          {/* Question List */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                {['', 'mcq', 'short', 'long'].map((cat) => (
                  <button
                    key={cat || 'all'}
                    type="button"
                    onClick={() => setQCategoryFilter(cat)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      qCategoryFilter === cat ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat === '' ? t('filterAll') : t(`cat_${cat}`)}
                  </button>
                ))}
              </div>

              <select
                value={qCourseFilter}
                onChange={(e) => setQCourseFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="">{t('filterAll')} — {t('courseLabel')}</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.code}</option>
                ))}
              </select>
            </div>

            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {filteredQuestions.map((q) => (
                <div key={q.id} className="flex items-start justify-between gap-4 p-4">
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-num font-semibold text-academy-800">{q.course_code}</span>
                      <span>·</span>
                      <span>{t(`cat_${q.category}`)}</span>
                      <span>·</span>
                      <span>{t(`diff_${q.difficulty}`)}</span>
                      <span>·</span>
                      <span className="font-num">{q.marks} {t('marksLabel')}</span>
                    </div>
                    <p className="font-urdu-script text-sm text-slate-900">{q.question_ur}</p>
                    <p className="font-en-script text-xs text-slate-600">{q.question_en}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteQuestion(q.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 shrink-0"
                    title={t('delete')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
