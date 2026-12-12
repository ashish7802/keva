import type {
  ApiErrorCode,
  ChatSession,
  ConceptExplainerData,
  GradeEvaluationData,
  LessonPlanData,
  QuizData,
  QuizQuestion,
  RubricData,
  SavedTeacherArtifact,
} from './types';

export type MessageRoute = 'NEWS' | 'LOCAL_TASK' | 'CHAT';

const LOCAL_TASK_PATTERN =
  /\b(ram|cpu|uptime|system\s*stats|pc\s*stats|computer\s*stats|open\s+(vscode|vs\s*code|chrome|edge|notepad|calculator|explorer|terminal)|launch\s+(vscode|chrome|edge|notepad|calculator|explorer|terminal)|create\s+(a\s+)?(quick\s+)?note|save\s+(a\s+)?note|list\s+(my\s+)?(saved\s+)?notes|kovanotes|clipboard)\b/i;

const LIVE_SEARCH_PATTERN =
  /\b(news|headlines|aaj\s+ki|today'?s?\s+news|latest\s+(news|updates|tech|ai|headlines)|current\s+events|trending|weather|live\s+score|stock\s+price|briefing|breaking\s+news|2026\s+news)\b/i;

export function classifyMessageRoute(
  message: string,
  forceSearch = false
): MessageRoute {
  const clean = message.trim();
  if (!clean) return 'CHAT';
  if (forceSearch) return 'NEWS';
  if (LOCAL_TASK_PATTERN.test(clean)) return 'LOCAL_TASK';
  if (LIVE_SEARCH_PATTERN.test(clean)) return 'NEWS';
  return 'CHAT';
}

export function parseGeminiError(error: unknown): {
  message: string;
  errorCode: ApiErrorCode;
  status: number;
} {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const lower = raw.toLowerCase();

  if (
    lower.includes('gemini_api_key is not configured') ||
    lower.includes('missing api key')
  ) {
    return {
      message:
        'GEMINI_API_KEY is missing. Please configure it in Settings > Secrets.',
      errorCode: 'MISSING_API_KEY',
      status: 500,
    };
  }

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('unauthorized') ||
    lower.includes('"status":401') ||
    lower.includes('"status": 401') ||
    lower.includes(' 401')
  ) {
    return {
      message:
        'Your Gemini API key appears invalid or expired. Please check your key in Settings > Secrets.',
      errorCode: 'INVALID_API_KEY',
      status: 401,
    };
  }

  if (
    lower.includes('permission_denied') ||
    lower.includes('"status":403') ||
    lower.includes('"status": 403') ||
    lower.includes(' 403')
  ) {
    return {
      message:
        'Permission denied by Gemini API. Check your API key permissions in Settings > Secrets.',
      errorCode: 'PERMISSION_DENIED',
      status: 403,
    };
  }

  if (
    lower.includes('not_found') ||
    lower.includes('is not found') ||
    lower.includes('"status":404') ||
    lower.includes('"status": 404')
  ) {
    return {
      message:
        'The selected Gemini model is currently unavailable. Switch to Gemini 4 Hydrogen or Gemini 3.5 Flash-Lite.',
      errorCode: 'MODEL_NOT_FOUND',
      status: 404,
    };
  }

  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      message:
        'Gemini API rate limit or quota reached. Wait a moment and retry, or switch to Gemini 3.5 Flash-Lite.',
      errorCode: 'RATE_LIMIT',
      status: 429,
    };
  }

  const jsonStart = raw.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(raw.slice(jsonStart)) as {
        error?: { message?: string };
        message?: string;
      };
      const cleanMsg = parsed.error?.message || parsed.message;
      if (cleanMsg && typeof cleanMsg === 'string') {
        return {
          message: cleanMsg,
          errorCode: 'API_ERROR',
          status: 500,
        };
      }
    } catch {
      // Ignore malformed JSON blob
    }
  }

  const sanitized = raw
    .replace(/\{[\s\S]*\}/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    message:
      sanitized ||
      'Unable to reach Gemini right now. Please check your connection and try again.',
    errorCode: 'API_ERROR',
    status: 500,
  };
}

