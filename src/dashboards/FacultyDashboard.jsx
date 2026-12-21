
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  Wallet,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

import { DashboardShell } from '../components/DashboardShell.jsx';
import ExamPanel from '../components/ExamPanel.jsx';
import { useApp } from '../context/AppContext.jsx';
import { api } from '../services/api.js';
import { formatCurrency } from '../utils/formatCurrency.js';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'courses', label: 'Courses & Enrollment', icon: BookOpen },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'dues', label: 'Student Dues', icon: Wallet },
  { id: 'paperbank', label: 'Question Bank', icon: ClipboardList },
];

const PANEL =
  'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';

const INPUT =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-academy-600 focus:ring-2 focus:ring-academy-100';

const BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-academy-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-academy-800 disabled:cursor-not-allowed disabled:opacity-50';

const SECONDARY_BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50';

const DEFAULT_COURSE = {
  code: '',
  title_en: '',
  title_ur: '',
  class_name: 'Grade 9',
  section: 'A',
  credit_hours: 3,
  schedule_day: 'Mon - Fri',
  schedule_time: '09:00 - 09:50',
  room: 'Room 102',
  teacher_id: '',
};

const DEFAULT_STUDENT = {
  full_name: '',
  full_name_ur: '',
  roll_number: '',
  class_name: 'Grade 9',
  section: 'A',
  guardian_name: '',
  phone: '',
};

const DEFAULT_QUESTION_DUE = {
  student_id: '',
  title_en: 'Term 3 Tuition Fee',
  title_ur: 'تیسری سہ ماہی ٹیوشن فیس',
  amount_due: 15000,
  due_date: new Date().toISOString().slice(0, 10),
};

