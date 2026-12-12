'use client';

import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  MessageSquarePlus,
  Printer,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  calculateQuizScore,
  calculateRubricScore,
  formatEvaluationToMarkdown,
  formatExplainerToMarkdown,
  formatLessonPlanToMarkdown,
  formatQuizToMarkdown,
  formatRubricToMarkdown,
  type RubricLevelKey,
} from '@/lib/kova-logic';
import type { SavedTeacherArtifact } from '@/lib/types';

type TeacherArtifactViewProps = {
  artifact: SavedTeacherArtifact;
  onContinueInChat: (prompt: string) => void;
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

const RUBRIC_COLUMNS: {
  key: RubricLevelKey;
  label: string;
  pct: string;
}[] = [
  { key: 'exemplary', label: 'Exemplary', pct: '100%' },
  { key: 'proficient', label: 'Proficient', pct: '80%' },
  { key: 'developing', label: 'Developing', pct: '60%' },
  { key: 'beginning', label: 'Beginning', pct: '35%' },
];

export function TeacherArtifactView({
  artifact,
  onContinueInChat,
}: TeacherArtifactViewProps) {
  const [copied, setCopied] = useState(false);
  const [copiedComment, setCopiedComment] = useState(false);

  // Interactive Quiz State (reset cleanly via key={artifact.id} on parent)
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [answerKeyMode, setAnswerKeyMode] = useState(false);

  // Interactive Rubric Scoring State
  const [rubricSelections, setRubricSelections] = useState<
    Record<number, RubricLevelKey>
  >({});

  function getMarkdownExport(): string {
    switch (artifact.tool) {
      case 'lesson_plan':
        return formatLessonPlanToMarkdown(artifact.data);
      case 'quiz':
        return formatQuizToMarkdown(artifact.data, answerKeyMode || quizSubmitted);
      case 'rubric':
        return formatRubricToMarkdown(artifact.data);
      case 'grade':
        return formatEvaluationToMarkdown(artifact.data);
      case 'explainer':
        return formatExplainerToMarkdown(artifact.data);
    }
  }

  async function handleCopyMarkdown() {
    try {
      await navigator.clipboard.writeText(getMarkdownExport());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleDownloadMarkdown() {
    const md = getMarkdownExport();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug = artifact.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug || 'kova-teacher-resource'}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleContinue() {
    const md = getMarkdownExport();
    const trimmed = md.length > 1400 ? `${md.slice(0, 1400)}\n...` : md;
    onContinueInChat(
      `Here is the ${artifact.tool.replace('_', ' ')} I created in Teacher Studio ("${artifact.title}"). Help me refine it or suggest 2 engaging classroom follow-up activities:\n\n${trimmed}`
    );
  }

  return (
    <article className="print-surface rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      {/* Shared Top Action Bar */}
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {artifact.tool === 'lesson_plan'
              ? 'Lesson Plan'
              : artifact.tool === 'quiz'
              ? 'Interactive Quiz'
              : artifact.tool === 'rubric'
              ? 'Grading Rubric'
              : artifact.tool === 'grade'
              ? 'Answer Evaluation'
              : 'Concept Explainer'}
          </span>
          {artifact.modelUsed && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{artifact.modelUsed}</span>
            </>
          )}
          {typeof artifact.durationMs === 'number' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {(artifact.durationMs / 1000).toFixed(2)}s
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopyMarkdown()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-700 dark:text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export .md</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={handleContinue}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>Continue in Chat</span>
          </button>
        </div>
      </div>

      {/* 1. LESSON PLAN VIEW */}
      {artifact.tool === 'lesson_plan' && (
        <div className="space-y-6">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {artifact.data.subject} · {artifact.data.gradeLevel} ·{' '}
              <span className="font-mono tabular-nums">
                {artifact.data.durationMinutes} min
              </span>
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-950 dark:text-white text-balance">
              {artifact.data.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {artifact.data.summary}
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <h3 className="mb-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Learning Objectives
              </h3>
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-300">
                {artifact.data.objectives.map((obj, idx) => (
                  <li key={idx}>{obj}</li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="mb-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Materials Needed
              </h3>
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-300">
                {artifact.data.materialsNeeded.map((mat, idx) => (
                  <li key={idx}>{mat}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Warm-Up Hook
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {artifact.data.warmUpHook}
            </p>
          </div>

          <div>
            <h3 className="mb-2.5 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Pacing Timeline
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Phase</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right whitespace-nowrap">
                      Time
                    </th>
                    <th className="px-3.5 py-2.5 font-semibold">Teacher Action</th>
                    <th className="px-3.5 py-2.5 font-semibold">Student Activity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {artifact.data.timeline.map((step, idx) => (
                    <tr key={idx}>
                      <td className="px-3.5 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {step.phase}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono text-xs tabular-nums text-blue-600 dark:text-blue-400 whitespace-nowrap">
                        {step.minutes} min
                      </td>
                      <td className="px-3.5 py-3 text-slate-700 dark:text-slate-300">
                        {step.teacherAction}
                      </td>
                      <td className="px-3.5 py-3 text-slate-700 dark:text-slate-300">
                        {step.studentActivity}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Differentiation: Support
              </h3>
              <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
                {artifact.data.differentiation.support}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Differentiation: Extension
              </h3>
              <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
                {artifact.data.differentiation.extension}
              </p>
            </div>
          </div>

          <div>
            <h3 className="mb-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Exit Ticket Checks
            </h3>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-300">
              {artifact.data.exitTicket.map((q, idx) => (
                <li key={idx}>{q}</li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {/* 2. INTERACTIVE QUIZ VIEW */}
      {artifact.tool === 'quiz' && (() => {
        const quiz = artifact.data;
        const score = calculateQuizScore(quiz.questions, quizAnswers);
        const showSolutions = quizSubmitted || answerKeyMode;

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {quiz.topic} · {quiz.gradeLevel} · {quiz.difficulty} ·{' '}
                  <span className="font-mono tabular-nums">
                    {quiz.questions.length} questions
                  </span>
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-950 dark:text-white text-balance">
                  {quiz.title}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {quiz.instructions}
                </p>
              </div>

              <div className="no-print flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAnswerKeyMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                    answerKeyMode
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {answerKeyMode ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Hide Answer Key</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Teacher Answer Key</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Score Banner once submitted */}
            {quizSubmitted && (
              <div
                data-testid="quiz-score-banner"
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 dark:border-slate-700 dark:bg-slate-800/70"
              >
                <div className="flex items-center gap-3">
                  <div className="font-mono text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
                    {score.correctCount}/{score.totalQuestions}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {score.percentage}% · {score.masteryLabel}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Review the rationales below to clarify any missed concepts.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setQuizAnswers({});
                    setQuizSubmitted(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Retake Quiz</span>
                </button>
              </div>
            )}

            {/* Question List */}
            <div className="space-y-4">
              {quiz.questions.map((q, qIdx) => {
                const chosen = quizAnswers[q.id];
                const isCorrect = chosen === q.correctIndex;

                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100">
                        <span className="mr-2 font-mono text-slate-400 tabular-nums">
                          {String(qIdx + 1).padStart(2, '0')}.
                        </span>
                        {q.question}
                      </p>
                      <span className="shrink-0 font-mono text-[11px] text-slate-400">
                        {q.bloomLevel}
                      </span>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt, optIdx) => {
                        const selected = chosen === optIdx;
                        const isRightOption = optIdx === q.correctIndex;

                        let optionClasses =
                          'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-200 dark:hover:border-blue-700';

                        if (showSolutions) {
                          if (isRightOption) {
                            optionClasses =
                              'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-100';
                          } else if (selected && !isRightOption) {
                            optionClasses =
                              'border-rose-400 bg-rose-50 text-rose-950 dark:border-rose-600 dark:bg-rose-950/40 dark:text-rose-100';
                          }
                        } else if (selected) {
                          optionClasses =
                            'border-blue-600 bg-blue-50 text-blue-950 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100';
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={quizSubmitted}
                            onClick={() =>
                              setQuizAnswers((prev) => ({
                                ...prev,
                                [q.id]: optIdx,
                              }))
                            }
                            className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs sm:text-sm transition ${optionClasses} disabled:cursor-default`}
                          >
                            <span className="mt-0.5 font-mono text-xs font-semibold opacity-75">
                              {OPTION_LETTERS[optIdx] ?? optIdx + 1}.
                            </span>
                            <span className="flex-1">{opt}</span>
                            {showSolutions && isRightOption && (
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            )}
                            {showSolutions && selected && !isRightOption && (
                              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {showSolutions && (
                      <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {quizSubmitted
                            ? isCorrect
                              ? 'Correct · '
                              : 'Review · '
                            : 'Answer Key · '}
                          Option {OPTION_LETTERS[q.correctIndex]}:
                        </span>{' '}
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {!quizSubmitted && (
              <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {score.answeredCount} of {score.totalQuestions} answered
                </p>
                <button
                  type="button"
                  onClick={() => setQuizSubmitted(true)}
                  disabled={score.answeredCount === 0}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  Check Answers
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {/* 3. INTERACTIVE RUBRIC MATRIX VIEW */}
      {artifact.tool === 'rubric' && (() => {
        const rubric = artifact.data;
        const tally = calculateRubricScore(rubric, rubricSelections);

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {rubric.gradeLevel} ·{' '}
                  <span className="font-mono tabular-nums">
                    {tally.maxPoints} total points
                  </span>
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-950 dark:text-white text-balance">
                  {rubric.title}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {rubric.overview}
                </p>
              </div>

              <div
                data-testid="rubric-live-tally"
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-700 dark:bg-slate-800/70"
              >
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Interactive Score Tally
                  </p>
                  <p className="font-mono text-lg font-bold tabular-nums text-slate-950 dark:text-white">
                    {tally.earnedPoints} / {tally.maxPoints}{' '}
                    <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                      ({tally.percentage}% · {tally.letterGrade})
                    </span>
                  </p>
                </div>
                {tally.scoredCriteria > 0 && (
                  <button
                    type="button"
                    onClick={() => setRubricSelections({})}
                    className="no-print rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                  <tr>
                    <th className="w-32 px-3 py-2.5 font-semibold">Criterion</th>
                    {RUBRIC_COLUMNS.map((col) => (
                      <th key={col.key} className="px-2.5 py-2.5 font-semibold">
                        <span>{col.label}</span>
                        <span className="ml-1 font-mono text-[10px] font-normal text-slate-500">
                          {col.pct}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {rubric.criteria.map((criterion, rowIdx) => (
                    <tr key={rowIdx}>
                      <td className="px-3 py-2.5 align-top">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {criterion.name}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                          {criterion.weightPoints} pts
                        </p>
                      </td>
                      {RUBRIC_COLUMNS.map((col) => {
                        const isSelected = rubricSelections[rowIdx] === col.key;
                        return (
                          <td key={col.key} className="p-1 align-top">
                            <button
                              type="button"
                              onClick={() =>
                                setRubricSelections((prev) => ({
                                  ...prev,
                                  [rowIdx]: col.key,
                                }))
                              }
                              aria-label={`Select ${col.label} for ${criterion.name}`}
                              className={`h-full w-full rounded-lg border p-2 text-left leading-snug transition ${
                                isSelected
                                  ? 'border-blue-600 bg-blue-50 text-blue-950 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100'
                                  : 'border-transparent bg-transparent text-slate-700 hover:border-slate-200 hover:bg-slate-50 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800/60'
                              }`}
                            >
                              {criterion[col.key]}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* 4. STUDENT ANSWER EVALUATION VIEW */}
      {artifact.tool === 'grade' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Automated Rubric Evaluation · {artifact.data.gradeLabel}
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
                {artifact.title}
              </h2>
            </div>
            <div className="text-right">
              <p className="font-mono text-3xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
                {artifact.data.scoreAwarded} / {artifact.data.maxMarks}
              </p>
              <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {artifact.data.percentage}% · {artifact.data.gradeLabel}
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                Key Strengths
              </h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-300">
                {artifact.data.strengths.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-amber-700 dark:text-amber-400">
                Areas to Improve
              </h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-300">
                {artifact.data.improvements.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Model Reference Answer
            </h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {artifact.data.modelAnswer}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Ready-to-Share Teacher Feedback
              </h3>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      artifact.data.teacherComment
                    );
                    setCopiedComment(true);
                    setTimeout(() => setCopiedComment(false), 1800);
                  } catch {
                    // Clipboard unavailable
                  }
                }}
                className="no-print inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {copiedComment ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Feedback</span>
                  </>
                )}
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {artifact.data.teacherComment}
            </p>
          </div>
        </div>
      )}

      {/* 5. CONCEPT EXPLAINER VIEW */}
      {artifact.tool === 'explainer' && (
        <div className="space-y-6">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {artifact.data.gradeLevel} · Analogy: {artifact.data.analogyStyle}
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-950 dark:text-white text-balance">
              {artifact.data.topic}
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Core Concept
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {artifact.data.coreIdea}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Real-World Analogy
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {artifact.data.realWorldAnalogy}
              </p>
            </div>
          </div>

          <div>
            <h3 className="mb-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Step-by-Step Classroom Breakdown
            </h3>
            <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700 dark:text-slate-300">
              {artifact.data.stepByStep.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>

          <div>
            <h3 className="mb-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Key Vocabulary
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full border-collapse text-left text-sm">
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {artifact.data.keyTerms.map((item, idx) => (
                    <tr key={idx}>
                      <td className="w-44 px-3.5 py-2.5 font-semibold text-slate-900 dark:text-slate-100">
                        {item.term}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">
                        {item.definition}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Common Misconceptions
              </h3>
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-300">
                {artifact.data.commonMisconceptions.map((m, idx) => (
                  <li key={idx}>{m}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Check for Understanding
              </h3>
              <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-300">
                {artifact.data.checkQuestions.map((q, idx) => (
                  <li key={idx}>{q}</li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