export function calculateQuizScore(
  questions: QuizQuestion[],
  answers: Record<string, number>
): {
  answeredCount: number;
  correctCount: number;
  totalQuestions: number;
  percentage: number;
  masteryLabel: string;
} {
  const totalQuestions = questions.length;
  let answeredCount = 0;
  let correctCount = 0;

  for (const q of questions) {
    const chosen = answers[q.id];
    if (typeof chosen === 'number') {
      answeredCount += 1;
      if (chosen === q.correctIndex) {
        correctCount += 1;
      }
    }
  }

  const percentage =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  let masteryLabel = 'Needs Review';
  if (percentage >= 90) masteryLabel = 'Mastery Achieved';
  else if (percentage >= 75) masteryLabel = 'Proficient';
  else if (percentage >= 50) masteryLabel = 'Developing';

  return {
    answeredCount,
    correctCount,
    totalQuestions,
    percentage,
    masteryLabel,
  };
}

export type RubricLevelKey = 'exemplary' | 'proficient' | 'developing' | 'beginning';

const RUBRIC_MULTIPLIERS: Record<RubricLevelKey, number> = {
  exemplary: 1,
  proficient: 0.8,
  developing: 0.6,
  beginning: 0.35,
};

export function calculateRubricScore(
  rubric: RubricData,
  selections: Record<number, RubricLevelKey>
): {
  earnedPoints: number;
  maxPoints: number;
  scoredCriteria: number;
  totalCriteria: number;
  percentage: number;
  letterGrade: string;
} {
  const maxPoints = rubric.criteria.reduce(
    (sum, c) => sum + (Number.isFinite(c.weightPoints) ? c.weightPoints : 0),
    0
  );
  let earnedPoints = 0;
  let scoredCriteria = 0;

  rubric.criteria.forEach((criterion, index) => {
    const level = selections[index];
    if (level) {
      scoredCriteria += 1;
      earnedPoints += Math.round(criterion.weightPoints * RUBRIC_MULTIPLIERS[level] * 10) / 10;
    }
  });

  const percentage =
    maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 0;

  let letterGrade = 'F';
  if (percentage >= 90) letterGrade = 'A';
  else if (percentage >= 80) letterGrade = 'B';
  else if (percentage >= 70) letterGrade = 'C';
  else if (percentage >= 60) letterGrade = 'D';

  return {
    earnedPoints: Math.round(earnedPoints * 10) / 10,
    maxPoints,
    scoredCriteria,
    totalCriteria: rubric.criteria.length,
    percentage,
    letterGrade,
  };
}

export function formatLessonPlanToMarkdown(plan: LessonPlanData): string {
  const lines: string[] = [
    `# ${plan.title}`,
    `**Subject:** ${plan.subject} · **Grade Level:** ${plan.gradeLevel} · **Duration:** ${plan.durationMinutes} min`,
    '',
    plan.summary,
    '',
    '## Learning Objectives',
    ...plan.objectives.map((o) => `- ${o}`),
    '',
    '## Materials Needed',
    ...plan.materialsNeeded.map((m) => `- ${m}`),
    '',
    '## Warm-Up Hook',
    plan.warmUpHook,
    '',
    '## Lesson Timeline',
    '| Phase | Time | Teacher Action | Student Activity |',
    '| --- | --- | --- | --- |',
    ...plan.timeline.map(
      (t) =>
        `| ${t.phase} | ${t.minutes} min | ${t.teacherAction} | ${t.studentActivity} |`
    ),
    '',
    '## Differentiation',
    `- **Support:** ${plan.differentiation.support}`,
    `- **Extension:** ${plan.differentiation.extension}`,
    '',
    '## Exit Ticket',
    ...plan.exitTicket.map((q, i) => `${i + 1}. ${q}`),
  ];
  return lines.join('\n');
}

export function formatQuizToMarkdown(
  quiz: QuizData,
  includeAnswers = true
): string {
  const letters = ['A', 'B', 'C', 'D', 'E'];
  const lines: string[] = [
    `# ${quiz.title}`,
    `**Topic:** ${quiz.topic} · **Grade Level:** ${quiz.gradeLevel} · **Difficulty:** ${quiz.difficulty}`,
    '',
    quiz.instructions,
    '',
  ];

  quiz.questions.forEach((q, idx) => {
    lines.push(`### ${idx + 1}. ${q.question}`);
    q.options.forEach((opt, optIdx) => {
      lines.push(`- **${letters[optIdx] ?? optIdx + 1}.** ${opt}`);
    });
    if (includeAnswers) {
      lines.push(
        `\n> **Answer:** ${letters[q.correctIndex] ?? q.correctIndex + 1} — ${q.explanation}`
      );
    }
    lines.push('');
  });

  return lines.join('\n');
}