function FacultyNav({ activeTab, onChange, closeMobile }) {
  return (
    <nav className="space-y-1">
      {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
        const active = activeTab === id;

        return (
          <button
            key={id}
            type="button"
            onClick={() => {
              onChange(id);
              closeMobile?.();
            }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
              active
                ? 'bg-academy-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-academy-50 hover:text-academy-900'
            }`}
          >
            <Icon size={18} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}

function StatCard({ title, value, description, icon: Icon, color = 'teal' }) {
  const colors = {
    teal: 'bg-academy-50 text-academy-900',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    blue: 'bg-blue-50 text-blue-700',
  };

  return (
    <div className={PANEL}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
          {description && (
            <p className="mt-1 text-xs text-slate-500">{description}</p>
          )}
        </div>
        <div className={`rounded-xl p-3 ${colors[color] || colors.teal}`}>
          <Icon size={21} />
        </div>
      </div>
    </div>
  );
}

function SectionHeading({ title, description, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        {description && (
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

function EmptyState({ children }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
      {children}
    </div>
  );
}

function getList(result, keys = []) {
  if (Array.isArray(result)) return result;

  for (const key of keys) {
    if (Array.isArray(result?.[key])) return result[key];
  }

  return [];
}

function getSettingsObject(result) {
  return result?.settings ?? result?.data?.settings ?? result?.data ?? result ?? {};
}

export default function FacultyDashboard() {
  const { lang, t, showToast, setSchoolInfo } = useApp();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [courses, setCourses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [attendanceData, setAttendanceData] = useState({
    avg_percentage: 0,
    students: [],
  });
  const [duesData, setDuesData] = useState({
    totals: {},
    tree: [],
  });
  const [questions, setQuestions] = useState([]);
  const [settings, setSettings] = useState(null);

  const [attCourseFilter, setAttCourseFilter] = useState('');
  const [expandedClasses, setExpandedClasses] = useState({});
  const [expandedSections, setExpandedSections] = useState({});
  const [payAmounts, setPayAmounts] = useState({});

  const [courseForm, setCourseForm] = useState(DEFAULT_COURSE);
  const [studentForm, setStudentForm] = useState(DEFAULT_STUDENT);
  const [enrollForm, setEnrollForm] = useState({
    student_id: '',
    course_id: '',
  });
  const [dueForm, setDueForm] = useState(DEFAULT_QUESTION_DUE);

  const isUrdu = lang === 'ur';

  const notifyError = useCallback(
    (error, fallback = 'Something went wrong.') => {
      showToast(error?.message || fallback, 'error');
    },
    [showToast]
  );

  // Initial dashboard data. No manual refresh button is required.
  const loadAll = useCallback(async () => {
    setLoading(true);

    const results = await Promise.allSettled([
      api.getCourses(false),
      api.getTeachers(),
      api.getStudents(),
      api.getDuesTree(),
      api.getPaperBank({}),
      api.getSettings(),
    ]);

    const [
      coursesResult,
      teachersResult,
      studentsResult,
      duesResult,
      questionsResult,
      settingsResult,
    ] = results;

    const failures = [];

    if (coursesResult.status === 'fulfilled') {
      const list = getList(coursesResult.value, ['courses', 'items']);
      setCourses(list);

      if (list.length) {
        setEnrollForm((previous) => ({
          ...previous,
          course_id: previous.course_id || String(list[0].id),
        }));
      }
    } else {
      failures.push('courses');
    }

    if (teachersResult.status === 'fulfilled') {
      setTeachers(getList(teachersResult.value, ['teachers', 'items']));
    } else {
      failures.push('teachers');
    }

    if (studentsResult.status === 'fulfilled') {
      const list = getList(studentsResult.value, ['students', 'items']);
      setStudents(list);

      if (list.length) {
        setEnrollForm((previous) => ({
          ...previous,
          student_id: previous.student_id || String(list[0].id),
        }));

        setDueForm((previous) => ({
          ...previous,
          student_id: previous.student_id || String(list[0].id),
        }));
      }
    } else {
      failures.push('students');
    }

    if (duesResult.status === 'fulfilled') {
      setDuesData(duesResult.value || { totals: {}, tree: [] });
    } else {
      failures.push('dues');
    }

    if (questionsResult.status === 'fulfilled') {
      setQuestions(
        getList(questionsResult.value, ['questions', 'items'])
      );
    } else {
      failures.push('question bank');
    }

    if (settingsResult.status === 'fulfilled') {
      const nextSettings = getSettingsObject(settingsResult.value);
      setSettings(nextSettings);
      setSchoolInfo?.(nextSettings);
    } else {
      setSettings({});
      failures.push('school settings');
    }

    if (failures.length) {
      showToast(
        `Some dashboard data could not be loaded: ${failures.join(', ')}.`,
        'error'
      );
    }

    setLoading(false);
  }, [setSchoolInfo, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Attendance is reloaded automatically when its course filter changes.
  useEffect(() => {
    let active = true;

    async function loadAttendance() {
      try {
        const result = await api.getAttendanceSummary({
          course_id: attCourseFilter,
        });

        if (active) {
          setAttendanceData(
            result || { avg_percentage: 0, students: [] }
          );
        }
      } catch (error) {
        if (active) notifyError(error, 'Unable to load attendance.');
      }
    }

    loadAttendance();

    return () => {
      active = false;
    };
  }, [attCourseFilter, notifyError]);

  const refreshCourses = useCallback(async () => {
    const result = await api.getCourses(false);
    const list = getList(result, ['courses', 'items']);
    setCourses(list);
    return list;
  }, []);

  const refreshStudents = useCallback(async () => {
    const result = await api.getStudents();
    const list = getList(result, ['students', 'items']);
    setStudents(list);
    return list;
  }, []);

  const refreshDues = useCallback(async () => {
    const result = await api.getDuesTree();
    setDuesData(result || { totals: {}, tree: [] });
    return result;
  }, []);

  const refreshQuestions = useCallback(async () => {
    const result = await api.getPaperBank({});
    const list = getList(result, ['questions', 'items']);
    setQuestions(list);
    return list;
  }, []);

  const mcqCount = useMemo(
    () => questions.filter((question) => question.category === 'mcq').length,
    [questions]
  );

  const shortCount = useMemo(
    () => questions.filter((question) => question.category === 'short').length,
    [questions]
  );

  const longCount = useMemo(
    () => questions.filter((question) => question.category === 'long').length,
    [questions]
  );

  // ---------------- COURSE MANAGEMENT ----------------

  const handleAddCourse = async (event) => {
    event.preventDefault();
    setSaving(true);

    try {
      const payload = {
        ...courseForm,
        code: courseForm.code.trim().toUpperCase(),
        title_en: courseForm.title_en.trim(),
        title_ur: courseForm.title_ur.trim(),
        class_name: courseForm.class_name.trim(),
        section: courseForm.section.trim().toUpperCase(),
        credit_hours: Number(courseForm.credit_hours),
        teacher_id: courseForm.teacher_id || null,
      };

      await api.createCourse(payload);
      await refreshCourses();

      setCourseForm(DEFAULT_COURSE);
      showToast(t('success'), 'success');
    } catch (error) {
      notifyError(error, 'Unable to create course.');
    } finally {
      setSaving(false);
    }
  };

  const handleAssignTeacher = async (courseId, teacherId) => {
    try {
      const updated = await api.updateCourse(courseId, {
        teacher_id: teacherId || null,
      });

      // Update local state immediately using the API response.
      setCourses((previous) =>
        previous.map((course) =>
          String(course.id) === String(courseId)
            ? { ...course, ...updated, teacher_id: teacherId || null }
            : course
        )
      );

      // Reload to obtain the joined teacher name from the database.
      await refreshCourses();
      showToast(t('success'), 'success');
    } catch (error) {
      notifyError(error, 'Unable to assign teacher.');
    }
  };

  const handleDeleteCourse = async (courseId) => {
    const confirmed = window.confirm(
      'Delete this course? Its related enrollments, attendance, and question-bank records may also be deleted.'
    );

    if (!confirmed) return;

    try {
      await api.deleteCourse(courseId);

      setCourses((previous) =>
        previous.filter(
          (course) => String(course.id) !== String(courseId)
        )
      );

      setEnrollForm((previous) => ({
        ...previous,
        course_id:
          String(previous.course_id) === String(courseId) ? '' : previous.course_id,
      }));

      await refreshQuestions();
      showToast(t('success'), 'success');
    } catch (error) {
      notifyError(error, 'Unable to delete course.');
    }
  };

  // ---------------- STUDENT MANAGEMENT ----------------

  const handleAddStudent = async (event) => {
    event.preventDefault();
    setSaving(true);

    try {
      const created = await api.createStudent(studentForm);

      if (created?.id) {
        setStudents((previous) => [...previous, created]);
      } else {
        await refreshStudents();
      }

      setStudentForm(DEFAULT_STUDENT);
      showToast(t('success'), 'success');
    } catch (error) {
      notifyError(error, 'Unable to add student.');
    } finally {
      setSaving(false);
    }
  };

  const handleEnroll = async (event) => {
    event.preventDefault();

    if (!enrollForm.student_id || !enrollForm.course_id) {
      showToast('Select both a student and a course.', 'error');
      return;
    }

    setSaving(true);

    try {
      await api.enrollStudent(
        enrollForm.student_id,
        enrollForm.course_id
      );

      await refreshCourses();
      showToast(t('success'), 'success');
    } catch (error) {
      notifyError(error, 'Unable to enroll student.');
    } finally {
      setSaving(false);
    }
  };

  // ---------------- DUES AND PAYMENTS ----------------

  const handleCreateDue = async (event) => {
    event.preventDefault();
    setSaving(true);

    try {
      await api.createDue({
        ...dueForm,
        amount_due: Number(dueForm.amount_due),
      });

      await refreshDues();
      showToast(t('success'), 'success');
    } catch (error) {
      notifyError(error, 'Unable to create challan.');
    } finally {
      setSaving(false);
    }
  };

  const handlePayDue = async (dueId, remaining) => {
    const amount = Number(payAmounts[dueId] || remaining);

    if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) {
      showToast('Enter a valid payment amount.', 'error');
      return;
    }

    try {
      await api.payDue(dueId, amount);

      setPayAmounts((previous) => ({
        ...previous,
        [dueId]: '',
      }));

      await refreshDues();
      showToast(t('success'), 'success');
    } catch (error) {
      notifyError(error, 'Unable to record payment.');
    }
  };

  // ---------------- OVERVIEW ----------------

  const renderOverview = () => (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {t('faculty_dashboard')}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Your teaching, attendance, finance, and examination overview.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title={t('totalCourses')}
          value={courses.length}
          icon={BookOpen}
          color="teal"
        />
        <StatCard
          title={t('enrolledStudents')}
          value={students.length}
          icon={GraduationCap}
          color="emerald"
        />
        <StatCard
          title={t('avgAttendance')}
          value={`${attendanceData.avg_percentage || 0}%`}
          icon={CalendarCheck}
          color="blue"
        />
        <StatCard
          title={t('pendingDues')}
          value={formatCurrency(duesData.totals?.total_pending || 0)}
          icon={Wallet}
          color="amber"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className={PANEL}>
          <SectionHeading
            title={t('fac_courses')}
            description="Your available courses."
            action={
              <button
                type="button"
                onClick={() => setActiveTab('courses')}
                className={BUTTON}
              >
                <Plus size={16} />
                {t('addCourse')}
              </button>
            }
          />

          {courses.length === 0 ? (
            <EmptyState>
              No courses have been created yet. Open Courses & Enrollment to add your first course.
            </EmptyState>
          ) : (
            <div className="divide-y divide-slate-100">
              {courses.slice(0, 5).map((course) => (
                <div
                  key={course.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-800">
                      {isUrdu
                        ? course.title_ur || course.title_en
                        : course.title_en}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {course.code} · {course.class_name} ({course.section})
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-500">
                    {course.enrolled_count || 0} {t('studentLabel')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className={PANEL}>
          <SectionHeading
            title={t('paperBankTitle')}
            description="Questions available for examination papers."
            action={
              <button
                type="button"
                onClick={() => setActiveTab('paperbank')}
                className={SECONDARY_BUTTON}
              >
                Manage Questions
              </button>
            }
          />

          <div className="grid grid-cols-3 gap-3 text-center">
            {[
              [t('cat_mcq'), mcqCount],
              [t('cat_short'), shortCount],
              [t('cat_long'), longCount],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-academy-50 p-4">
                <p className="text-2xl font-bold text-academy-900">{value}</p>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );

  // ---------------- COURSES AND ENROLLMENT ----------------

  const renderCourses = () => (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {t('fac_courses')}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Create courses, assign teachers, add students, and manage enrollments.
        </p>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <form onSubmit={handleAddCourse} className={`${PANEL} space-y-3`}>
          <h3 className="flex items-center gap-2 font-bold text-slate-900">
            <Plus size={18} className="text-academy-700" />
            {t('addCourse')}
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <input
              required
              className={INPUT}
              placeholder={t('courseCode')}
              value={courseForm.code}
              onChange={(event) =>
                setCourseForm((previous) => ({
                  ...previous,
                  code: event.target.value,
                }))
              }
            />
            <input
              required
              className={INPUT}
              placeholder={t('classLabel')}
              value={courseForm.class_name}
              onChange={(event) =>
                setCourseForm((previous) => ({
                  ...previous,
                  class_name: event.target.value,
                }))
              }
            />
          </div>

          <input
            required
            className={INPUT}
            placeholder={t('courseTitleEn')}
            value={courseForm.title_en}
            onChange={(event) =>
              setCourseForm((previous) => ({
                ...previous,
                title_en: event.target.value,
              }))
            }
          />

          <input
            className={`${INPUT} font-urdu-script`}
            placeholder={t('courseTitleUr')}
            value={courseForm.title_ur}
            onChange={(event) =>
              setCourseForm((previous) => ({
                ...previous,
                title_ur: event.target.value,
              }))
            }
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              className={INPUT}
              placeholder={t('sectionLabel')}
              value={courseForm.section}
              onChange={(event) =>
                setCourseForm((previous) => ({
                  ...previous,
                  section: event.target.value,
                }))
              }
            />
            <input
              type="number"
              min="1"
              max="8"
              className={INPUT}
              placeholder="Credit hours"
              value={courseForm.credit_hours}
              onChange={(event) =>
                setCourseForm((previous) => ({
                  ...previous,
                  credit_hours: event.target.value,
                }))
              }
            />
          </div>

          <input
            className={INPUT}
            placeholder="Schedule days"
            value={courseForm.schedule_day}
            onChange={(event) =>
              setCourseForm((previous) => ({
                ...previous,
                schedule_day: event.target.value,
              }))
            }
          />

          <input
            className={INPUT}
            placeholder={t('scheduleTime')}
            value={courseForm.schedule_time}
            onChange={(event) =>
              setCourseForm((previous) => ({
                ...previous,
                schedule_time: event.target.value,
              }))
            }
          />

          <input
            className={INPUT}
            placeholder="Room"
            value={courseForm.room}
            onChange={(event) =>
              setCourseForm((previous) => ({
                ...previous,
                room: event.target.value,
              }))
            }
          />

          <select
            className={INPUT}
            value={courseForm.teacher_id}
            onChange={(event) =>
              setCourseForm((previous) => ({
                ...previous,
                teacher_id: event.target.value,
              }))
            }
          >
            <option value="">{t('assignTeacher')}</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {isUrdu
                  ? teacher.full_name_ur || teacher.full_name
                  : teacher.full_name}
              </option>
            ))}
          </select>

          <button type="submit" disabled={saving} className={`${BUTTON} w-full`}>
            <Plus size={16} />
            {saving ? t('loading') : t('addCourse')}
          </button>
        </form>

        <form onSubmit={handleEnroll} className={`${PANEL} space-y-3`}>
          <h3 className="font-bold text-slate-900">{t('enrollStudent')}</h3>

          <label className="block text-xs font-semibold text-slate-500">
            {t('studentLabel')}
          </label>
          <select
            required
            className={INPUT}
            value={enrollForm.student_id}
            onChange={(event) =>
              setEnrollForm((previous) => ({
                ...previous,
                student_id: event.target.value,
              }))
            }
          >
            <option value="">Select student</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {student.roll_number} —{' '}
                {isUrdu
                  ? student.full_name_ur || student.full_name
                  : student.full_name}
              </option>
            ))}
          </select>

          <label className="block text-xs font-semibold text-slate-500">
            {t('courseLabel')}
          </label>
          <select
            required
            className={INPUT}
            value={enrollForm.course_id}
            onChange={(event) =>
              setEnrollForm((previous) => ({
                ...previous,
                course_id: event.target.value,
              }))
            }
          >
            <option value="">Select course</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.code} — {course.title_en}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={saving || !students.length || !courses.length}
            className={`${BUTTON} w-full`}
          >
            {t('enrollStudent')}
          </button>

          {!students.length && (
            <p className="text-xs text-amber-700">
              Add a student before creating an enrollment.
            </p>
          )}
          {!courses.length && (
            <p className="text-xs text-amber-700">
              Create a course before enrolling students.
            </p>
          )}
        </form>

        <form onSubmit={handleAddStudent} className={`${PANEL} space-y-3`}>
          <h3 className="font-bold text-slate-900">{t('addStudent')}</h3>

          <div className="grid grid-cols-2 gap-2">
            <input
              required
              className={INPUT}
              placeholder={t('rollNumber')}
              value={studentForm.roll_number}
              onChange={(event) =>
                setStudentForm((previous) => ({
                  ...previous,
                  roll_number: event.target.value,
                }))
              }
            />
            <input
              required
              className={INPUT}
              placeholder={t('classLabel')}
              value={studentForm.class_name}
              onChange={(event) =>
                setStudentForm((previous) => ({
                  ...previous,
                  class_name: event.target.value,
                }))
              }
            />
          </div>

          <input
            required
            className={INPUT}
            placeholder={t('fullNameEn')}
            value={studentForm.full_name}
            onChange={(event) =>
              setStudentForm((previous) => ({
                ...previous,
                full_name: event.target.value,
              }))
            }
          />

          <input
            className={`${INPUT} font-urdu-script`}
            placeholder={t('fullNameUr')}
            value={studentForm.full_name_ur}
            onChange={(event) =>
              setStudentForm((previous) => ({
                ...previous,
                full_name_ur: event.target.value,
              }))
            }
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              className={INPUT}
              placeholder={t('sectionLabel')}
              value={studentForm.section}
              onChange={(event) =>
                setStudentForm((previous) => ({
                  ...previous,
                  section: event.target.value,
                }))
              }
            />
            <input
              className={INPUT}
              placeholder="Phone"
              value={studentForm.phone}
              onChange={(event) =>
                setStudentForm((previous) => ({
                  ...previous,
                  phone: event.target.value,
                }))
              }
            />
          </div>

          <input
            className={INPUT}
            placeholder={t('guardianName')}
            value={studentForm.guardian_name}
            onChange={(event) =>
              setStudentForm((previous) => ({
                ...previous,
                guardian_name: event.target.value,
              }))
            }
          />

          <button type="submit" disabled={saving} className={`${BUTTON} w-full`}>
            {t('addStudent')}
          </button>
        </form>
      </div>

      <section className={PANEL}>
        <SectionHeading
          title="Course Management"
          description="Assign or change teachers and remove courses."
        />

        {courses.length === 0 ? (
          <EmptyState>
            No courses exist yet. Use the Add Course form above to create one.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-sm">
              <thead className="bg-academy-50 text-left text-xs font-semibold uppercase tracking-wide text-academy-900">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Class / Section</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3">Teacher</th>
                  <th className="px-4 py-3 text-center">Students</th>
                  <th className="px-4 py-3 text-end">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {courses.map((course) => (
                  <tr key={course.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {course.code}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">
                        {isUrdu
                          ? course.title_ur || course.title_en
                          : course.title_en}
                      </p>
                      <p className="text-xs text-slate-500">
                        {isUrdu ? course.title_en : course.title_ur}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {course.class_name} · {course.section}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{course.schedule_day}</div>
                      <div>{course.schedule_time}</div>
                      <div>{course.room}</div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        className="max-w-[180px] rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs"
                        value={course.teacher_id || ''}
                        onChange={(event) =>
                          handleAssignTeacher(course.id, event.target.value)
                        }
                      >
                        <option value="">Unassigned</option>
                        {teachers.map((teacher) => (
                          <option key={teacher.id} value={teacher.id}>
                            {isUrdu
                              ? teacher.full_name_ur || teacher.full_name
                              : teacher.full_name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-slate-700">
                      {course.enrolled_count || 0}
                    </td>
                    <td className="px-4 py-3 text-end">
                      <button
                        type="button"
                        onClick={() => handleDeleteCourse(course.id)}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-700"
                        title={t('delete')}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );

  // ---------------- ATTENDANCE ----------------

  const renderAttendance = () => {
    const attendanceStudents = Array.isArray(attendanceData?.students)
      ? attendanceData.students
      : [];

    return (
      <section className={PANEL}>
        <SectionHeading
          title={t('attendanceBreakdown')}
          description={`${t('avgAttendance')}: ${attendanceData.avg_percentage || 0}%`}
          action={
            <select
              className={`${INPUT} min-w-[200px]`}
              value={attCourseFilter}
              onChange={(event) => setAttCourseFilter(event.target.value)}
            >
              <option value="">{t('filterAll')} — {t('courseLabel')}</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} · {course.title_en}
                </option>
              ))}
            </select>
          }
        />

        {attendanceStudents.length === 0 ? (
          <EmptyState>No attendance records are available.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-sm">
              <thead className="bg-academy-50 text-left text-xs font-semibold uppercase tracking-wide text-academy-900">
                <tr>
                  <th className="px-4 py-3">{t('rollNumber')}</th>
                  <th className="px-4 py-3">{t('studentLabel')}</th>
                  <th className="px-4 py-3">{t('classLabel')}</th>
                  <th className="px-4 py-3 text-end">{t('st_present')}</th>
                  <th className="px-4 py-3 text-end">{t('st_late')}</th>
                  <th className="px-4 py-3 text-end">{t('st_absent')}</th>
                  <th className="px-4 py-3 text-end">{t('attendanceLabel')} %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendanceStudents.map((student) => {
                  const low = Number(student.percentage) < 75;

                  return (
                    <tr key={student.student_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium">
                        {student.roll_number}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {isUrdu
                          ? student.full_name_ur || student.full_name
                          : student.full_name}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {student.class_name} · {student.section}
                      </td>
                      <td className="px-4 py-3 text-end text-emerald-700">
                        {student.present || 0}
                      </td>
                      <td className="px-4 py-3 text-end text-amber-700">
                        {student.late || 0}
                      </td>
                      <td className="px-4 py-3 text-end text-rose-700">
                        {student.absent || 0}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <span
                          className={`font-bold ${
                            low ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {student.percentage || 0}%
                        </span>
                        {low && (
                          <p className="mt-1 text-[11px] text-rose-600">
                            {t('lowAttendanceAlert')}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  };

  // ---------------- DUES ----------------

  const renderDues = () => {
    const totals = duesData?.totals || {};
    const tree = Array.isArray(duesData?.tree) ? duesData.tree : [];

    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={t('totalBilled')}
            value={formatCurrency(totals.total_due || 0)}
            icon={Wallet}
          />
          <StatCard
            title={t('collectedDues')}
            value={formatCurrency(totals.total_collected || 0)}
            icon={Wallet}
            color="emerald"
          />
          <StatCard
            title={t('pendingDues')}
            value={formatCurrency(totals.total_pending || 0)}
            icon={Wallet}
            color="amber"
          />
          <StatCard
            title={t('overdueChallans')}
            value={totals.overdue_count || 0}
            icon={ClipboardList}
            color="rose"
          />
        </div>

        <form onSubmit={handleCreateDue} className={PANEL}>
          <h3 className="mb-4 font-bold text-slate-900">
            {t('addChallan')}
          </h3>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <select
              required
              className={INPUT}
              value={dueForm.student_id}
              onChange={(event) =>
                setDueForm((previous) => ({
                  ...previous,
                  student_id: event.target.value,
                }))
              }
            >
              <option value="">Select student</option>
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.roll_number} — {student.full_name}
                </option>
              ))}
            </select>

            <input
              required
              className={INPUT}
              placeholder={t('feeTitleEn')}
              value={dueForm.title_en}
              onChange={(event) =>
                setDueForm((previous) => ({
                  ...previous,
                  title_en: event.target.value,
                }))
              }
            />

            <input
              className={INPUT}
              placeholder={t('feeTitleUr')}
              value={dueForm.title_ur}
              onChange={(event) =>
                setDueForm((previous) => ({
                  ...previous,
                  title_ur: event.target.value,
                }))
              }
            />

            <input
              required
              type="number"
              min="1"
              className={INPUT}
              placeholder={t('amountDue')}
              value={dueForm.amount_due}
              onChange={(event) =>
                setDueForm((previous) => ({
                  ...previous,
                  amount_due: event.target.value,
                }))
              }
            />

            <input
              required
              type="date"
              className={INPUT}
              value={dueForm.due_date}
              onChange={(event) =>
                setDueForm((previous) => ({
                  ...previous,
                  due_date: event.target.value,
                }))
              }
            />
          </div>

          <button
            type="submit"
            disabled={saving || !students.length}
            className={`${BUTTON} mt-4`}
          >
            {t('addChallan')}
          </button>
        </form>

        <section className={PANEL}>
          <SectionHeading
            title={t('duesTreeTitle')}
            description="Class → Section → Student fee records."
          />

          {tree.length === 0 ? (
            <EmptyState>{t('noData')}</EmptyState>
          ) : (
            <div className="space-y-3">
              {tree.map((classNode) => {
                const classOpen = Boolean(
                  expandedClasses[classNode.class_name]
                );

                return (
                  <div
                    key={classNode.class_name}
                    className="overflow-hidden rounded-xl border border-slate-200"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedClasses((previous) => ({
                          ...previous,
                          [classNode.class_name]: !previous[classNode.class_name],
                        }))
                      }
                      className="flex w-full items-center justify-between gap-3 bg-slate-50 px-4 py-3 text-start hover:bg-slate-100"
                    >
                      <span className="flex items-center gap-2 font-bold text-slate-800">
                        {classOpen ? (
                          <ChevronDown size={17} />
                        ) : (
                          <ChevronRight size={17} />
                        )}
                        {classNode.class_name}
                      </span>

                      <span className="flex flex-wrap justify-end gap-3 text-xs">
                        <span className="text-emerald-700">
                          {formatCurrency(classNode.total_collected || 0)}
                        </span>
                        <span className="font-semibold text-amber-700">
                          {formatCurrency(classNode.total_pending || 0)}
                        </span>
                      </span>
                    </button>

                    {classOpen && (
                      <div className="space-y-2 bg-white p-3">
                        {(classNode.sections || []).map((sectionNode) => {
                          const sectionKey =
                            `${classNode.class_name}__${sectionNode.section}`;
                          const sectionOpen = Boolean(
                            expandedSections[sectionKey]
                          );

                          return (
                            <div
                              key={sectionKey}
                              className="overflow-hidden rounded-lg border border-slate-200"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSections((previous) => ({
                                    ...previous,
                                    [sectionKey]: !previous[sectionKey],
                                  }))
                                }
                                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start text-sm hover:bg-slate-50"
                              >
                                <span className="flex items-center gap-2 font-semibold text-slate-700">
                                  {sectionOpen ? (
                                    <ChevronDown size={15} />
                                  ) : (
                                    <ChevronRight size={15} />
                                  )}
                                  {t('sectionLabel')} {sectionNode.section}
                                  <span className="text-xs text-slate-400">
                                    · {(sectionNode.students || []).length}
                                  </span>
                                </span>

                                <span className="flex gap-3 text-xs">
                                  <span className="text-emerald-700">
                                    {formatCurrency(
                                      sectionNode.total_collected || 0
                                    )}
                                  </span>
                                  <span className="font-semibold text-amber-700">
                                    {formatCurrency(
                                      sectionNode.total_pending || 0
                                    )}
                                  </span>
                                </span>
                              </button>

                              {sectionOpen && (
                                <div className="overflow-x-auto border-t border-slate-100">
                                  <table className="w-full min-w-[850px] text-xs">
                                    <thead className="bg-slate-50 text-slate-500">
                                      <tr>
                                        <th className="px-3 py-3 text-start">
                                          {t('rollNumber')}
                                        </th>
                                        <th className="px-3 py-3 text-start">
                                          {t('studentLabel')}
                                        </th>
                                        <th className="px-3 py-3 text-start">
                                          {t('feeTitleEn')}
                                        </th>
                                        <th className="px-3 py-3 text-end">
                                          {t('amountDue')}
                                        </th>
                                        <th className="px-3 py-3 text-end">
                                          {t('paidAmount')}
                                        </th>
                                        <th className="px-3 py-3 text-end">
                                          {t('remaining')}
                                        </th>
                                        <th className="px-3 py-3 text-start">
                                          {t('status')}
                                        </th>
                                        <th className="px-3 py-3 text-end">
                                          {t('recordPayment')}
                                        </th>
                                      </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">
                                      {(sectionNode.students || []).map((due) => (
                                        <tr
                                          key={due.id}
                                          className="hover:bg-slate-50"
                                        >
                                          <td className="px-3 py-3">
                                            {due.roll_number}
                                          </td>
                                          <td className="px-3 py-3 font-semibold text-slate-800">
                                            {isUrdu
                                              ? due.student_name_ur ||
                                                due.student_name
                                              : due.student_name}
                                          </td>
                                          <td className="px-3 py-3 text-slate-600">
                                            {isUrdu
                                              ? due.title_ur || due.title_en
                                              : due.title_en}
                                          </td>
                                          <td className="px-3 py-3 text-end">
                                            {formatCurrency(due.amount_due || 0)}
                                          </td>
                                          <td className="px-3 py-3 text-end text-emerald-700">
                                            {formatCurrency(due.amount_paid || 0)}
                                          </td>
                                          <td className="px-3 py-3 text-end font-bold text-rose-700">
                                            {formatCurrency(due.remaining || 0)}
                                          </td>
                                          <td className="px-3 py-3">
                                            <span
                                              className={`font-semibold ${
                                                due.status === 'paid'
                                                  ? 'text-emerald-700'
                                                  : due.status === 'overdue'
                                                    ? 'text-rose-700'
                                                    : 'text-amber-700'
                                              }`}
                                            >
                                              {t(`st_${due.status}`) || due.status}
                                            </span>
                                          </td>
                                          <td className="px-3 py-3 text-end">
                                            {Number(due.remaining) > 0 ? (
                                              <div className="inline-flex items-center gap-2">
                                                <input
                                                  type="number"
                                                  min="1"
                                                  max={due.remaining}
                                                  placeholder={String(due.remaining)}
                                                  value={payAmounts[due.id] || ''}
                                                  onChange={(event) =>
                                                    setPayAmounts((previous) => ({
                                                      ...previous,
                                                      [due.id]: event.target.value,
                                                    }))
                                                  }
                                                  className="w-24 rounded border border-slate-300 px-2 py-1.5"
                                                />
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    handlePayDue(
                                                      due.id,
                                                      Number(due.remaining)
                                                    )
                                                  }
                                                  className="rounded-lg bg-academy-900 px-3 py-1.5 font-semibold text-white hover:bg-academy-800"
                                                >
                                                  {t('save')}
                                                </button>
                                              </div>
                                            ) : (
                                              <span className="font-semibold text-emerald-700">
                                                {t('st_paid')}
                                              </span>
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
        </section>
      </div>
    );
  };

  // ---------------- MAIN RENDER ----------------

  const renderContent = () => {
    switch (activeTab) {
      case 'courses':
        return renderCourses();

      case 'attendance':
        return renderAttendance();

      case 'dues':
        return renderDues();

      case 'paperbank':
        return (
          <ExamPanel
            courses={courses}
            questions={questions}
            settings={settings}
            setSettings={setSettings}
            onRefresh={refreshQuestions}
          />
        );

      case 'overview':
      default:
        return renderOverview();
    }
  };

  return (
    <DashboardShell
      roleTitle={t('fac_header_title')}
      sidebarNav={(closeMobile) => (
        <FacultyNav
          activeTab={activeTab}
          onChange={setActiveTab}
          closeMobile={closeMobile}
        />
      )}
    >
      <div className="min-h-full space-y-6">
        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <div className="text-sm font-medium text-academy-900">
              Loading faculty dashboard...
            </div>
          </div>
        ) : (
          renderContent()
        )}
      </div>
    </DashboardShell>
  );
}

