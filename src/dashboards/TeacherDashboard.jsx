
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  CalendarClock,
  CheckSquare,
  FileSpreadsheet,
  Printer,
  Save,
  Trash2,
  AlertCircle,
  BookOpen,
  Users,
  ClipboardList,
} from 'lucide-react';

import { DashboardShell } from '../components/DashboardShell.jsx';
import { ExamPaperPreview } from '../components/ExamPaperPreview.jsx';
import { RichContent } from '../components/RichQuestionEditor.jsx';
import { useApp } from '../context/AppContext.jsx';
import { api } from '../services/api.js';
import { formatCurrency } from '../i18n/translations.js';

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const today = () => {
  const date = new Date();
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );
  return localDate.toISOString().slice(0, 10);
};

const getList = (result, keys = []) => {
  if (Array.isArray(result)) return result;

  if (!result || typeof result !== 'object') return [];

  for (const key of keys) {
    if (Array.isArray(result[key])) return result[key];
  }

  if (result.data) {
    if (Array.isArray(result.data)) return result.data;

    for (const key of keys) {
      if (Array.isArray(result.data[key])) return result.data[key];
    }
  }

  return [];
};

const getObject = (result, keys = []) => {
  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    return {};
  }

  for (const key of keys) {
    if (
      result[key] &&
      typeof result[key] === 'object' &&
      !Array.isArray(result[key])
    ) {
      return result[key];
    }
  }

  if (
    result.data &&
    typeof result.data === 'object' &&
    !Array.isArray(result.data)
  ) {
    for (const key of keys) {
      if (
        result.data[key] &&
        typeof result.data[key] === 'object' &&
        !Array.isArray(result.data[key])
      ) {
        return result.data[key];
      }
    }

    return result.data;
  }

  return result;
};

const idEquals = (first, second) =>
  String(first ?? '') === String(second ?? '');

const EMPTY_EXAM_META = () => ({
  title_ur: 'وسط سالہ امتحانی پرچہ',
  title_en: 'Mid-Term Examination Paper',
  exam_date: today(),
  duration_ur: '2 گھنٹے',
  duration_en: '2 Hours',
  language_mode: 'bilingual',
  instructions_ur: '',
  instructions_en: '',
});

const EMPTY_RADIO_SELECTIONS = () => ({
  mcq: '',
  short: '',
  long: '',
});

/* -------------------------------------------------------------------------- */
/* Sidebar navigation                                                         */
/* -------------------------------------------------------------------------- */

