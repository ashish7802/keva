'use client';

import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  HelpCircle,
  Lightbulb,
  Loader2,
  Trash2,
} from 'lucide-react';
import type {
  GeminiModelId,
  GradeLevel,
  LogEntryInput,
  SavedTeacherArtifact,
  TeacherApiResponse,
  TeacherToolType,
  TeachingLanguage,
} from '@/lib/types';
import { TeacherArtifactView } from './TeacherArtifactView';

type TeacherStudioProps = {
  model: GeminiModelId;
  defaultGradeLevel: GradeLevel;
  defaultLanguage: TeachingLanguage;
  artifacts: SavedTeacherArtifact[];
  activeArtifactId: string;
  onSelectArtifact: (id: string) => void;
  onSaveArtifact: (artifact: SavedTeacherArtifact) => void;
  onDeleteArtifact: (id: string) => void;
  onEmitLogs: (logs: LogEntryInput[]) => void;
  onContinueInChat: (prompt: string) => void;
};

const TOOLS: {
  id: TeacherToolType;
  label: string;
  shortDesc: string;
  icon: typeof BookOpen;
}[] = [
  {
    id: 'lesson_plan',
    label: 'Lesson Plan',
    shortDesc: 'Paced classroom timeline & objectives',
    icon: BookOpen,
  },
  {
    id: 'quiz',
    label: 'Quiz Builder',
    shortDesc: 'Interactive MCQ test & answer key',
    icon: HelpCircle,
  },
  {
    id: 'rubric',
    label: 'Rubric Matrix',
    shortDesc: 'Click-to-score 4-level grading grid',
    icon: FileSpreadsheet,
  },
  {
    id: 'grade',
    label: 'Answer Grader',
    shortDesc: 'Evaluate student work with feedback',
    icon: ClipboardCheck,
  },
  {
    id: 'explainer',
    label: 'Concept Guide',
    shortDesc: 'Grade-leveled analogies & key terms',
    icon: Lightbulb,
  },
];

const GRADE_LEVELS: GradeLevel[] = [
  'Grade 1-5 (Elementary)',
  'Grade 6-8 (Middle School)',
  'Grade 9-10',
  'Grade 11-12 (Senior Secondary)',
  'College / University',
];

const LANGUAGES: TeachingLanguage[] = ['English', 'Hinglish', 'Hindi'];