export function formatRubricToMarkdown(rubric: RubricData): string {
  const lines: string[] = [
    `# ${rubric.title}`,
    `**Grade Level:** ${rubric.gradeLevel} · **Total Points:** ${rubric.totalPoints}`,
    '',
    rubric.overview,
    '',
    '| Criterion | Pts | Exemplary (100%) | Proficient (80%) | Developing (60%) | Beginning (35%) |',
    '| --- | ---: | --- | --- | --- | --- |',
    ...rubric.criteria.map(
      (c) =>
        `| **${c.name}** | ${c.weightPoints} | ${c.exemplary} | ${c.proficient} | ${c.developing} | ${c.beginning} |`
    ),
  ];
  return lines.join('\n');
}

export function formatEvaluationToMarkdown(evalData: GradeEvaluationData): string {
  return [
    `# Student Answer Evaluation`,
    `**Score:** ${evalData.scoreAwarded} / ${evalData.maxMarks} (${evalData.percentage}% · ${evalData.gradeLabel})`,
    '',
    '## Strengths',
    ...evalData.strengths.map((s) => `- ${s}`),
    '',
    '## Areas for Improvement',
    ...evalData.improvements.map((i) => `- ${i}`),
    '',
    '## Model Answer',
    evalData.modelAnswer,
    '',
    '## Teacher Feedback',
    evalData.teacherComment,
  ].join('\n');
}

export function formatExplainerToMarkdown(exp: ConceptExplainerData): string {
  return [
    `# ${exp.topic}`,
    `**Grade Level:** ${exp.gradeLevel} · **Analogy Style:** ${exp.analogyStyle}`,
    '',
    '## Core Idea',
    exp.coreIdea,
    '',
    '## Real-World Analogy',
    exp.realWorldAnalogy,
    '',
    '## Step-by-Step Breakdown',
    ...exp.stepByStep.map((s, i) => `${i + 1}. ${s}`),
    '',
    '## Key Vocabulary',
    ...exp.keyTerms.map((k) => `- **${k.term}:** ${k.definition}`),
    '',
    '## Common Misconceptions',
    ...exp.commonMisconceptions.map((m) => `- ${m}`),
    '',
    '## Check for Understanding',
    ...exp.checkQuestions.map((q, i) => `${i + 1}. ${q}`),
  ].join('\n');
}

export function formatSessionToMarkdown(session: ChatSession): string {
  const lines: string[] = [
    `# ${session.title}`,
    `Exported from Kova · ${new Date().toLocaleDateString()}`,
    '',
  ];
  for (const msg of session.messages) {
    lines.push(`## ${msg.role === 'user' ? 'You' : 'Kova'} (${msg.timestamp})`);
    lines.push(msg.content);
    lines.push('');
  }
  return lines.join('\n');
}

