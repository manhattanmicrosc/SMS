import React, { useState, useEffect, useCallback } from 'react';
import {
  CalendarClock,
  CheckSquare,
  FileSpreadsheet,
  Printer,
  Save,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { DashboardShell } from '../components/DashboardShell.jsx';
import { ExamPaperPreview } from '../components/ExamPaperPreview.jsx';
import { useApp } from '../context/AppContext.jsx';
import { api } from '../services/api.js';
import { formatCurrency } from '../i18n/translations.js';

function TeacherNav({ activeTab, setActiveTab, closeMobile, t }) {
  const items = [
    { id: 'overview', label: t('tch_overview'), icon: CalendarClock },
    { id: 'attendance', label: t('tch_attendance'), icon: CheckSquare },
    { id: 'generator', label: t('tch_generator'), icon: FileSpreadsheet },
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

export function TeacherDashboard() {
  const { lang, t, showToast, setSchoolInfo } = useApp();
  const [activeTab, setActiveTab] = useState('overview');
  const [courses, setCourses] = useState([]);
  const [duesAlerts, setDuesAlerts] = useState([]);
  const [settings, setSettings] = useState(null);
  const [paperBank, setPaperBank] = useState([]);
  const [savedExams, setSavedExams] = useState([]);

  // Attendance State
  const [attCourseId, setAttCourseId] = useState('');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState([]);
  const [attLoading, setAttLoading] = useState(false);

  // Exam Generator State
  const [genCourseId, setGenCourseId] = useState('');
  const [selectionMode, setSelectionMode] = useState('checkbox'); // 'checkbox' | 'radio'
  const [selectedIds, setSelectedIds] = useState([]);
  const [radioSelections, setRadioSelections] = useState({ mcq: '', short: '', long: '' });
  const [examMeta, setExamMeta] = useState({
    title_ur: 'وسط سالہ امتحانی پرچہ',
    title_en: 'Mid-Term Examination Paper',
    exam_date: new Date().toISOString().slice(0, 10),
    duration_ur: '2 گھنٹے',
    duration_en: '2 Hours',
    language_mode: 'bilingual',
    instructions_ur: '',
    instructions_en: '',
  });

  const loadInitial = useCallback(async () => {
    try {
      const [crs, alerts, set, pb, exms] = await Promise.all([
        api.getCourses(true),
        api.getDuesAlerts(),
        api.getSettings(),
        api.getPaperBank({}),
        api.getExams(),
      ]);
      setCourses(crs);
      setDuesAlerts(alerts);
      setSettings(set);
      setSchoolInfo(set);
      setPaperBank(pb);
      setSavedExams(exms);
      setExamMeta((m) => ({
        ...m,
        duration_ur: set.default_time_ur || '2 گھنٹے',
        duration_en: set.default_time_en || '2 Hours',
        instructions_ur: set.instructions_ur || '',
        instructions_en: set.instructions_en || '',
      }));

      if (crs.length > 0) {
        setAttCourseId((p) => p || crs[0].id);
        setGenCourseId((p) => p || crs[0].id);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast, setSchoolInfo]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const loadAttendanceSheet = useCallback(async () => {
    if (!attCourseId) return;
    setAttLoading(true);
    try {
      const res = await api.getAttendanceSheet(attCourseId, attDate);
      setRoster(res.roster || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAttLoading(false);
    }
  }, [attCourseId, attDate, showToast]);

  useEffect(() => {
    if (activeTab === 'attendance' && attCourseId) {
      loadAttendanceSheet();
    }
  }, [activeTab, attCourseId, attDate, loadAttendanceSheet]);

  const setStudentStatus = (studentId, status) => {
    setRoster((prev) => prev.map((r) => (r.student_id === studentId ? { ...r, status } : r)));
  };

  const setStudentRemarks = (studentId, remarks) => {
    setRoster((prev) => prev.map((r) => (r.student_id === studentId ? { ...r, remarks } : r)));
  };

  const markAllPresent = () => {
    setRoster((prev) => prev.map((r) => ({ ...r, status: 'present' })));
  };

  const saveAttendance = async () => {
    try {
      await api.saveAttendanceBulk(
        attCourseId,
        attDate,
        roster.map((r) => ({ student_id: r.student_id, status: r.status, remarks: r.remarks }))
      );
      showToast(t('attendanceSavedMsg'), 'success');
      loadAttendanceSheet();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Exam Generator filtering & selection
  const courseQuestions = paperBank.filter((q) => !genCourseId || q.course_id === genCourseId);
  const mcqs = courseQuestions.filter((q) => q.category === 'mcq');
  const shorts = courseQuestions.filter((q) => q.category === 'short');
  const longs = courseQuestions.filter((q) => q.category === 'long');

  const activeQuestionIds =
    selectionMode === 'radio'
      ? [radioSelections.mcq, radioSelections.short, radioSelections.long].filter(Boolean)
      : selectedIds;

  const selectedQuestions = paperBank.filter((q) => activeQuestionIds.includes(q.id));
  const selectedCourseObj = courses.find((c) => c.id === genCourseId) || courses[0] || null;

  const toggleCheckbox = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSaveExam = async () => {
    if (!genCourseId || activeQuestionIds.length === 0) {
      showToast('Select at least one question first.', 'error');
      return;
    }
    try {
      await api.createExam({
        ...examMeta,
        course_id: genCourseId,
        question_ids: activeQuestionIds,
      });
      showToast(t('success'), 'success');
      const exms = await api.getExams();
      setSavedExams(exms);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const loadSavedExam = (exam) => {
    setGenCourseId(exam.course_id);
    setSelectionMode('checkbox');
    setSelectedIds(exam.question_ids || []);
    setExamMeta({
      title_ur: exam.title_ur,
      title_en: exam.title_en,
      exam_date: exam.exam_date,
      duration_ur: exam.duration_ur,
      duration_en: exam.duration_en,
      language_mode: exam.language_mode || 'bilingual',
      instructions_ur: exam.instructions_ur || '',
      instructions_en: exam.instructions_en || '',
    });
  };

  const handleDeleteExam = async (id) => {
    try {
      await api.deleteExam(id);
      setSavedExams((prev) => prev.filter((e) => e.id !== id));
      showToast(t('success'), 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <DashboardShell
      roleTitle={t('tch_header_title')}
      sidebarNav={(closeMobile) => (
        <TeacherNav activeTab={activeTab} setActiveTab={setActiveTab} closeMobile={closeMobile} t={t} />
      )}
    >
      {/* OVERVIEW / TODAY'S SCHEDULE & DUES ALERTS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">{t('assignedCourses')}</div>
              <div className="mt-2 text-2xl font-semibold font-num text-slate-900">{courses.length}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">{t('enrolledStudents')}</div>
              <div className="mt-2 text-2xl font-semibold font-num text-slate-900">
                {courses.reduce((sum, c) => sum + (c.enrolled_count || 0), 0)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">{t('pendingDuesAlerts')}</div>
              <div className="mt-2 text-2xl font-semibold font-num text-amber-700">{duesAlerts.length}</div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900 mb-3">{t('todaysSchedule')}</h2>
              {courses.length === 0 ? (
                <p className="text-sm text-slate-500 py-6">{t('noData')}</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {courses.map((c) => (
                    <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <div className="font-semibold text-sm text-slate-900">
                          {lang === 'ur' ? c.title_ur : c.title_en}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          <span className="font-num">{c.code}</span> · {c.class_name} ({c.section}) · {c.room} · {c.enrolled_count} {t('studentLabel')}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-num text-academy-800 font-medium">{c.schedule_time}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setAttCourseId(c.id);
                            setActiveTab('attendance');
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          {t('tch_attendance')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-3">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                <span>{t('pendingDuesAlerts')}</span>
              </h2>
              {duesAlerts.length === 0 ? (
                <p className="text-sm text-emerald-700 py-4">{t('st_paid')}</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {duesAlerts.map((d) => (
                    <div key={d.id} className="flex items-center justify-between py-2.5 gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">
                          {lang === 'ur' ? d.student_name_ur : d.student_name}
                        </div>
                        <div className="text-slate-500">
                          <span className="font-num">{d.roll_number}</span> · {d.class_name}-{d.section}
                        </div>
                      </div>
                      <div className="text-end shrink-0">
                        <div className="font-semibold tabular-nums text-red-700">
                          {formatCurrency(d.remaining, lang)}
                        </div>
                        <div className={d.status === 'overdue' ? 'text-red-600' : 'text-amber-700'}>
                          {t(`st_${d.status}`)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ATTENDANCE MARKING */}
      {activeTab === 'attendance' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={attCourseId}
                onChange={(e) => setAttCourseId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {lang === 'ur' ? c.title_ur : c.title_en}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-num"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={markAllPresent}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {t('markAllPresent')}
              </button>
              <button
                type="button"
                onClick={saveAttendance}
                disabled={roster.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-academy-900 px-4 py-2 text-xs font-medium text-white hover:bg-academy-800 disabled:opacity-50 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{t('bulkSaveAttendance')}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            {attLoading ? (
              <div className="p-6 text-sm text-slate-500">{t('loading')}</div>
            ) : roster.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">{t('noData')}</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">{t('rollNumber')}</th>
                    <th className="px-4 py-3 text-start font-medium">{t('studentLabel')}</th>
                    <th className="px-4 py-3 text-end font-medium">{t('attendanceLabel')} %</th>
                    <th className="px-4 py-3 text-center font-medium">{t('status')}</th>
                    <th className="px-4 py-3 text-start font-medium">{t('remarksLabel')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roster.map((r) => (
                    <tr key={r.student_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-num text-xs font-medium">{r.roll_number}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {lang === 'ur' ? r.full_name_ur : r.full_name}
                      </td>
                      <td className="px-4 py-3 text-end font-num text-xs">
                        <span className={r.summary.percentage < 75 ? 'text-red-700 font-semibold' : 'text-emerald-700'}>
                          {r.summary.percentage}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                          {['present', 'absent', 'late'].map((st) => {
                            const active = r.status === st;
                            const activeColor =
                              st === 'present'
                                ? 'bg-emerald-700 text-white'
                                : st === 'absent'
                                ? 'bg-red-700 text-white'
                                : 'bg-amber-600 text-white';
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setStudentStatus(r.student_id, st)}
                                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                                  active ? activeColor : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {t(`st_${st}`)}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          value={r.remarks}
                          onChange={(e) => setStudentRemarks(r.student_id, e.target.value)}
                          placeholder="..."
                          className="w-full max-w-[200px] rounded border border-slate-200 px-2.5 py-1 text-xs"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* EXAM PAPER GENERATOR & PRINT */}
      {activeTab === 'generator' && (
        <div className="space-y-6">
          {/* Controls (hidden during print) */}
          <div className="no-print grid xl:grid-cols-12 gap-5">
            <div className="xl:col-span-5 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="text-base font-semibold text-slate-900">{t('examGeneratorTitle')}</h2>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">{t('selectCourse')}</label>
                    <select
                      value={genCourseId}
                      onChange={(e) => {
                        setGenCourseId(e.target.value);
                        setSelectedIds([]);
                        setRadioSelections({ mcq: '', short: '', long: '' });
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>{c.code} · {c.class_name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">{t('paperLangMode')}</label>
                    <select
                      value={examMeta.language_mode}
                      onChange={(e) => setExamMeta({ ...examMeta, language_mode: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="bilingual">{t('modeBilingual')}</option>
                      <option value="ur">{t('modeUr')}</option>
                      <option value="en">{t('modeEn')}</option>
                    </select>
                  </div>
                </div>

                <input
                  value={examMeta.title_ur}
                  onChange={(e) => setExamMeta({ ...examMeta, title_ur: e.target.value })}
                  placeholder={t('examTitleUr')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-urdu-script"
                />
                <input
                  value={examMeta.title_en}
                  onChange={(e) => setExamMeta({ ...examMeta, title_en: e.target.value })}
                  placeholder={t('examTitleEn')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-ltr"
                />

                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="date"
                    value={examMeta.exam_date}
                    onChange={(e) => setExamMeta({ ...examMeta, exam_date: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-num"
                  />
                  <input
                    value={examMeta.duration_en}
                    onChange={(e) => setExamMeta({ ...examMeta, duration_en: e.target.value, duration_ur: e.target.value })}
                    placeholder={t('timeAllowed')}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>

                {/* Selection mode toggle: multi vs radio section-wise */}
                <div className="pt-1">
                  <div className="mb-1.5 text-xs font-medium text-slate-600">{t('selectionMode')}</div>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setSelectionMode('checkbox')}
                      className={`rounded-md px-2 py-1.5 text-xs font-medium ${
                        selectionMode === 'checkbox' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      {t('modeCheckbox')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectionMode('radio')}
                      className={`rounded-md px-2 py-1.5 text-xs font-medium ${
                        selectionMode === 'radio' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      {t('modeRadio')}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleSaveExam}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-academy-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-academy-800 whitespace-nowrap"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{t('saveExam')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-900 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>{t('print')}</span>
                  </button>
                </div>
              </div>

              {/* Paper Bank Question Picker */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 max-h-[540px] overflow-y-auto">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">{t('selectQuestions')}</h3>
                  <span className="text-xs font-num text-academy-700 font-semibold">
                    {activeQuestionIds.length} {t('selectedQuestionsCount')}
                  </span>
                </div>

                {[
                  { key: 'mcq', label: t('cat_mcq'), list: mcqs },
                  { key: 'short', label: t('cat_short'), list: shorts },
                  { key: 'long', label: t('cat_long'), list: longs },
                ].map((sec) => (
                  <div key={sec.key} className="space-y-2">
                    <div className="text-xs font-semibold text-slate-600 border-b border-slate-200 pb-1">
                      {sec.label} ({sec.list.length})
                    </div>
                    {sec.list.length === 0 ? (
                      <div className="text-xs text-slate-400">{t('noData')}</div>
                    ) : (
                      sec.list.map((q) => {
                        const checked =
                          selectionMode === 'radio'
                            ? radioSelections[sec.key] === q.id
                            : selectedIds.includes(q.id);
                        return (
                          <label
                            key={q.id}
                            className={`flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                              checked ? 'border-academy-600 bg-academy-50' : 'border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <input
                              type={selectionMode === 'radio' ? 'radio' : 'checkbox'}
                              name={`pick_${sec.key}`}
                              checked={checked}
                              onChange={() => {
                                if (selectionMode === 'radio') {
                                  setRadioSelections((prev) => ({ ...prev, [sec.key]: q.id }));
                                } else {
                                  toggleCheckbox(q.id);
                                }
                              }}
                              className="mt-1 shrink-0"
                            />
                            <div className="min-w-0 flex-1 text-xs">
                              <div className="font-urdu-script text-slate-900">{q.question_ur}</div>
                              <div className="font-en-script text-slate-500 mt-0.5">{q.question_en}</div>
                              <div className="mt-1 text-[11px] text-slate-500 font-num">
                                {q.marks} {t('marksLabel')} · {t(`diff_${q.difficulty}`)}
                              </div>
                            </div>
                          </label>
                        );
                      })
                    )}
                  </div>
                ))}
              </div>

              {/* Saved Exams List */}
              {savedExams.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <h3 className="text-xs font-semibold text-slate-700">{t('savedExams')}</h3>
                  {savedExams.map((ex) => (
                    <div key={ex.id} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b last:border-b-0 border-slate-100">
                      <button
                        type="button"
                        onClick={() => loadSavedExam(ex)}
                        className="text-start flex-1 truncate hover:text-academy-700 font-medium"
                      >
                        {lang === 'ur' ? ex.title_ur : ex.title_en} · <span className="font-num">{ex.total_marks}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteExam(ex.id)}
                        className="p-1 text-slate-400 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Live A4 Exam Paper Preview */}
            <div className="xl:col-span-7">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">{t('livePreview')}</span>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-academy-800 hover:underline"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{t('print')}</span>
                </button>
              </div>
              <ExamPaperPreview
                settings={settings}
                course={selectedCourseObj}
                titleUr={examMeta.title_ur}
                titleEn={examMeta.title_en}
                examDate={examMeta.exam_date}
                durationUr={examMeta.duration_ur}
                durationEn={examMeta.duration_en}
                languageMode={examMeta.language_mode}
                instructionsUr={examMeta.instructions_ur}
                instructionsEn={examMeta.instructions_en}
                questions={selectedQuestions}
              />
            </div>
          </div>

          {/* Dedicated Print-Only Output Container */}
          <div className="hidden print:block">
            <ExamPaperPreview
              settings={settings}
              course={selectedCourseObj}
              titleUr={examMeta.title_ur}
              titleEn={examMeta.title_en}
              examDate={examMeta.exam_date}
              durationUr={examMeta.duration_ur}
              durationEn={examMeta.duration_en}
              languageMode={examMeta.language_mode}
              instructionsUr={examMeta.instructions_ur}
              instructionsEn={examMeta.instructions_en}
              questions={selectedQuestions}
            />
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
