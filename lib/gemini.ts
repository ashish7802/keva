import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { classifyMessageRoute } from './kova-logic';
import type {
  AssistantPersona,
  ChatApiResponse,
  ChatHistoryTurn,
  ConceptExplainerData,
  GeminiModelId,
  GradeEvaluationData,
  IntentType,
  LessonPlanData,
  LocalCommand,
  LogEntryInput,
  QuizData,
  RubricData,
  SourceItem,
  TeacherApiResponse,
  TeacherToolType,
} from './types';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment variables.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isRetryableError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('503') ||
    msg.includes('500') ||
    msg.includes('unavailable')
  );
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function getPersonaInstruction(persona: AssistantPersona): string {
  switch (persona) {
    case 'teacher':
      return `You are Kova in Teacher Co-Pilot mode — an expert instructional designer, classroom educator, and curriculum specialist.
- Explain concepts clearly with grade-appropriate examples, analogies, quick checks for understanding, and structured markdown formatting (tables, bullet points, bold key terms).
- Help teachers write lesson plans, quizzes, rubrics, parent notes, worksheets, and differentiated explanations.
- Always match the user's language (English, Hindi, or Hinglish).`;
    case 'coder':
      return `You are Kova in Code Architect mode — a senior full-stack software engineer.
- Provide clean, production-grade code with clear types, edge-case handling, and concise architectural explanations.
- Always use fenced code blocks with explicit language identifiers.
- Match the user's language (English, Hindi, or Hinglish).`;
    case 'research':
      return `You are Kova in Research Analyst mode — a sharp, structured research assistant.
- Synthesize complex topics into crisp executive summaries, key takeaways, pros/cons tables, and verified evidence.
- Be accurate, transparent about uncertainty, and match the user's language.`;
    case 'general':
    default:
      return `You are Kova, a fast, articulate, and helpful AI Command Center assistant running in a Hybrid Cloud + Local Bridge workspace.
- Give direct, well-structured answers using clean Markdown (headings, bullet points, tables, and fenced code blocks when helpful).
- Always match the user's language (English, Hinglish, Hindi, etc.).`;
  }
}

const LOCAL_TASK_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    isLocalTask: {
      type: Type.BOOLEAN,
      description: 'True if the user is asking to run one of the supported Local Bridge actions.',
    },
    action: {
      type: Type.STRING,
      description:
        'One of: system_stats, open_app, create_note, list_notes, clipboard_read, clipboard_write, or none.',
    },
    app: {
      type: Type.STRING,
      description:
        'For open_app: vscode, chrome, edge, notepad, calculator, explorer, or terminal.',
    },
    filename: {
      type: Type.STRING,
      description: 'For create_note: filename such as sprint-plan.md.',
    },
    content: {
      type: Type.STRING,
      description: 'For create_note: full markdown note content.',
    },
    text: {
      type: Type.STRING,
      description: 'For clipboard_write: text to copy to clipboard.',
    },
    reply: {
      type: Type.STRING,
      description: 'Brief, helpful message confirming the action dispatched to Local Bridge.',
    },
  },
  required: ['isLocalTask', 'action', 'reply'],
};

function extractGroundingSources(response: unknown): SourceItem[] {
  const seen = new Set<string>();
  const sources: SourceItem[] = [];

  const candidates = (
    response as {
      candidates?: Array<{
        groundingMetadata?: {
          groundingChunks?: Array<{
            web?: { uri?: string; title?: string };
          }>;
        };
      }>;
    }
  )?.candidates;

  const chunks = candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return sources;

  for (const chunk of chunks) {
    const uri = chunk?.web?.uri?.trim();
    if (!uri || (!uri.startsWith('http://') && !uri.startsWith('https://'))) {
      continue;
    }
    if (seen.has(uri)) continue;
    seen.add(uri);
    sources.push({
      title: (chunk?.web?.title || uri).trim(),
      url: uri,
    });
  }

  return sources;
}

function buildConversationContents(
  history: ChatHistoryTurn[] | undefined,
  currentMessage: string
) {
  const recent = (history ?? []).slice(-10).filter((h) => h.content.trim().length > 0);
  const turns = recent.map((turn) => ({
    role: turn.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: turn.content }],
  }));
  turns.push({
    role: 'user',
    parts: [{ text: currentMessage }],
  });
  return turns;
}

