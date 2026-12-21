import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Upload,
  BookOpen,
  FileText,
  Filter,
  Save,
  Image as ImageIcon,
} from 'lucide-react';

import { useApp } from '../context/AppContext.jsx';
import { api } from '../services/api.js';
import RichQuestionEditor, { RichContent } from './RichQuestionEditor.jsx';

const EMPTY_OPTIONS = () => [
  { ur: '', en: '' },
  { ur: '', en: '' },
  { ur: '', en: '' },
  { ur: '', en: '' },
];

const INITIAL_FORM = (courseId = '') => ({
  course_id: courseId,
  category: 'mcq',
  difficulty: 'medium',
  marks: 1,
  question_ur: '',
  question_en: '',
  correct_option_idx: 0,
  options: EMPTY_OPTIONS(),
});

const CONTROL_CLASS =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-academy-600 focus:ring-2 focus:ring-academy-100';

const PANEL_CLASS =
  'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';

const CATEGORIES = [
  { value: 'mcq', label: 'Multiple Choice' },
  { value: 'short', label: 'Short Question' },
  { value: 'long', label: 'Long Question' },
];

function hasRichContent(html = '') {
  const raw = String(html || '');
  if (/<img\b/i.test(raw)) return true;
  const plain = raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .trim();
  return plain.length > 0;
}

function Field({ label, children, className = '' }) {
  return (
    <label className={`block space-y-2 ${className}`}>
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  );
}

function SectionTitle({ icon: Icon, title, description }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <div className="rounded-xl bg-academy-50 p-2.5 text-academy-900">
        <Icon size={20} />
      </div>
      <div>
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        {description && (
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        )}
      </div>
    </div>
  );
}

function getQuestionText(question, language) {
  if (language === 'ur') {
    return question.question_ur || question.question_en || '—';
  }

  return question.question_en || question.question_ur || '—';
}