export const SAMPLE_TEACHER_ARTIFACTS: SavedTeacherArtifact[] = [
  {
    id: 'sample-quiz-photosynthesis',
    tool: 'quiz',
    title: 'Photosynthesis & Cellular Energy Check',
    createdAt: '2026-12-12T04:00:00.000Z',
    data: {
      title: 'Photosynthesis & Cellular Energy Check',
      topic: 'Photosynthesis',
      gradeLevel: 'Grade 9-10',
      difficulty: 'Medium',
      instructions:
        'Select the single best answer for each question. Review the feedback to strengthen conceptual understanding.',
      questions: [
        {
          id: 'q1',
          question:
            'Which organelle is primarily responsible for capturing light energy during photosynthesis?',
          options: [
            'Mitochondrion',
            'Chloroplast',
            'Ribosome',
            'Golgi apparatus',
          ],
          correctIndex: 1,
          explanation:
            'Chloroplasts contain chlorophyll pigments inside thylakoid membranes that absorb light energy.',
          bloomLevel: 'Remember',
        },
        {
          id: 'q2',
          question:
            'What are the two main outputs produced when plants complete photosynthesis?',
          options: [
            'Carbon dioxide and water',
            'Nitrogen and starch',
            'Glucose and oxygen',
            'Lactic acid and ATP',
          ],
          correctIndex: 2,
          explanation:
            'Using sunlight, water, and CO2, plants synthesize glucose (C6H12O6) and release oxygen (O2) as a byproduct.',
          bloomLevel: 'Understand',
        },
        {
          id: 'q3',
          question:
            'If a healthy potted plant is placed in a completely dark room for 48 hours, which stage of photosynthesis stops first?',
          options: [
            'Light-dependent reactions in the thylakoid',
            'Root water absorption by osmosis',
            'Cellular respiration in mitochondria',
            'Gas exchange through the soil',
          ],
          correctIndex: 0,
          explanation:
            'Light-dependent reactions directly require photons to excite electrons and produce ATP and NADPH.',
          bloomLevel: 'Apply',
        },
      ],
    },
  },
  {
    id: 'sample-lesson-newtons-laws',
    tool: 'lesson_plan',
    title: "Newton's Second Law in Everyday Motion",
    createdAt: '2026-12-12T03:30:00.000Z',
    data: {
      title: "Newton's Second Law in Everyday Motion",
      subject: 'Physics',
      gradeLevel: 'Grade 9-10',
      durationMinutes: 45,
      summary:
        'Students investigate how force and mass jointly determine acceleration using quick classroom demonstrations and F = ma problem solving.',
      objectives: [
        'Explain the relationship between net force, mass, and acceleration.',
        'Calculate unknown force, mass, or acceleration using F = ma with SI units.',
        'Predict how doubling mass or net force changes an object’s acceleration.',
      ],
      materialsNeeded: [
        'Whiteboard & markers',
        'Two rolling carts or toy cars (one weighted)',
        'Spring scale or rubber bands',
        'Printed 3-problem exit ticket slip',
      ],
      warmUpHook:
        'Ask students: Why is it much easier to push an empty shopping cart up to speed than a full cart loaded with textbooks, even when you push equally hard?',
      timeline: [
        {
          phase: 'Engage & Predict',
          minutes: 7,
          teacherAction: 'Demonstrate pushing empty vs. weighted cart with equal force.',
          studentActivity: 'Write a 1-sentence prediction and share with a neighbor.',
        },
        {
          phase: 'Direct Instruction',
          minutes: 13,
          teacherAction: 'Derive F = ma, clarify Newtons (kg·m/s²), and solve 2 guided examples.',
          studentActivity: 'Annotate formula triangle and check unit conversions in notebooks.',
        },
        {
          phase: 'Guided Lab Practice',
          minutes: 18,
          teacherAction: 'Circulate and coach pairs through 4 tiered word problems.',
          studentActivity: 'Solve real-world scenarios (bicycle, cricket ball, elevator) in pairs.',
        },
        {
          phase: 'Exit Ticket & Debrief',
          minutes: 7,
          teacherAction: 'Collect quick checks and address the top misconception.',
          studentActivity: 'Complete 2 numerical + 1 conceptual exit prompt independently.',
        },
      ],
      differentiation: {
        support:
          'Provide a worked unit-conversion reference strip and highlight known/unknown variables in color.',
        extension:
          'Challenge fast finishers to include friction force (F_net = F_applied - F_friction) before solving for acceleration.',
      },
      exitTicket: [
        'A 4 kg box accelerates at 3 m/s². What net force is acting on it?',
        'If the net force stays constant and mass doubles, what happens to acceleration?',
      ],
    },
  },
  {
    id: 'sample-rubric-lab-report',
    tool: 'rubric',
    title: 'Science Lab Investigation Rubric',
    createdAt: '2026-12-12T03:00:00.000Z',
    data: {
      title: 'Science Lab Investigation Rubric',
      gradeLevel: 'Grade 9-10',
      totalPoints: 40,
      overview:
        'Click any performance cell in each row to calculate a live student score tally.',
      criteria: [
        {
          name: 'Hypothesis & Variables',
          weightPoints: 10,
          exemplary: 'Testable hypothesis with independent, dependent, and control variables clearly defined.',
          proficient: 'Clear hypothesis with most variables correctly identified.',
          developing: 'Hypothesis stated, but control or dependent variables are vague.',
          beginning: 'Hypothesis missing or does not align with the experiment.',
        },
        {
          name: 'Data Collection & Accuracy',
          weightPoints: 10,
          exemplary: 'Complete, well-labeled tables with correct SI units and repeated trials.',
          proficient: 'Accurate measurements recorded with minor unit or label omissions.',
          developing: 'Partial data recorded or inconsistent units across trials.',
          beginning: 'Data incomplete, unlabeled, or missing measurements.',
        },
        {
          name: 'Analysis & Evidence',
          weightPoints: 12,
          exemplary: 'Insightful trend analysis citing numerical evidence and addressing error sources.',
          proficient: 'Accurate interpretation of results linked to collected data.',
          developing: 'Basic summary of results without referencing specific numbers.',
          beginning: 'Conclusion is unsupported or contradicts the recorded data.',
        },
        {
          name: 'Clarity & Organization',
          weightPoints: 8,
          exemplary: 'Clean structure, concise scientific prose, and clearly labeled diagrams.',
          proficient: 'Logical sections with clear, readable explanations.',
          developing: 'Some sections disorganized or difficult to follow.',
          beginning: 'Missing required sections and unclear presentation.',
        },
      ],
    },
  },
];