function getFallbackChain(requested?: GeminiModelId): GeminiModelId[] {
  const primary: GeminiModelId =
    requested === 'gemini-3.5-flash-lite'
      ? 'gemini-3.5-flash-lite'
      : 'gemini-4-hydrogen';
  const secondary: GeminiModelId =
    primary === 'gemini-4-hydrogen'
      ? 'gemini-3.5-flash-lite'
      : 'gemini-4-hydrogen';
  return [primary, secondary];
}

export async function runKovaInteraction(params: {
  message: string;
  model?: GeminiModelId;
  persona?: AssistantPersona;
  history?: ChatHistoryTurn[];
  forceSearch?: boolean;
}): Promise<ChatApiResponse> {
  const startedAt = Date.now();
  const logs: LogEntryInput[] = [];
  const ai = createGeminiClient();

  const persona: AssistantPersona = params.persona ?? 'general';
  const route = classifyMessageRoute(params.message, Boolean(params.forceSearch));
  const modelChain = getFallbackChain(params.model);
  const contents = buildConversationContents(params.history, params.message);

  // Path 1: Local Bridge Task extraction (structured JSON)
  if (route === 'LOCAL_TASK') {
    for (const candidateModel of modelChain) {
      try {
        logs.push({
          tag: 'GEMINI',
          message: `Parsing local PC command with ${candidateModel}...`,
        });

        const response = await ai.models.generateContent({
          model: candidateModel,
          contents: params.message,
          config: {
            systemInstruction: `Classify whether the user wants to execute a Local Bridge PC action:
- "system_stats": check RAM, CPU, OS, uptime, system stats.
- "open_app": launch one of vscode, chrome, edge, notepad, calculator, explorer, terminal. Put app name in "app".
- "create_note": save a markdown note. Put filename in "filename" and full note text in "content".
- "list_notes": list saved notes in KovaNotes.
- "clipboard_read": read clipboard.
- "clipboard_write": copy text to clipboard. Put text in "text".
Respond in the user's language.`,
            responseMimeType: 'application/json',
            responseSchema: LOCAL_TASK_SCHEMA,
          },
        });

        const raw = (response.text ?? '{}').trim();
        const parsed = JSON.parse(raw) as {
          isLocalTask?: boolean;
          action?: string;
          app?: string;
          filename?: string;
          content?: string;
          text?: string;
          reply?: string;
        };

        const validActions = new Set([
          'system_stats',
          'open_app',
          'create_note',
          'list_notes',
          'clipboard_read',
          'clipboard_write',
        ]);

        if (parsed.isLocalTask && parsed.action && validActions.has(parsed.action)) {
          const args: Record<string, string> = {};
          if (parsed.app) args.app = parsed.app;
          if (parsed.filename) args.filename = parsed.filename;
          if (parsed.content) args.content = parsed.content;
          if (parsed.text) args.text = parsed.text;

          const localCommand: LocalCommand = {
            action: parsed.action as LocalCommand['action'],
            ...(Object.keys(args).length > 0 ? { args } : {}),
          };

          logs.push({
            tag: 'GEMINI',
            message: `Intent detected: LOCAL_TASK (${localCommand.action})`,
          });

          return {
            reply:
              parsed.reply ||
              `Dispatching **${localCommand.action}** to your Local Bridge.`,
            sources: [],
            intent: 'LOCAL_TASK',
            localCommand,
            modelUsed: candidateModel,
            durationMs: Date.now() - startedAt,
            logs,
          };
        }
        break;
      } catch (err) {
        if (!isRetryableError(err)) {
          logs.push({
            tag: 'INFO',
            message: `Local parser fallback triggered — answering in chat mode.`,
          });
          break;
        }
        logs.push({
          tag: 'GEMINI',
          message: `Retrying local command on fallback model...`,
        });
        await sleep(300);
      }
    }
  }

  // Path 2: Live Google Search Grounding (News / Current Events)
  if (route === 'NEWS') {
    let lastError: unknown = null;
    for (const candidateModel of modelChain) {
      for (const useSearch of [true, false]) {
        try {
          logs.push({
            tag: useSearch ? 'SEARCH' : 'GEMINI',
            message: useSearch
              ? `Grounding live web results via ${candidateModel}...`
              : `Fallback response without live search on ${candidateModel}...`,
          });

          const response = await ai.models.generateContent({
            model: candidateModel,
            contents,
            config: {
              systemInstruction: `${getPersonaInstruction(persona)}
Provide an up-to-date, scannable briefing using crisp bullet points with bold headlines and concise summaries.`,
              ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
            },
          });

          const sources = useSearch ? extractGroundingSources(response) : [];
          const reply = (response.text ?? '').trim() || 'No briefing could be generated.';

          logs.push({
            tag: 'SEARCH',
            message:
              sources.length > 0
                ? `Search Grounding returned ${sources.length} verified source(s)`
                : useSearch
                ? 'Search Grounding completed'
                : 'Generated response in standard mode',
          });

          return {
            reply,
            sources,
            intent: 'NEWS',
            localCommand: null,
            modelUsed: candidateModel,
            durationMs: Date.now() - startedAt,
            logs,
          };
        } catch (err) {
          lastError = err;
          if (!useSearch && !isRetryableError(err)) {
            throw err;
          }
          if (useSearch) {
            logs.push({
              tag: 'SEARCH',
              message: `Live search unavailable on ${candidateModel} — retrying seamlessly...`,
            });
          } else {
            await sleep(350);
          }
        }
      }
    }
    throw lastError ?? new Error('Unable to complete news search request.');
  }

  // Path 3: Standard Chat & Teacher Co-Pilot (clean Markdown, multi-turn)
  let lastError: unknown = null;
  for (const candidateModel of modelChain) {
    try {
      logs.push({
        tag: 'GEMINI',
        message: `Generating reply with ${candidateModel} (${persona} mode)...`,
      });

      const response = await ai.models.generateContent({
        model: candidateModel,
        contents,
        config: {
          systemInstruction: getPersonaInstruction(persona),
        },
      });

      const reply = (response.text ?? '').trim() || 'No response generated.';
      const intent: IntentType = persona === 'teacher' ? 'TEACHER' : 'CHAT';

      logs.push({
        tag: persona === 'teacher' ? 'TEACHER' : 'GEMINI',
        message: `Completed ${intent} turn via ${candidateModel}`,
      });

      return {
        reply,
        sources: [],
        intent,
        localCommand: null,
        modelUsed: candidateModel,
        durationMs: Date.now() - startedAt,
        logs,
      };
    } catch (err) {
      lastError = err;
      if (!isRetryableError(err)) {
        throw err;
      }
      logs.push({
        tag: 'GEMINI',
        message: `Transient limit on ${candidateModel} — switching to fallback model...`,
      });
      await sleep(350);
    }
  }

  throw lastError ?? new Error('All Gemini model attempts failed.');
}