function TeacherNav({
  activeTab,
  setActiveTab,
  closeMobile,
  t,
}) {
  const items = [
    {
      id: 'overview',
      label: t('tch_overview'),
      icon: CalendarClock,
    },
    {
      id: 'attendance',
      label: t('tch_attendance'),
      icon: CheckSquare,
    },
    {
      id: 'generator',
      label: t('tch_generator'),
      icon: FileSpreadsheet,
    },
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
              active
                ? 'bg-white/15 text-white'
                : 'text-teal-100/75 hover:bg-white/10 hover:text-white'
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

/* -------------------------------------------------------------------------- */
/* Reusable UI                                                                */
/* -------------------------------------------------------------------------- */

function StatCard({ icon: Icon, label, value, color = 'text-slate-900' }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="text-xs font-medium text-slate-500">{label}</div>
        <Icon className="h-4 w-4 text-slate-400" />
      </div>
      <div className={`mt-2 text-2xl font-semibold font-num ${color}`}>
        {value}
      </div>
    </div>
  );
}

function EmptyState({ message }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center text-sm text-slate-500">
      {message}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Teacher Dashboard                                                          */
/* -------------------------------------------------------------------------- */

export function TeacherDashboard() {
  const { lang, t, showToast, setSchoolInfo } = useApp();

  const [activeTab, setActiveTab] = useState('overview');

  const [courses, setCourses] = useState([]);
  const [duesAlerts, setDuesAlerts] = useState([]);
  const [settings, setSettings] = useState({});
  const [paperBank, setPaperBank] = useState([]);
  const [savedExams, setSavedExams] = useState([]);

  const [initialLoading, setInitialLoading] = useState(true);

  /* Attendance state */

  const [attCourseId, setAttCourseId] = useState('');
  const [attDate, setAttDate] = useState(today());
  const [roster, setRoster] = useState([]);
  const [attLoading, setAttLoading] = useState(false);
  const [attSaving, setAttSaving] = useState(false);

  /* Exam generator state */

  const [genCourseId, setGenCourseId] = useState('');
  const [selectionMode, setSelectionMode] = useState('checkbox');
  const [selectedIds, setSelectedIds] = useState([]);
  const [radioSelections, setRadioSelections] = useState(
    EMPTY_RADIO_SELECTIONS()
  );
  const [examMeta, setExamMeta] = useState(EMPTY_EXAM_META);
  const [examSaving, setExamSaving] = useState(false);

  /* ------------------------------------------------------------------------ */
  /* Initial data loading                                                     */
  /* ------------------------------------------------------------------------ */

  const loadInitial = useCallback(async () => {
    setInitialLoading(true);

    const results = await Promise.allSettled([
      api.getCourses(true),
      api.getDuesAlerts(),
      api.getSettings(),
      api.getPaperBank({}),
      api.getExams(),
    ]);

    const [
      coursesResult,
      alertsResult,
      settingsResult,
      questionsResult,
      examsResult,
    ] = results;

    const failures = [];

    if (coursesResult.status === 'fulfilled') {
      const list = getList(coursesResult.value, [
        'courses',
        'items',
      ]);

      setCourses(list);

      setAttCourseId((previous) => {
        if (list.some((course) => idEquals(course.id, previous))) {
          return previous;
        }

        return list[0]?.id ? String(list[0].id) : '';
      });

      setGenCourseId((previous) => {
        if (list.some((course) => idEquals(course.id, previous))) {
          return previous;
        }

        return list[0]?.id ? String(list[0].id) : '';
      });
    } else {
      failures.push('courses');
      setCourses([]);
    }

    if (alertsResult.status === 'fulfilled') {
      setDuesAlerts(
        getList(alertsResult.value, ['alerts', 'dues', 'items'])
      );
    } else {
      failures.push('dues alerts');
      setDuesAlerts([]);
    }

    if (settingsResult.status === 'fulfilled') {
      // Settings may legitimately be null when not configured yet.
      const loadedSettings = getObject(settingsResult.value, [
        'settings',
      ]);

      const safeSettings = loadedSettings || {};

      setSettings(safeSettings);

      if (Object.keys(safeSettings).length > 0) {
        setSchoolInfo(safeSettings);
      }

      setExamMeta((previous) => ({
        ...previous,
        duration_ur:
          safeSettings.default_time_ur || previous.duration_ur,
        duration_en:
          safeSettings.default_time_en || previous.duration_en,
        instructions_ur:
          safeSettings.instructions_ur || '',
        instructions_en:
          safeSettings.instructions_en || '',
      }));
    } else {
      failures.push('settings');
      setSettings({});
    }

    if (questionsResult.status === 'fulfilled') {
      setPaperBank(
        getList(questionsResult.value, [
          'questions',
          'paperBank',
          'items',
        ])
      );
    } else {
      failures.push('question bank');
      setPaperBank([]);
    }

    if (examsResult.status === 'fulfilled') {
      setSavedExams(
        getList(examsResult.value, ['exams', 'items'])
      );
    } else {
      failures.push('saved exams');
      setSavedExams([]);
    }

    if (failures.length > 0) {
      showToast(
        `Some dashboard data could not be loaded: ${failures.join(', ')}.`,
        'error'
      );
    }

    setInitialLoading(false);
  }, [showToast, setSchoolInfo]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  /* ------------------------------------------------------------------------ */
  /* Attendance                                                               */
  /* ------------------------------------------------------------------------ */

  const loadAttendanceSheet = useCallback(async () => {
    if (!attCourseId) {
      setRoster([]);
      return;
    }

    setAttLoading(true);

    try {
      const result = await api.getAttendanceSheet(
        String(attCourseId),
        attDate
      );

      const data = getObject(result, ['data']);
      setRoster(
        getList(data, ['roster', 'students', 'items'])
      );
    } catch (error) {
      showToast(
        error.message || 'Unable to load attendance sheet.',
        'error'
      );
      setRoster([]);
    } finally {
      setAttLoading(false);
    }
  }, [attCourseId, attDate, showToast]);

  useEffect(() => {
    if (activeTab === 'attendance') {
      loadAttendanceSheet();
    }
  }, [activeTab, loadAttendanceSheet]);

  const setStudentStatus = (studentId, status) => {
    setRoster((previous) =>
      previous.map((student) =>
        idEquals(student.student_id, studentId)
          ? { ...student, status }
          : student
      )
    );
  };

  const setStudentRemarks = (studentId, remarks) => {
    setRoster((previous) =>
      previous.map((student) =>
        idEquals(student.student_id, studentId)
          ? { ...student, remarks }
          : student
      )
    );
  };

  const markAllPresent = () => {
    setRoster((previous) =>
      previous.map((student) => ({
        ...student,
        status: 'present',
      }))
    );
  };

  const saveAttendance = async () => {
    if (!attCourseId || roster.length === 0) return;

    setAttSaving(true);

    try {
      await api.saveAttendanceBulk(
        String(attCourseId),
        attDate,
        roster.map((student) => ({
          student_id: student.student_id,
          status: student.status,
          remarks: student.remarks || '',
        }))
      );

      showToast(t('attendanceSavedMsg'), 'success');

      await loadAttendanceSheet();
    } catch (error) {
      showToast(
        error.message || 'Unable to save attendance.',
        'error'
      );
    } finally {
      setAttSaving(false);
    }
  };

  /* ------------------------------------------------------------------------ */
  /* Exam generator                                                           */
  /* ------------------------------------------------------------------------ */

  const courseQuestions = useMemo(
    () =>
      paperBank.filter(
        (question) =>
          !genCourseId ||
          idEquals(question.course_id, genCourseId)
      ),
    [paperBank, genCourseId]
  );

  const mcqs = useMemo(
    () => courseQuestions.filter((q) => q.category === 'mcq'),
    [courseQuestions]
  );

  const shorts = useMemo(
    () => courseQuestions.filter((q) => q.category === 'short'),
    [courseQuestions]
  );

  const longs = useMemo(
    () => courseQuestions.filter((q) => q.category === 'long'),
    [courseQuestions]
  );

  const activeQuestionIds = useMemo(() => {
    const ids =
      selectionMode === 'radio'
        ? Object.values(radioSelections).filter(Boolean)
        : selectedIds;

    return ids.map(String);
  }, [selectionMode, radioSelections, selectedIds]);

  const selectedQuestions = useMemo(
    () =>
      activeQuestionIds
        .map((id) =>
          paperBank.find((question) => idEquals(question.id, id))
        )
        .filter(Boolean),
    [paperBank, activeQuestionIds]
  );

  const selectedCourseObj =
    courses.find((course) => idEquals(course.id, genCourseId)) ||
    null;

  const toggleCheckbox = (id) => {
    const normalizedId = String(id);

    setSelectedIds((previous) =>
      previous.some((item) => idEquals(item, normalizedId))
        ? previous.filter((item) => !idEquals(item, normalizedId))
        : [...previous, normalizedId]
    );
  };

  const handleCourseChange = (courseId) => {
    setGenCourseId(String(courseId));
    setSelectedIds([]);
    setRadioSelections(EMPTY_RADIO_SELECTIONS());
  };

  const handleSaveExam = async () => {
    if (!genCourseId || activeQuestionIds.length === 0) {
      showToast('Select at least one question first.', 'error');
      return;
    }

    setExamSaving(true);

    try {
      await api.createExam({
        ...examMeta,
        course_id: String(genCourseId),
        question_ids: activeQuestionIds,
      });

      showToast(t('success'), 'success');

      const result = await api.getExams();

      setSavedExams(
        getList(result, ['exams', 'items'])
      );
    } catch (error) {
      showToast(
        error.message || 'Unable to save examination.',
        'error'
      );
    } finally {
      setExamSaving(false);
    }
  };

  const loadSavedExam = (exam) => {
    const courseId = String(exam.course_id || '');

    setGenCourseId(courseId);
    setSelectionMode('checkbox');

    setSelectedIds(
      (exam.question_ids || []).map((id) => String(id))
    );

    setRadioSelections(EMPTY_RADIO_SELECTIONS());

    setExamMeta({
      title_ur: exam.title_ur || '',
      title_en: exam.title_en || '',
      exam_date: exam.exam_date
        ? String(exam.exam_date).slice(0, 10)
        : today(),
      duration_ur: exam.duration_ur || '',
      duration_en: exam.duration_en || '',
      language_mode: exam.language_mode || 'bilingual',
      instructions_ur: exam.instructions_ur || '',
      instructions_en: exam.instructions_en || '',
    });

    setActiveTab('generator');
  };

  const handleDeleteExam = async (id) => {
    const confirmed = window.confirm(
      'Delete this saved examination?'
    );

    if (!confirmed) return;

    try {
      await api.deleteExam(id);

      setSavedExams((previous) =>
        previous.filter((exam) => !idEquals(exam.id, id))
      );

      showToast(t('success'), 'success');
    } catch (error) {
      showToast(
        error.message || 'Unable to delete examination.',
        'error'
      );
    }
  };

  /* ------------------------------------------------------------------------ */
  /* Derived overview data                                                    */
  /* ------------------------------------------------------------------------ */

  const enrolledStudents = courses.reduce(
    (total, course) =>
      total + (Number(course.enrolled_count) || 0),
    0
  );

  const courseTitle = (course) =>
    lang === 'ur'
      ? course.title_ur || course.title_en || course.code
      : course.title_en || course.title_ur || course.code;

  const studentName = (student) =>
    lang === 'ur'
      ? student.student_name_ur || student.full_name_ur ||
        student.student_name || student.full_name
      : student.student_name || student.full_name ||
        student.student_name_ur;

  /* ------------------------------------------------------------------------ */
  /* Loading state                                                            */
  /* ------------------------------------------------------------------------ */

  if (initialLoading) {
    return (
      <DashboardShell
        roleTitle={t('tch_header_title')}
        sidebarNav={(closeMobile) => (
          <TeacherNav
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            closeMobile={closeMobile}
            t={t}
          />
        )}
      >
        <div className="flex min-h-[300px] items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-academy-700 border-t-transparent" />
            <p className="mt-3 text-sm text-slate-500">
              {t('loading')}
            </p>
          </div>
        </div>
      </DashboardShell>
    );
  }

  /* ------------------------------------------------------------------------ */
  /* Dashboard                                                                */
  /* ------------------------------------------------------------------------ */

  return (
    <DashboardShell
      roleTitle={t('tch_header_title')}
      sidebarNav={(closeMobile) => (
        <TeacherNav
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          closeMobile={closeMobile}
          t={t}
        />
      )}
    >
      {/* ================================================================== */}
      {/* OVERVIEW                                                           */}
      {/* ================================================================== */}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              icon={BookOpen}
              label={t('assignedCourses')}
              value={courses.length}
            />

            <StatCard
              icon={Users}
              label={t('enrolledStudents')}
              value={enrolledStudents}
            />

            <StatCard
              icon={AlertCircle}
              label={t('pendingDuesAlerts')}
              value={duesAlerts.length}
              color="text-amber-700"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Assigned courses and schedule */}

            <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-slate-900">
                  {t('todaysSchedule')}
                </h2>

                <span className="text-xs text-slate-500">
                  {courses.length} {t('assignedCourses')}
                </span>
              </div>

              {courses.length === 0 ? (
                <EmptyState message={t('noData')} />
              ) : (
                <div className="divide-y divide-slate-100">
                  {courses.map((course) => (
                    <div
                      key={course.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900">
                          {courseTitle(course)}
                        </div>

                        <div className="mt-1 text-xs text-slate-500">
                          <span className="font-num">
                            {course.code}
                          </span>
                          {' · '}
                          {course.class_name}
                          {course.section
                            ? ` (${course.section})`
                            : ''}
                          {course.room ? ` · ${course.room}` : ''}
                          {' · '}
                          {Number(course.enrolled_count) || 0}
                          {' '}
                          {t('studentLabel')}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-xs font-medium text-academy-800">
                          {course.schedule_time || ''}
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            setAttCourseId(String(course.id));
                            setActiveTab('attendance');
                          }}
                          className="whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {t('tch_attendance')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Dues alerts */}

            <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
              <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                {t('pendingDuesAlerts')}
              </h2>

              {duesAlerts.length === 0 ? (
                <p className="py-4 text-sm text-emerald-700">
                  {t('st_paid')}
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {duesAlerts.map((due) => (
                    <div
                      key={due.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-900">
                          {studentName(due)}
                        </div>

                        <div className="text-slate-500">
                          <span className="font-num">
                            {due.roll_number}
                          </span>
                          {' · '}
                          {due.class_name}
                          {due.section ? `-${due.section}` : ''}
                        </div>
                      </div>

                      <div className="shrink-0 text-end">
                        <div className="font-semibold tabular-nums text-red-700">
                          {formatCurrency(
                            Number(due.remaining) || 0,
                            lang
                          )}
                        </div>

                        <div
                          className={
                            due.status === 'overdue'
                              ? 'text-red-600'
                              : 'text-amber-700'
                          }
                        >
                          {t(`st_${due.status}`)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* ATTENDANCE                                                         */}
      {/* ================================================================== */}

      {activeTab === 'attendance' && (
        <div className="space-y-4">
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={attCourseId}
                onChange={(event) =>
                  setAttCourseId(event.target.value)
                }
                disabled={courses.length === 0}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium disabled:bg-slate-100"
              >
                {courses.length === 0 && (
                  <option value="">No assigned courses</option>
                )}

                {courses.map((course) => (
                  <option key={course.id} value={String(course.id)}>
                    {course.code}
                    {' — '}
                    {courseTitle(course)}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={attDate}
                onChange={(event) => setAttDate(event.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-num"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={markAllPresent}
                disabled={roster.length === 0 || attLoading}
                className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {t('markAllPresent')}
              </button>

              <button
                type="button"
                onClick={saveAttendance}
                disabled={
                  roster.length === 0 ||
                  attLoading ||
                  attSaving
                }
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-academy-900 px-4 py-2 text-xs font-medium text-white hover:bg-academy-800 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {attSaving ? t('loading') : t('bulkSaveAttendance')}
              </button>
            </div>
          </section>

          <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            {attLoading ? (
              <div className="p-6 text-sm text-slate-500">
                {t('loading')}
              </div>
            ) : roster.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {courses.length === 0
                  ? 'No courses are assigned to this teacher.'
                  : t('noData')}
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">
                      {t('rollNumber')}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {t('studentLabel')}
                    </th>
                    <th className="px-4 py-3 text-end font-medium">
                      {t('attendanceLabel')} %
                    </th>
                    <th className="px-4 py-3 text-center font-medium">
                      {t('status')}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {t('remarksLabel')}
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {roster.map((student) => (
                    <tr
                      key={student.student_id}
                      className="hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 text-xs font-medium font-num">
                        {student.roll_number}
                      </td>

                      <td className="px-4 py-3 font-medium text-slate-900">
                        {lang === 'ur'
                          ? student.full_name_ur ||
                            student.full_name
                          : student.full_name ||
                            student.full_name_ur}
                      </td>

                      <td className="px-4 py-3 text-end text-xs font-num">
                        <span
                          className={
                            Number(student.summary?.percentage) < 75
                              ? 'font-semibold text-red-700'
                              : 'text-emerald-700'
                          }
                        >
                          {Number(student.summary?.percentage) || 0}%
                        </span>
                      </td>

                      <td className="px-4 py-3 text-center">
                        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                          {['present', 'absent', 'late'].map((status) => {
                            const active = student.status === status;

                            const activeColor =
                              status === 'present'
                                ? 'bg-emerald-700 text-white'
                                : status === 'absent'
                                  ? 'bg-red-700 text-white'
                                  : 'bg-amber-600 text-white';

                            return (
                              <button
                                key={status}
                                type="button"
                                onClick={() =>
                                  setStudentStatus(
                                    student.student_id,
                                    status
                                  )
                                }
                                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                                  active
                                    ? activeColor
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {t(`st_${status}`)}
                              </button>
                            );
                          })}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <input
                          value={student.remarks || ''}
                          onChange={(event) =>
                            setStudentRemarks(
                              student.student_id,
                              event.target.value
                            )
                          }
                          placeholder="..."
                          className="w-full max-w-[200px] rounded border border-slate-200 px-2.5 py-1 text-xs"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}

      {/* ================================================================== */}
      {/* EXAM GENERATOR                                                     */}
      {/* ================================================================== */}

      {activeTab === 'generator' && (
        <div className="space-y-6">
          <div className="no-print grid gap-5 xl:grid-cols-12">
            {/* Generator controls */}

            <div className="space-y-4 xl:col-span-5">
              <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="text-base font-semibold text-slate-900">
                  {t('examGeneratorTitle')}
                </h2>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      {t('selectCourse')}
                    </label>

                    <select
                      value={genCourseId}
                      onChange={(event) =>
                        handleCourseChange(event.target.value)
                      }
                      disabled={courses.length === 0}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs disabled:bg-slate-100"
                    >
                      {courses.length === 0 && (
                        <option value="">No assigned courses</option>
                      )}

                      {courses.map((course) => (
                        <option
                          key={course.id}
                          value={String(course.id)}
                        >
                          {course.code}
                          {' · '}
                          {course.class_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      {t('paperLangMode')}
                    </label>

                    <select
                      value={examMeta.language_mode}
                      onChange={(event) =>
                        setExamMeta((previous) => ({
                          ...previous,
                          language_mode: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="bilingual">
                        {t('modeBilingual')}
                      </option>
                      <option value="ur">{t('modeUr')}</option>
                      <option value="en">{t('modeEn')}</option>
                    </select>
                  </div>
                </div>

                <input
                  value={examMeta.title_ur}
                  onChange={(event) =>
                    setExamMeta((previous) => ({
                      ...previous,
                      title_ur: event.target.value,
                    }))
                  }
                  placeholder={t('examTitleUr')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-urdu-script"
                />

                <input
                  value={examMeta.title_en}
                  onChange={(event) =>
                    setExamMeta((previous) => ({
                      ...previous,
                      title_en: event.target.value,
                    }))
                  }
                  placeholder={t('examTitleEn')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-ltr"
                />

                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="date"
                    value={examMeta.exam_date}
                    onChange={(event) =>
                      setExamMeta((previous) => ({
                        ...previous,
                        exam_date: event.target.value,
                      }))
                    }
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-num"
                  />

                  <input
                    value={examMeta.duration_en}
                    onChange={(event) =>
                      setExamMeta((previous) => ({
                        ...previous,
                        duration_en: event.target.value,
                      }))
                    }
                    placeholder={t('timeAllowed')}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>

                <div className="pt-1">
                  <div className="mb-1.5 text-xs font-medium text-slate-600">
                    {t('selectionMode')}
                  </div>

                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setSelectionMode('checkbox')}
                      className={`rounded-md px-2 py-1.5 text-xs font-medium ${
                        selectionMode === 'checkbox'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      {t('modeCheckbox')}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectionMode('radio')}
                      className={`rounded-md px-2 py-1.5 text-xs font-medium ${
                        selectionMode === 'radio'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600'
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
                    disabled={
                      examSaving ||
                      !genCourseId ||
                      activeQuestionIds.length === 0
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-academy-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-academy-800 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {examSaving ? t('loading') : t('saveExam')}
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    {t('print')}
                  </button>
                </div>
              </section>

              {/* Question picker */}

              <section className="max-h-[540px] space-y-4 overflow-y-auto rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {t('selectQuestions')}
                  </h3>

                  <span className="text-xs font-semibold font-num text-academy-700">
                    {activeQuestionIds.length}
                    {' '}
                    {t('selectedQuestionsCount')}
                  </span>
                </div>

                {[
                  {
                    key: 'mcq',
                    label: t('cat_mcq'),
                    list: mcqs,
                  },
                  {
                    key: 'short',
                    label: t('cat_short'),
                    list: shorts,
                  },
                  {
                    key: 'long',
                    label: t('cat_long'),
                    list: longs,
                  },
                ].map((section) => (
                  <div key={section.key} className="space-y-2">
                    <div className="border-b border-slate-200 pb-1 text-xs font-semibold text-slate-600">
                      {section.label} ({section.list.length})
                    </div>

                    {section.list.length === 0 ? (
                      <div className="text-xs text-slate-400">
                        {t('noData')}
                      </div>
                    ) : (
                      section.list.map((question) => {
                        const checked =
                          selectionMode === 'radio'
                            ? idEquals(
                                radioSelections[section.key],
                                question.id
                              )
                            : selectedIds.some((id) =>
                                idEquals(id, question.id)
                              );

                        return (
                          <label
                            key={question.id}
                            className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 transition-colors ${
                              checked
                                ? 'border-academy-600 bg-academy-50'
                                : 'border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <input
                              type={
                                selectionMode === 'radio'
                                  ? 'radio'
                                  : 'checkbox'
                              }
                              name={`pick_${section.key}`}
                              checked={checked}
                              onChange={() => {
                                if (selectionMode === 'radio') {
                                  setRadioSelections((previous) => ({
                                    ...previous,
                                    [section.key]: String(question.id),
                                  }));
                                } else {
                                  toggleCheckbox(question.id);
                                }
                              }}
                              className="mt-1 shrink-0"
                            />

                            <div className="min-w-0 flex-1 text-xs">
                              <RichContent
                                html={question.question_ur}
                                className="font-urdu-script text-slate-900"
                              />

                              <RichContent
                                html={question.question_en}
                                className="mt-1 font-en-script text-slate-500"
                              />

                              <div className="mt-1 text-[11px] font-num text-slate-500">
                                {question.marks}
                                {' '}
                                {t('marksLabel')}
                                {' · '}
                                {t(`diff_${question.difficulty}`)}
                              </div>
                            </div>
                          </label>
                        );
                      })
                    )}
                  </div>
                ))}
              </section>

              {/* Saved exams */}

              {savedExams.length > 0 && (
                <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
                  <h3 className="text-xs font-semibold text-slate-700">
                    {t('savedExams')}
                  </h3>

                  {savedExams.map((exam) => (
                    <div
                      key={exam.id}
                      className="flex items-center justify-between gap-2 border-b border-slate-100 py-1.5 text-xs last:border-b-0"
                    >
                      <button
                        type="button"
                        onClick={() => loadSavedExam(exam)}
                        className="flex-1 truncate text-start font-medium hover:text-academy-700"
                      >
                        {lang === 'ur'
                          ? exam.title_ur
                          : exam.title_en}
                        {' · '}
                        <span className="font-num">
                          {exam.total_marks}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteExam(exam.id)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                        title="Delete exam"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </section>
              )}
            </div>

            {/* Live A4 preview */}

            <div className="xl:col-span-7">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  {t('livePreview')}
                </span>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-academy-800 hover:underline"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {t('print')}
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

          {/* Print-only paper */}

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