export function TeacherStudio({
  model,
  defaultGradeLevel,
  defaultLanguage,
  artifacts,
  activeArtifactId,
  onSelectArtifact,
  onSaveArtifact,
  onDeleteArtifact,
  onEmitLogs,
  onContinueInChat,
}: TeacherStudioProps) {
  const [tool, setTool] = useState<TeacherToolType>('lesson_plan');
  const [topic, setTopic] = useState('');
  const [subject, setSubject] = useState('Science');
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>(defaultGradeLevel);
  const [language, setLanguage] = useState<TeachingLanguage>(defaultLanguage);

  // Tool-specific controls
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState('Medium');
  const [criteriaCount, setCriteriaCount] = useState(4);
  const [maxMarks, setMaxMarks] = useState(10);
  const [studentAnswer, setStudentAnswer] = useState('');
  const [analogyStyle, setAnalogyStyle] = useState('Everyday Life');

  const [isGenerating, setIsGenerating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const activeArtifact =
    artifacts.find((a) => a.id === activeArtifactId) ?? artifacts[0] ?? null;

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const trimmedTopic = topic.trim();
    if (!trimmedTopic) {
      setFormError(
        tool === 'grade'
          ? 'Please enter the question or assignment prompt.'
          : 'Please enter a topic to generate classroom material.'
      );
      return;
    }

    if (tool === 'grade' && !studentAnswer.trim()) {
      setFormError('Please paste the student answer before evaluating.');
      return;
    }

    setIsGenerating(true);
    onEmitLogs([
      {
        tag: 'TEACHER',
        message: `Starting ${tool.replace('_', ' ')} generation for "${trimmedTopic}"...`,
      },
    ]);

    try {
      const res = await fetch('/api/teacher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool,
          model,
          topic: trimmedTopic,
          subject,
          gradeLevel,
          language,
          durationMinutes,
          questionCount,
          difficulty,
          criteriaCount,
          questionPrompt: trimmedTopic,
          studentAnswer: studentAnswer.trim(),
          maxMarks,
          analogyStyle,
        }),
      });

      const payload = (await res.json()) as TeacherApiResponse & {
        error?: string;
      };

      if (!res.ok) {
        const msg = payload.error || `Request failed (${res.status}).`;
        setFormError(msg);
        onEmitLogs([{ tag: 'ERROR', message: msg }]);
        return;
      }

      if (payload.logs?.length) {
        onEmitLogs(payload.logs);
      }

      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      let title = trimmedTopic;
      if (payload.tool === 'lesson_plan') title = payload.data.title;
      else if (payload.tool === 'quiz') title = payload.data.title;
      else if (payload.tool === 'rubric') title = payload.data.title;
      else if (payload.tool === 'explainer') title = payload.data.topic;
      else if (payload.tool === 'grade') title = `Evaluation: ${trimmedTopic.slice(0, 42)}`;

      const saved: SavedTeacherArtifact =
        payload.tool === 'lesson_plan'
          ? {
              id,
              title,
              createdAt: new Date().toISOString(),
              modelUsed: payload.modelUsed,
              durationMs: payload.durationMs,
              tool: 'lesson_plan',
              data: payload.data,
            }
          : payload.tool === 'quiz'
          ? {
              id,
              title,
              createdAt: new Date().toISOString(),
              modelUsed: payload.modelUsed,
              durationMs: payload.durationMs,
              tool: 'quiz',
              data: payload.data,
            }
          : payload.tool === 'rubric'
          ? {
              id,
              title,
              createdAt: new Date().toISOString(),
              modelUsed: payload.modelUsed,
              durationMs: payload.durationMs,
              tool: 'rubric',
              data: payload.data,
            }
          : payload.tool === 'grade'
          ? {
              id,
              title,
              createdAt: new Date().toISOString(),
              modelUsed: payload.modelUsed,
              durationMs: payload.durationMs,
              tool: 'grade',
              data: payload.data,
            }
          : {
              id,
              title,
              createdAt: new Date().toISOString(),
              modelUsed: payload.modelUsed,
              durationMs: payload.durationMs,
              tool: 'explainer',
              data: payload.data,
            };

      onSaveArtifact(saved);
      onEmitLogs([
        {
          tag: 'DONE',
          message: `Teacher Studio saved "${title}" in ${(payload.durationMs / 1000).toFixed(2)}s`,
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Network error while generating classroom resource.';
      setFormError(msg);
      onEmitLogs([{ tag: 'ERROR', message: msg }]);
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <section className="flex h-full flex-col overflow-y-auto bg-[#F5F6F8] px-4 py-5 sm:px-6 dark:bg-[#0B0F17]">
      <div className="mx-auto w-full max-w-6xl space-y-5">
        {/* Studio Header + Tool Selector */}
        <div className="no-print flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                Educator Workspace · Classroom Builders
              </p>
              <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
                Teacher Studio
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Build paced lesson plans, interactive quizzes, clickable grading rubrics, and instant student feedback.
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Teacher Studio tools"
            className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900"
          >
            {TOOLS.map((item) => {
              const Icon = item.icon;
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTool(item.id);
                    setFormError(null);
                  }}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Two-Zone Educator Layout */}
        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left Control & Library Deck */}
          <div className="no-print space-y-5 lg:col-span-4">
            <form
              onSubmit={handleGenerate}
              className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {TOOLS.find((t) => t.id === tool)?.label} Configuration
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {TOOLS.find((t) => t.id === tool)?.shortDesc}
              </p>

              <div className="mt-4 space-y-3.5">
                {tool === 'lesson_plan' && (
                  <div>
                    <label
                      htmlFor="teacher-subject"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Subject
                    </label>
                    <input
                      id="teacher-subject"
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="e.g., Physics, Mathematics, History"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="teacher-topic"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {tool === 'grade'
                      ? 'Question / Assignment Prompt'
                      : tool === 'rubric'
                      ? 'Assignment Title or Task'
                      : 'Topic'}
                  </label>
                  <input
                    id="teacher-topic"
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder={
                      tool === 'lesson_plan'
                        ? 'e.g., Solar System & Planetary Orbits'
                        : tool === 'quiz'
                        ? 'e.g., Quadratic Equations'
                        : tool === 'rubric'
                        ? 'e.g., Persuasive Essay on Climate Action'
                        : tool === 'grade'
                        ? 'e.g., Explain why plants need chlorophyll.'
                        : 'e.g., How Electric Circuits Work'
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500"
                  />
                </div>

                {tool === 'grade' && (
                  <div>
                    <label
                      htmlFor="teacher-student-answer"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Student Answer
                    </label>
                    <textarea
                      id="teacher-student-answer"
                      rows={4}
                      value={studentAnswer}
                      onChange={(e) => setStudentAnswer(e.target.value)}
                      placeholder="Paste the student's response here to grade and generate feedback..."
                      className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500"
                    />
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="teacher-grade"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Grade Level
                    </label>
                    <select
                      id="teacher-grade"
                      value={gradeLevel}
                      onChange={(e) =>
                        setGradeLevel(e.target.value as GradeLevel)
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      {GRADE_LEVELS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="teacher-lang"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Teaching Language
                    </label>
                    <select
                      id="teacher-lang"
                      value={language}
                      onChange={(e) =>
                        setLanguage(e.target.value as TeachingLanguage)
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      {LANGUAGES.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {tool === 'lesson_plan' && (
                  <div>
                    <label
                      htmlFor="teacher-duration"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Class Duration:{' '}
                      <span className="font-mono tabular-nums text-blue-600 dark:text-blue-400">
                        {durationMinutes} min
                      </span>
                    </label>
                    <input
                      id="teacher-duration"
                      type="range"
                      min={20}
                      max={90}
                      step={5}
                      value={durationMinutes}
                      onChange={(e) =>
                        setDurationMinutes(Number(e.target.value))
                      }
                      className="mt-2 w-full accent-blue-600"
                    />
                  </div>
                )}

                {tool === 'quiz' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="teacher-qcount"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        Questions
                      </label>
                      <select
                        id="teacher-qcount"
                        value={questionCount}
                        onChange={(e) =>
                          setQuestionCount(Number(e.target.value))
                        }
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        {[3, 5, 8, 10].map((n) => (
                          <option key={n} value={n}>
                            {n} Questions
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="teacher-difficulty"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        Difficulty
                      </label>
                      <select
                        id="teacher-difficulty"
                        value={difficulty}
                        onChange={(e) => setDifficulty(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                        <option value="Mixed">Mixed</option>
                      </select>
                    </div>
                  </div>
                )}

                {tool === 'rubric' && (
                  <div>
                    <label
                      htmlFor="teacher-criteria"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Criteria Rows:{' '}
                      <span className="font-mono tabular-nums text-blue-600 dark:text-blue-400">
                        {criteriaCount}
                      </span>
                    </label>
                    <input
                      id="teacher-criteria"
                      type="range"
                      min={3}
                      max={6}
                      step={1}
                      value={criteriaCount}
                      onChange={(e) =>
                        setCriteriaCount(Number(e.target.value))
                      }
                      className="mt-2 w-full accent-blue-600"
                    />
                  </div>
                )}

                {tool === 'grade' && (
                  <div>
                    <label
                      htmlFor="teacher-maxmarks"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Maximum Marks
                    </label>
                    <input
                      id="teacher-maxmarks"
                      type="number"
                      min={1}
                      max={100}
                      value={maxMarks}
                      onChange={(e) =>
                        setMaxMarks(Math.max(1, Number(e.target.value) || 10))
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                )}

                {tool === 'explainer' && (
                  <div>
                    <label
                      htmlFor="teacher-analogy"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Analogy Style
                    </label>
                    <select
                      id="teacher-analogy"
                      value={analogyStyle}
                      onChange={(e) => setAnalogyStyle(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="Everyday Life">Everyday Life</option>
                      <option value="Sports & Games">Sports &amp; Games</option>
                      <option value="Storytelling">Storytelling</option>
                      <option value="Visual & Mechanical">
                        Visual &amp; Mechanical
                      </option>
                    </select>
                  </div>
                )}

                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <span>{formError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isGenerating}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <span>
                      Generate {TOOLS.find((t) => t.id === tool)?.label}
                    </span>
                  )}
                </button>
              </div>
            </form>

            {/* Saved Library & Ready Samples */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Resource Library
                </h2>
                <span className="font-mono text-xs tabular-nums text-slate-500">
                  {artifacts.length} saved
                </span>
              </div>

              <div className="space-y-1.5">
                {artifacts.map((item) => {
                  const isActive = item.id === activeArtifact?.id;
                  return (
                    <div
                      key={item.id}
                      className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2 transition ${
                        isActive
                          ? 'bg-blue-50 text-blue-900 dark:bg-blue-950/60 dark:text-blue-100'
                          : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectArtifact(item.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-xs font-semibold">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.tool === 'lesson_plan'
                            ? 'Lesson Plan'
                            : item.tool === 'quiz'
                            ? 'Interactive Quiz'
                            : item.tool === 'rubric'
                            ? 'Rubric Matrix'
                            : item.tool === 'grade'
                            ? 'Evaluation'
                            : 'Concept Guide'}
                        </p>
                      </button>

                      {artifacts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteArtifact(item.id)}
                          aria-label={`Delete ${item.title}`}
                          className="rounded-md p-1 text-slate-400 opacity-0 transition hover:bg-slate-200 hover:text-rose-600 group-hover:opacity-100 focus:opacity-100 dark:hover:bg-slate-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Output Stage */}
          <div className="lg:col-span-8">
            {isGenerating ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600 dark:text-blue-400" />
                <p className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-white">
                  Designing classroom material...
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                  Structuring age-appropriate objectives, activities, and checks with {model}.
                </p>
              </div>
            ) : activeArtifact ? (
              <TeacherArtifactView
                key={activeArtifact.id}
                artifact={activeArtifact}
                onContinueInChat={onContinueInChat}
              />
            ) : (
              <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
                <GraduationCap className="h-9 w-9 text-slate-400" />
                <p className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
                  Ready to build classroom resources
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                  Choose a tool on the left, enter a topic, and generate structured lesson plans, quizzes, or rubrics.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