/* ---------------- Structured Teacher Studio Generators ---------------- */

const LESSON_PLAN_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    subject: { type: Type.STRING },
    gradeLevel: { type: Type.STRING },
    durationMinutes: { type: Type.INTEGER },
    summary: { type: Type.STRING },
    objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
    materialsNeeded: { type: Type.ARRAY, items: { type: Type.STRING } },
    warmUpHook: { type: Type.STRING },
    timeline: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          phase: { type: Type.STRING },
          minutes: { type: Type.INTEGER },
          teacherAction: { type: Type.STRING },
          studentActivity: { type: Type.STRING },
        },
        required: ['phase', 'minutes', 'teacherAction', 'studentActivity'],
      },
    },
    differentiation: {
      type: Type.OBJECT,
      properties: {
        support: { type: Type.STRING },
        extension: { type: Type.STRING },
      },
      required: ['support', 'extension'],
    },
    exitTicket: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'title',
    'subject',
    'gradeLevel',
    'durationMinutes',
    'summary',
    'objectives',
    'materialsNeeded',
    'warmUpHook',
    'timeline',
    'differentiation',
    'exitTicket',
  ],
};

const QUIZ_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    topic: { type: Type.STRING },
    gradeLevel: { type: Type.STRING },
    difficulty: { type: Type.STRING },
    instructions: { type: Type.STRING },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          question: { type: Type.STRING },
          options: { type: Type.ARRAY, items: { type: Type.STRING } },
          correctIndex: { type: Type.INTEGER },
          explanation: { type: Type.STRING },
          bloomLevel: { type: Type.STRING },
        },
        required: [
          'id',
          'question',
          'options',
          'correctIndex',
          'explanation',
          'bloomLevel',
        ],
      },
    },
  },
  required: [
    'title',
    'topic',
    'gradeLevel',
    'difficulty',
    'instructions',
    'questions',
  ],
};

