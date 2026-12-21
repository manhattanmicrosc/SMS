import React from 'react';
import { useApp } from '../context/AppContext.jsx';
import { RichContent } from './RichQuestionEditor.jsx';

export function ExamPaperPreview({
  settings,
  course,
  titleUr,
  titleEn,
  examDate,
  durationUr,
  durationEn,
  languageMode = 'bilingual',
  instructionsUr,
  instructionsEn,
  questions = [],
}) {
  const { t } = useApp();

  const mcqs = questions.filter((q) => q.category === 'mcq');
  const shorts = questions.filter((q) => q.category === 'short');
  const longs = questions.filter((q) => q.category === 'long');
  const totalMarks = questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);

  const showUr = languageMode === 'ur' || languageMode === 'bilingual';
  const showEn = languageMode === 'en' || languageMode === 'bilingual';
  const sheetDir = languageMode === 'en' ? 'ltr' : 'rtl';
  const optLetters = ['A', 'B', 'C', 'D'];
  const optUrdu = ['الف', 'ب', 'ج', 'د'];

  return (
    <div
      dir={sheetDir}
      className="print-exam-sheet rounded-xl border border-slate-300 bg-white p-6 sm:p-8 text-slate-900 shadow-sm"
    >
      {/* School Header with Logo */}
      <div className="border-b-2 border-slate-900 pb-4">
        <div className="flex items-center justify-between gap-4">
          <img
            src={settings?.logo_url || '/src/assets/images/default_school_crest_1797661240180.jpg'}
            alt="School Crest"
            referrerPolicy="no-referrer"
            className="h-16 w-16 sm:h-20 sm:w-20 shrink-0 object-contain"
          />

          <div className="flex-1 text-center">
            {showUr && (
              <h2 className="font-urdu-script text-xl sm:text-2xl font-bold text-slate-900">
                {settings?.school_name_ur || 'القلم اکیڈمی ہائر سیکنڈری اسکول'}
              </h2>
            )}
            {showEn && (
              <h3 className="font-en-script text-base sm:text-lg font-bold text-slate-900">
                {settings?.school_name_en || 'Al-Qalam Academy Higher Secondary School'}
              </h3>
            )}
            <div className="mt-1 text-xs text-slate-700">
              {showUr && <span className="font-urdu-script">{settings?.address_ur}</span>}
              {showUr && showEn && <span className="mx-2">|</span>}
              {showEn && <span className="font-en-script">{settings?.address_en}</span>}
            </div>
            <div className="mt-2 font-semibold text-sm text-slate-900">
              {showUr && <div className="font-urdu-script">{titleUr || settings?.exam_header_ur}</div>}
              {showEn && <div className="font-en-script">{titleEn || settings?.exam_header_en}</div>}
            </div>
          </div>

          <div className="w-16 sm:w-20 shrink-0 text-center text-xs font-medium text-slate-700">
            <div className="font-num font-bold text-sm">{course?.code || '---'}</div>
            <div>{course?.class_name || ''}</div>
            <div>{course?.section ? `Sec ${course.section}` : ''}</div>
          </div>
        </div>

        {/* Student Info / Marks Grid */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-slate-300 pt-3 text-xs">
          <div>
            <span className="font-semibold">{showUr ? 'طالب علم کا نام:' : 'Student Name:'}</span>
            <div className="mt-2 border-b border-dotted border-slate-600" />
          </div>
          <div>
            <span className="font-semibold">{showUr ? 'رول نمبر:' : 'Roll No.:'}</span>
            <div className="mt-2 border-b border-dotted border-slate-600" />
          </div>
          <div>
            <span className="font-semibold">{showUr ? 'تاریخ:' : 'Date:'}</span>{' '}
            <span className="font-num">{examDate || '____-__-__'}</span>
          </div>
          <div>
            <span className="font-semibold">{showUr ? 'کل نمبر:' : 'Total Marks:'}</span>{' '}
            <span className="font-num font-bold">{totalMarks}</span>
            <span className="mx-1.5">·</span>
            <span className="font-semibold">{showUr ? 'وقت:' : 'Time:'}</span>{' '}
            <span>{showUr ? durationUr || settings?.default_time_ur : durationEn || settings?.default_time_en}</span>
          </div>
        </div>

        {(instructionsUr || instructionsEn || settings?.instructions_ur) && (
          <div className="mt-3 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            {showUr && (
              <div className="font-urdu-script">{instructionsUr || settings?.instructions_ur}</div>
            )}
            {showEn && (
              <div className="font-en-script">{instructionsEn || settings?.instructions_en}</div>
            )}
          </div>
        )}
      </div>

      {/* Empty State */}
      {questions.length === 0 && (
        <div className="py-12 text-center text-sm text-slate-500">{t('noData')}</div>
      )}

      {/* Section A: MCQs */}
      {mcqs.length > 0 && (
        <section className="mt-6">
          <div className="flex items-center justify-between border-b border-slate-400 pb-1.5 font-semibold text-sm">
            <span>
              {showUr ? 'حصہ الف: کثیر الانتخابی سوالات' : ''}
              {showUr && showEn ? ' / ' : ''}
              {showEn ? 'Section A: Multiple Choice Questions' : ''}
            </span>
            <span className="font-num text-xs">
              ({mcqs.reduce((s, q) => s + Number(q.marks), 0)} Marks)
            </span>
          </div>

          <ol className="mt-3 space-y-4">
            {mcqs.map((q, idx) => (
              <li key={q.id} className="exam-question-item text-sm">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0 space-y-1">
                    {showUr && (
                      <div dir="rtl" className="flex items-baseline gap-1.5 font-urdu-script text-slate-900">
                        <span className="font-num font-semibold shrink-0">{idx + 1}.</span>
                        <RichContent
                          html={q.question_ur}
                          className="min-w-0 flex-1 font-urdu-script text-slate-900 [&>p]:inline [&>div]:inline"
                        />
                      </div>
                    )}
                    {showEn && (
                      <div dir="ltr" className="flex items-baseline gap-1.5 font-en-script text-slate-800">
                        <span className="font-num font-semibold shrink-0">{idx + 1}.</span>
                        <RichContent
                          html={q.question_en}
                          className="min-w-0 flex-1 font-en-script text-slate-800 [&>p]:inline [&>div]:inline"
                        />
                      </div>
                    )}
                  </div>
                  <span className="font-num text-xs text-slate-600 shrink-0">[{q.marks}]</span>
                </div>

                {Array.isArray(q.options) && (
                  <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {q.options.map((opt, oi) => (
                      <div key={oi} className="flex items-center gap-1.5">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-500 text-[10px] font-semibold shrink-0">
                          {languageMode === 'ur' ? optUrdu[oi] : optLetters[oi]}
                        </span>
                        <span className="text-slate-800">
                          {showUr && opt.ur ? opt.ur : opt.en}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Section B: Short Questions */}
      {shorts.length > 0 && (
        <section className="mt-7">
          <div className="flex items-center justify-between border-b border-slate-400 pb-1.5 font-semibold text-sm">
            <span>
              {showUr ? 'حصہ ب: مختصر سوالات کے جوابات دیں' : ''}
              {showUr && showEn ? ' / ' : ''}
              {showEn ? 'Section B: Short Answer Questions' : ''}
            </span>
            <span className="font-num text-xs">
              ({shorts.reduce((s, q) => s + Number(q.marks), 0)} Marks)
            </span>
          </div>

          <ol className="mt-3 space-y-3.5">
            {shorts.map((q, idx) => (
              <li key={q.id} className="exam-question-item flex items-start justify-between gap-4 text-sm">
                <div className="flex-1 min-w-0 space-y-1">
                  {showUr && (
                    <div dir="rtl" className="flex items-baseline gap-1.5 font-urdu-script text-slate-900">
                      <span className="font-num font-semibold shrink-0">{idx + 1}.</span>
                      <RichContent
                        html={q.question_ur}
                        className="min-w-0 flex-1 font-urdu-script text-slate-900 [&>p]:inline [&>div]:inline"
                      />
                    </div>
                  )}
                  {showEn && (
                    <div dir="ltr" className="flex items-baseline gap-1.5 font-en-script text-slate-800">
                      <span className="font-num font-semibold shrink-0">{idx + 1}.</span>
                      <RichContent
                        html={q.question_en}
                        className="min-w-0 flex-1 font-en-script text-slate-800 [&>p]:inline [&>div]:inline"
                      />
                    </div>
                  )}
                </div>
                <span className="font-num text-xs text-slate-600 shrink-0">[{q.marks}]</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Section C: Long Questions */}
      {longs.length > 0 && (
        <section className="mt-7">
          <div className="flex items-center justify-between border-b border-slate-400 pb-1.5 font-semibold text-sm">
            <span>
              {showUr ? 'حصہ ج: تفصیلی سوالات کے جوابات دیں' : ''}
              {showUr && showEn ? ' / ' : ''}
              {showEn ? 'Section C: Long / Detailed Questions' : ''}
            </span>
            <span className="font-num text-xs">
              ({longs.reduce((s, q) => s + Number(q.marks), 0)} Marks)
            </span>
          </div>

          <ol className="mt-3 space-y-4">
            {longs.map((q, idx) => (
              <li key={q.id} className="exam-question-item flex items-start justify-between gap-4 text-sm">
                <div className="flex-1 min-w-0 space-y-1">
                  {showUr && (
                    <div dir="rtl" className="flex items-baseline gap-1.5 font-urdu-script text-slate-900">
                      <span className="font-num font-semibold shrink-0">{idx + 1}.</span>
                      <RichContent
                        html={q.question_ur}
                        className="min-w-0 flex-1 font-urdu-script text-slate-900 [&>p]:inline [&>div]:inline"
                      />
                    </div>
                  )}
                  {showEn && (
                    <div dir="ltr" className="flex items-baseline gap-1.5 font-en-script text-slate-800">
                      <span className="font-num font-semibold shrink-0">{idx + 1}.</span>
                      <RichContent
                        html={q.question_en}
                        className="min-w-0 flex-1 font-en-script text-slate-800 [&>p]:inline [&>div]:inline"
                      />
                    </div>
                  )}
                </div>
                <span className="font-num text-xs text-slate-600 shrink-0">[{q.marks}]</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

export default ExamPaperPreview;