export default function ExamPanel({
  courses = [],
  questions = [],
  settings,
  setSettings,
  onRefresh,
}) {
  const { showToast } = useApp();

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [form, setForm] = useState(() =>
    INITIAL_FORM(courses[0]?.id ? String(courses[0].id) : '')
  );

  const [savingQuestion, setSavingQuestion] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const hasSettings = settings !== null && settings !== undefined;

  useEffect(() => {
    if (!form.course_id && courses.length > 0 && courses[0]?.id) {
      setForm((current) => ({
        ...current,
        course_id: String(courses[0].id),
      }));
    }
  }, [courses, form.course_id]);

  const filteredQuestions = useMemo(() => {
    return questions.filter((question) => {
      const categoryMatches =
        categoryFilter === 'all' || question.category === categoryFilter;

      const courseMatches =
        courseFilter === 'all' ||
        String(question.course_id) === String(courseFilter);

      return categoryMatches && courseMatches;
    });
  }, [questions, categoryFilter, courseFilter]);

  const stats = useMemo(
    () => ({
      total: questions.length,
      mcq: questions.filter((q) => q.category === 'mcq').length,
      short: questions.filter((q) => q.category === 'short').length,
      long: questions.filter((q) => q.category === 'long').length,
    }),
    [questions]
  );

  const updateForm = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const updateOption = (index, language, value) => {
    setForm((current) => ({
      ...current,
      options: current.options.map((option, optionIndex) =>
        optionIndex === index ? { ...option, [language]: value } : option
      ),
    }));
  };

  const updateSetting = (field, value) => {
    setSettings((current) => ({
      ...(current || {}),
      [field]: value,
    }));
  };

  const refreshQuestionList = async () => {
    if (onRefresh) {
      await onRefresh();
    }
  };

  const handleAddQuestion = async (event) => {
    event.preventDefault();

    if (!form.course_id) {
      showToast('Please select a course.', 'error');
      return;
    }

    if (!hasRichContent(form.question_ur) || !hasRichContent(form.question_en)) {
      showToast('Enter the question in both Urdu and English.', 'error');
      return;
    }

    if (form.category === 'mcq') {
      const incompleteOption = form.options.some(
        (option) => !option.ur.trim() || !option.en.trim()
      );

      if (incompleteOption) {
        showToast('Complete all four MCQ options in both languages.', 'error');
        return;
      }
    }

    const payload = {
      ...form,
      course_id: String(form.course_id),
      marks: Number(form.marks),
      options:
        form.category === 'mcq'
          ? form.options.map((option) => ({
              ur: option.ur.trim(),
              en: option.en.trim(),
            }))
          : [],
      correct_option_idx:
        form.category === 'mcq' ? Number(form.correct_option_idx) : null,
    };

    setSavingQuestion(true);

    try {
      await api.addQuestion(payload);
      showToast('Question added successfully.', 'success');
      setForm(INITIAL_FORM(form.course_id));
      await refreshQuestionList();
    } catch (error) {
      showToast(error.message || 'Unable to add question.', 'error');
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async (question) => {
    const questionId = question.id;

    if (!questionId) {
      showToast('This question has no valid ID.', 'error');
      return;
    }

    const confirmed = window.confirm(
      'Are you sure you want to delete this question?'
    );

    if (!confirmed) return;

    setDeletingId(questionId);

    try {
      await api.deleteQuestion(questionId);
      showToast('Question deleted successfully.', 'success');
      await refreshQuestionList();
    } catch (error) {
      showToast(error.message || 'Unable to delete question.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleLogoUpload = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];

    if (!allowedTypes.includes(file.type)) {
      showToast('Please upload a PNG, JPEG, or WebP image.', 'error');
      event.target.value = '';
      return;
    }

    if (file.size > 1.5 * 1024 * 1024) {
      showToast('Logo must be smaller than 1.5 MB.', 'error');
      event.target.value = '';
      return;
    }

    setUploadingLogo(true);

    const reader = new FileReader();

    reader.onload = () => {
      updateSetting('school_logo', reader.result);
      setUploadingLogo(false);
      event.target.value = '';
    };

    reader.onerror = () => {
      showToast('Unable to read the logo file.', 'error');
      setUploadingLogo(false);
      event.target.value = '';
    };

    reader.readAsDataURL(file);
  };

  const handleSaveSettings = async (event) => {
    event.preventDefault();

    if (!hasSettings || !setSettings) {
      showToast('School settings are not available.', 'error');
      return;
    }

    setSavingSettings(true);

    try {
      const updated = await api.updateSettings(settings);

      const normalized =
        updated?.settings ??
        updated?.data?.settings ??
        updated?.data ??
        updated ??
        settings;

      setSettings(normalized);
      showToast('School settings saved successfully.', 'success');
    } catch (error) {
      showToast(error.message || 'Unable to save school settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const getCourseName = (courseId) => {
    const course = courses.find(
      (item) => String(item.id) === String(courseId)
    );

    return (
      course?.name ||
      course?.course_name ||
      course?.title_en ||
      'Unknown course'
    );
  };

  const logoSrc = settings?.school_logo || settings?.logo_url || '';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Examination & Question Bank
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage school examination identity and maintain a bilingual question bank.
        </p>
      </div>

      {/* Question statistics */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: 'Total Questions', value: stats.total },
          { label: 'MCQs', value: stats.mcq },
          { label: 'Short Questions', value: stats.short },
          { label: 'Long Questions', value: stats.long },
        ].map((item) => (
          <div key={item.label} className={PANEL_CLASS}>
            <p className="text-sm font-medium text-slate-500">{item.label}</p>
            <p className="mt-2 text-2xl font-bold text-academy-900">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* School identity */}
      <section className={PANEL_CLASS}>
        <SectionTitle
          icon={ImageIcon}
          title="School & Examination Identity"
          description="Configure the bilingual identity shown on examination papers."
        />

        {!hasSettings ? (
          <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
            School settings have not loaded. Check the settings API endpoint.
          </div>
        ) : (
          <form onSubmit={handleSaveSettings} className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="School Name (Urdu)">
                <input
                  className={CONTROL_CLASS}
                  dir="rtl"
                  value={settings.school_name_ur || ''}
                  onChange={(event) =>
                    updateSetting('school_name_ur', event.target.value)
                  }
                  placeholder="اسکول کا نام"
                />
              </Field>

              <Field label="School Name (English)">
                <input
                  className={CONTROL_CLASS}
                  value={settings.school_name_en || ''}
                  onChange={(event) =>
                    updateSetting('school_name_en', event.target.value)
                  }
                  placeholder="School Name"
                />
              </Field>

              <Field label="Exam Header (Urdu)">
                <input
                  className={CONTROL_CLASS}
                  dir="rtl"
                  value={settings.exam_header_ur || ''}
                  onChange={(event) =>
                    updateSetting('exam_header_ur', event.target.value)
                  }
                  placeholder="امتحانی عنوان"
                />
              </Field>

              <Field label="Exam Header (English)">
                <input
                  className={CONTROL_CLASS}
                  value={settings.exam_header_en || ''}
                  onChange={(event) =>
                    updateSetting('exam_header_en', event.target.value)
                  }
                  placeholder="Examination Header"
                />
              </Field>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {logoSrc ? (
                    <img
                      src={logoSrc}
                      alt="School logo"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <ImageIcon size={28} className="text-slate-400" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-800">School Logo</p>
                  <p className="mt-1 text-xs text-slate-500">
                    PNG, JPEG, or WebP. Maximum size: 1.5 MB.
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-academy-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-academy-800">
                      <Upload size={16} />
                      {uploadingLogo ? 'Reading...' : 'Upload Logo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        disabled={uploadingLogo}
                        onChange={handleLogoUpload}
                      />
                    </label>

                    {logoSrc && (
                      <button
                        type="button"
                        onClick={() => updateSetting('school_logo', '')}
                        className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
                      >
                        Remove Logo
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 rounded-xl bg-academy-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-academy-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save size={16} />
                {savingSettings ? 'Saving...' : 'Save School Settings'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Add question */}
      <section className={PANEL_CLASS}>
        <SectionTitle
          icon={Plus}
          title="Add New Question"
          description="Create questions in Urdu and English for your examination bank."
        />

        <form onSubmit={handleAddQuestion} className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Field label="Course">
              <select
                className={CONTROL_CLASS}
                value={form.course_id}
                onChange={(event) =>
                  updateForm('course_id', event.target.value)
                }
                required
              >
                <option value="">Select course</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.name ||
                      course.course_name ||
                      course.title_en ||
                      `Course ${course.id}`}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Question Type">
              <select
                className={CONTROL_CLASS}
                value={form.category}
                onChange={(event) => updateForm('category', event.target.value)}
              >
                {CATEGORIES.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Difficulty">
              <select
                className={CONTROL_CLASS}
                value={form.difficulty}
                onChange={(event) =>
                  updateForm('difficulty', event.target.value)
                }
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </Field>

            <Field label="Marks">
              <input
                type="number"
                min="1"
                max="100"
                className={CONTROL_CLASS}
                value={form.marks}
                onChange={(event) => updateForm('marks', event.target.value)}
                required
              />
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                Question (Urdu)
              </span>
              <RichQuestionEditor
                value={form.question_ur}
                onChange={(value) =>
                  setForm((current) => ({ ...current, question_ur: value }))
                }
                dir="rtl"
                placeholder="اردو میں سوال لکھیں..."
              />
            </div>

            <div>
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                Question (English)
              </span>
              <RichQuestionEditor
                value={form.question_en}
                onChange={(value) =>
                  setForm((current) => ({ ...current, question_en: value }))
                }
                dir="ltr"
                placeholder="Write the question in English..."
              />
            </div>
          </div>

          {form.category === 'mcq' && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <h3 className="font-semibold text-slate-800">
                  Multiple Choice Options
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Provide all four options in both languages and select the correct answer.
                </p>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                {form.options.map((option, index) => (
                  <div
                    key={index}
                    className="rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-sm font-bold text-academy-900">
                        Option {String.fromCharCode(65 + index)}
                      </span>

                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                        <input
                          type="radio"
                          name="correct_option"
                          checked={Number(form.correct_option_idx) === index}
                          onChange={() =>
                            updateForm('correct_option_idx', index)
                          }
                          className="accent-academy-900"
                        />
                        Correct answer
                      </label>
                    </div>

                    <div className="space-y-3">
                      <Field label="Urdu">
                        <input
                          className={CONTROL_CLASS}
                          dir="rtl"
                          value={option.ur}
                          onChange={(event) =>
                            updateOption(index, 'ur', event.target.value)
                          }
                          placeholder="اردو آپشن"
                          required
                        />
                      </Field>

                      <Field label="English">
                        <input
                          className={CONTROL_CLASS}
                          value={option.en}
                          onChange={(event) =>
                            updateOption(index, 'en', event.target.value)
                          }
                          placeholder="English option"
                          required
                        />
                      </Field>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingQuestion || courses.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-academy-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-academy-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={17} />
              {savingQuestion ? 'Adding Question...' : 'Add Question'}
            </button>
          </div>
        </form>
      </section>

      {/* Question bank */}
      <section className={PANEL_CLASS}>
        <SectionTitle
          icon={BookOpen}
          title="Question Bank"
          description="Filter, review, and manage saved examination questions."
        />

        <div className="mb-5 grid gap-3 md:grid-cols-2">
          <Field label="Filter by question type">
            <div className="relative">
              <Filter
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <select
                className={`${CONTROL_CLASS} pl-9`}
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
              >
                <option value="all">All question types</option>
                {CATEGORIES.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </div>
          </Field>

          <Field label="Filter by course">
            <select
              className={CONTROL_CLASS}
              value={courseFilter}
              onChange={(event) => setCourseFilter(event.target.value)}
            >
              <option value="all">All courses</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name ||
                    course.course_name ||
                    course.title_en ||
                    `Course ${course.id}`}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm text-slate-500">
            Showing{' '}
            <strong className="text-slate-800">{filteredQuestions.length}</strong>{' '}
            of <strong className="text-slate-800">{questions.length}</strong>{' '}
            questions
          </p>
        </div>

        {filteredQuestions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-12 text-center">
            <FileText size={30} className="mx-auto text-slate-400" />
            <p className="mt-3 font-semibold text-slate-700">
              No questions found
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Add a question or change the selected filters.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredQuestions.map((question) => (
              <article
                key={question.id}
                className="rounded-xl border border-slate-200 p-4 transition hover:border-academy-200"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-academy-50 px-3 py-1 text-xs font-semibold text-academy-900">
                      {CATEGORIES.find(
                        (item) => item.value === question.category
                      )?.label || question.category}
                    </span>

                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                      {question.difficulty || 'Medium'}
                    </span>

                    <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                      {question.marks ?? 1} marks
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteQuestion(question)}
                    disabled={deletingId === question.id}
                    title="Delete question"
                    className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                  >
                    <Trash2 size={14} />
                    {deletingId === question.id ? 'Deleting...' : 'Delete'}
                  </button>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div dir="rtl" className="min-w-0 text-right">
                    <p className="mb-1 text-xs font-semibold text-slate-400">
                      اردو
                    </p>
                    <RichContent
                      html={getQuestionText(question, 'ur')}
                      className="font-urdu-script font-medium leading-8 text-slate-800 break-words [&_img]:mt-2 [&_img]:max-h-48 [&_img]:rounded-lg [&_img]:border [&_img]:border-slate-200"
                    />
                  </div>

                  <div className="min-w-0">
                    <p className="mb-1 text-xs font-semibold text-slate-400">
                      ENGLISH
                    </p>
                    <RichContent
                      html={getQuestionText(question, 'en')}
                      className="font-en-script font-medium leading-7 text-slate-800 break-words [&_img]:mt-2 [&_img]:max-h-48 [&_img]:rounded-lg [&_img]:border [&_img]:border-slate-200"
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>Course: {getCourseName(question.course_id)}</span>
                  <span>
                    {question.category === 'mcq' ? 'MCQ' : 'Written question'}
                  </span>
                </div>

                {question.category === 'mcq' &&
                  Array.isArray(question.options) &&
                  question.options.length > 0 && (
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {question.options.map((option, index) => {
                        const isCorrect =
                          Number(question.correct_option_idx) === index;

                        return (
                          <div
                            key={index}
                            className={`rounded-lg border p-3 ${
                              isCorrect
                                ? 'border-emerald-200 bg-emerald-50'
                                : 'border-slate-100 bg-slate-50'
                            }`}
                          >
                            <div className="mb-1 flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-500">
                                Option {String.fromCharCode(65 + index)}
                              </span>
                              {isCorrect && (
                                <span className="text-xs font-semibold text-emerald-700">
                                  Correct answer
                                </span>
                              )}
                            </div>

                            <p
                              dir="rtl"
                              className="text-right text-sm text-slate-700"
                            >
                              {option.ur || option.option_ur || ''}
                            </p>
                            <p className="mt-1 text-sm text-slate-700">
                              {option.en || option.option_en || ''}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