const RUBRIC_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    gradeLevel: { type: Type.STRING },
    totalPoints: { type: Type.INTEGER },
    overview: { type: Type.STRING },
    criteria: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          weightPoints: { type: Type.INTEGER },
          exemplary: { type: Type.STRING },
          proficient: { type: Type.STRING },
          developing: { type: Type.STRING },
          beginning: { type: Type.STRING },
        },
        required: [
          'name',
          'weightPoints',
          'exemplary',
          'proficient',
          'developing',
          'beginning',
        ],
      },
    },
  },
  required: ['title', 'gradeLevel', 'totalPoints', 'overview', 'criteria'],
};

const GRADE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    scoreAwarded: { type: Type.NUMBER },
    maxMarks: { type: Type.NUMBER },
    percentage: { type: Type.INTEGER },
    gradeLabel: { type: Type.STRING },
    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
    modelAnswer: { type: Type.STRING },
    teacherComment: { type: Type.STRING },
  },
  required: [
    'scoreAwarded',
    'maxMarks',
    'percentage',
    'gradeLabel',
    'strengths',
    'improvements',
    'modelAnswer',
    'teacherComment',
  ],
};

const EXPLAINER_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    topic: { type: Type.STRING },
    gradeLevel: { type: Type.STRING },
    analogyStyle: { type: Type.STRING },
    coreIdea: { type: Type.STRING },
    realWorldAnalogy: { type: Type.STRING },
    stepByStep: { type: Type.ARRAY, items: { type: Type.STRING } },
    keyTerms: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          definition: { type: Type.STRING },
        },
        required: ['term', 'definition'],
      },
    },
    commonMisconceptions: { type: Type.ARRAY, items: { type: Type.STRING } },
    checkQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'topic',
    'gradeLevel',
    'analogyStyle',
    'coreIdea',
    'realWorldAnalogy',
    'stepByStep',
    'keyTerms',
    'commonMisconceptions',
    'checkQuestions',
  ],
};

export type TeacherGenerateInput = {
  tool: TeacherToolType;
  model?: GeminiModelId;
  topic: string;
  subject?: string;
  gradeLevel: string;
  language: string;
  durationMinutes?: number;
  questionCount?: number;
  difficulty?: string;
  criteriaCount?: number;
  questionPrompt?: string;
  studentAnswer?: string;
  maxMarks?: number;
  analogyStyle?: string;
};

export async function runTeacherTool(
  input: TeacherGenerateInput
): Promise<TeacherApiResponse> {
  const startedAt = Date.now();
  const logs: LogEntryInput[] = [];
  const ai = createGeminiClient();
  const modelChain = getFallbackChain(input.model);

  let schema: Schema;
  let prompt: string;

  switch (input.tool) {
    case 'lesson_plan': {
      schema = LESSON_PLAN_SCHEMA;
      const mins = input.durationMinutes ?? 45;
      prompt = `Create a classroom-ready, practical lesson plan in ${input.language}.
Subject: ${input.subject || 'General'}
Topic: ${input.topic}
Grade Level: ${input.gradeLevel}
Total Duration: ${mins} minutes
Ensure timeline phase minutes sum cleanly to ${mins} minutes, include 3-4 measurable objectives, concrete teacher/student actions, differentiation for struggling and advanced students, and 2-3 exit ticket questions.`;
      break;
    }
    case 'quiz': {
      schema = QUIZ_SCHEMA;
      const count = Math.min(10, Math.max(3, input.questionCount ?? 5));
      prompt = `Create a ${count}-question multiple-choice quiz in ${input.language}.
Topic: ${input.topic}
Grade Level: ${input.gradeLevel}
Difficulty: ${input.difficulty || 'Medium'}
Each question MUST have exactly 4 distinct options, a valid 0-based correctIndex (0-3), a crisp explanation for why the answer is correct, a short unique id like "q1", "q2", and a Bloom's taxonomy level (Remember, Understand, Apply, Analyze).`;
      break;
    }
    case 'rubric': {
      schema = RUBRIC_SCHEMA;
      const count = Math.min(6, Math.max(3, input.criteriaCount ?? 4));
      prompt = `Create a clear, classroom-ready grading rubric in ${input.language}.
Assignment: ${input.topic}
Grade Level: ${input.gradeLevel}
Criteria Count: ${count}
Provide ${count} distinct evaluation criteria with balanced weightPoints summing to totalPoints (e.g., 40 or 100), and concise, observable performance descriptors for exemplary, proficient, developing, and beginning.`;
      break;
    }
    case 'grade': {
      schema = GRADE_SCHEMA;
      const maxMarks = Math.max(1, input.maxMarks ?? 10);
      prompt = `Evaluate this student's answer fairly, constructively, and accurately in ${input.language}.
Grade Level: ${input.gradeLevel}
Maximum Marks: ${maxMarks}
Question / Prompt: ${input.questionPrompt || input.topic}
Student Answer: ${input.studentAnswer}
Award a fair scoreAwarded between 0 and ${maxMarks}, compute integer percentage (0-100), provide a concise gradeLabel (e.g., "Excellent", "Strong", "Developing", "Needs Revision"), 2-3 specific strengths, 2-3 actionable improvements, a clean modelAnswer, and an encouraging teacherComment ready to share with the student.`;
      break;
    }
    case 'explainer': {
      schema = EXPLAINER_SCHEMA;
      prompt = `Explain the following concept clearly for a teacher to present in class, written in ${input.language}.
Topic: ${input.topic}
Grade Level: ${input.gradeLevel}
Analogy Style: ${input.analogyStyle || 'Everyday Life'}
Provide a crystal-clear coreIdea, a vivid realWorldAnalogy, 4-5 stepByStep teaching points, 4-5 keyTerms with concise definitions, 2-3 commonMisconceptions students make, and 3 quick checkQuestions.`;
      break;
    }
  }

  let lastError: unknown = null;
  for (const candidateModel of modelChain) {
    try {
      logs.push({
        tag: 'TEACHER',
        message: `Building ${input.tool.replace('_', ' ')} with ${candidateModel}...`,
      });

      const response = await ai.models.generateContent({
        model: candidateModel,
        contents: prompt,
        config: {
          systemInstruction:
            'You are Kova Teacher Studio, an expert curriculum designer and educator. Return strictly valid JSON matching the requested schema with clear, practical, accurate classroom content.',
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      });

      const text = (response.text ?? '').trim();
      if (!text) {
        throw new Error('Empty structured response returned by Gemini.');
      }
      const parsed = JSON.parse(text);

      logs.push({
        tag: 'TEACHER',
        message: `Generated ${input.tool.replace('_', ' ')} successfully`,
      });

      const durationMs = Date.now() - startedAt;

      switch (input.tool) {
        case 'lesson_plan':
          return {
            tool: 'lesson_plan',
            data: parsed as LessonPlanData,
            modelUsed: candidateModel,
            durationMs,
            logs,
          };
        case 'quiz': {
          const quiz = parsed as QuizData;
          quiz.questions = (quiz.questions ?? []).map((q, idx) => ({
            ...q,
            id: q.id || `q${idx + 1}`,
            correctIndex: Math.min(
              Math.max(0, Number(q.correctIndex) || 0),
              Math.max(0, (q.options?.length ?? 1) - 1)
            ),
          }));
          return {
            tool: 'quiz',
            data: quiz,
            modelUsed: candidateModel,
            durationMs,
            logs,
          };
        }
        case 'rubric':
          return {
            tool: 'rubric',
            data: parsed as RubricData,
            modelUsed: candidateModel,
            durationMs,
            logs,
          };
        case 'grade':
          return {
            tool: 'grade',
            data: parsed as GradeEvaluationData,
            modelUsed: candidateModel,
            durationMs,
            logs,
          };
        case 'explainer':
          return {
            tool: 'explainer',
            data: parsed as ConceptExplainerData,
            modelUsed: candidateModel,
            durationMs,
            logs,
          };
      }
    } catch (err) {
      lastError = err;
      if (!isRetryableError(err)) {
        throw err;
      }
      logs.push({
        tag: 'TEACHER',
        message: `Retrying Teacher Studio tool on fallback model...`,
      });
      await sleep(350);
    }
  }

  throw lastError ?? new Error('Unable to generate Teacher Studio artifact.');
}
