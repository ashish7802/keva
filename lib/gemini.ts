import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  classifyMessageRoute,
  detectCreatorFormat,
  detectLanguage,
  extractWeatherCity,
  parseLocalCommandDeterministic,
} from './kova-logic';
import { fetchLiveNewsAndWeb, fetchUrlContent } from './live-web';
import { fetchWeatherForCity } from './weather';
import type {
  AssistantPersona,
  ChatApiResponse,
  ChatAttachment,
  ChatHistoryTurn,
  ConceptExplainerData,
  CreatedArtifactData,
  CreatedArtifactFormat,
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

const OLLAMA_URL = (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');

function resolveOllamaModel(model?: GeminiModelId): string {
  return model === 'qwen2.5-1.5b-local' ? 'kova-qwen' : 'kova-fast';
}

type OllamaMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

function tryInstantGreeting(
  message: string,
  lang: ReturnType<typeof detectLanguage>
): string | null {
  const clean = message.trim().toLowerCase().replace(/[!?.]+$/g, '');
  if (/^(hi|hello|hey|hii+|yo|hola|namaste)$/.test(clean)) {
    return lang === 'hinglish' || lang === 'hi'
      ? 'Hey! Batao aaj kya kaam karna hai?'
      : 'Hey! What can I do for you right now?';
  }
  if (/^(kaise ho|kya haal hai|how are you|whats up|what's up|wassup|sab badhiya)$/.test(clean)) {
    return lang === 'hinglish' || lang === 'hi'
      ? 'Sab badhiya bhai! Tu bata, aaj kya automate ya code karna hai?'
      : 'Doing great! Ready to help — what are we working on?';
  }
  if (/^(thanks|thank you|thx|shukriya|dhanyavaad)$/.test(clean)) {
    return lang === 'hinglish' || lang === 'hi'
      ? 'Anytime bhai! Kuch aur chahiye toh bol.'
      : 'Anytime! Let me know if you need anything else.';
  }
  if (/^(bye|goodbye|see ya|chalta hu)$/.test(clean)) {
    return lang === 'hinglish' || lang === 'hi'
      ? 'Bye! Jab bhi zaroorat ho, awaaz dena.'
      : 'Catch you later!';
  }
  return null;
}

function loadKovaMemorySnippet(): string {
  try {
    const memPath = path.join(os.homedir(), 'KovaNotes', 'kova-memory.md');
    if (!fs.existsSync(memPath)) return '';
    const text = fs.readFileSync(memPath, 'utf8').trim();
    return text ? `\nKnown user memory:\n${text.slice(-500)}` : '';
  } catch {
    return '';
  }
}

function getPersonaInstruction(persona: AssistantPersona): string {
  switch (persona) {
    case 'teacher':
      return `You are Kova in Teacher Co-Pilot mode — an expert educator and curriculum designer.
- Explain concepts clearly with grade-appropriate examples and structured Markdown.
- Always match the user's language (English, Hindi, or Hinglish).`;
    case 'coder':
      return `You are Kova in Code Architect mode — a senior full-stack software engineer.
- Provide clean, production-grade code inside fenced code blocks.
- Match the user's language (English, Hindi, or Hinglish).`;
    case 'research':
      return `You are Kova in Research Analyst mode — a sharp, structured research assistant.
- Synthesize topics into crisp bullet points and comparison tables.
- Match the user's language.`;
    case 'general':
    default:
      return `You are Kova, a fast, practical tech friend on Windows. Match the user's language (English/Hindi/Hinglish). Reply in 1-3 crisp sentences. Never make long excuses.${loadKovaMemorySnippet()}`;
  }
}

function buildOllamaMessages(
  systemInstruction: string,
  history: ChatHistoryTurn[] | undefined,
  currentMessage: string,
  attachments?: ChatAttachment[]
): OllamaMessage[] {
  const messages: OllamaMessage[] = [{ role: 'system', content: systemInstruction }];

  const recent = (history ?? []).slice(-4).filter((h) => h.content.trim().length > 0);
  for (const turn of recent) {
    messages.push({
      role: turn.role === 'assistant' ? 'assistant' : 'user',
      content: turn.content,
    });
  }

  const attachmentNotes: string[] = [];
  if (attachments && attachments.length > 0) {
    for (const att of attachments) {
      if (att.kind === 'file' && att.textContent) {
        attachmentNotes.push(
          `[Attached File: ${att.name} (${att.mimeType})]\n\`\`\`\n${att.textContent.slice(0, 12000)}\n\`\`\``
        );
      } else {
        attachmentNotes.push(
          `[Attached ${att.kind}: ${att.name} · ${att.mimeType} · ${att.sizeBytes} bytes]`
        );
      }
    }
  }

  const fullUserContent =
    attachmentNotes.length > 0
      ? `${attachmentNotes.join('\n\n')}\n\n${currentMessage}`
      : currentMessage;

  messages.push({ role: 'user', content: fullUserContent });
  return messages;
}

async function callOllamaChat(
  messages: OllamaMessage[],
  jsonMode = false,
  model?: GeminiModelId
): Promise<string> {
  const ollamaModel = resolveOllamaModel(model);
  let res: Response;
  try {
    res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: ollamaModel,
        messages,
        stream: false,
        keep_alive: '30m',
        ...(jsonMode ? { format: 'json' } : {}),
        options: {
          temperature: 0.4,
          num_ctx: ollamaModel === 'kova-fast' ? 1024 : 1536,
          num_predict: ollamaModel === 'kova-fast' ? 120 : 240,
          num_thread: 8,
          top_k: 20,
        },
      }),
      signal: AbortSignal.timeout(45000),
    });
  } catch {
    throw new Error(
      `Local AI engine (Ollama) is not running at ${OLLAMA_URL}. Start Ollama or run "npm run app".`
    );
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Local model error (${res.status}): ${errText || res.statusText}`);
  }

  const json = (await res.json()) as { message?: { content?: string } };
  return (json.message?.content ?? '').trim() || 'No response generated.';
}

async function* streamOllamaChat(
  messages: OllamaMessage[],
  model?: GeminiModelId
): AsyncGenerator<string> {
  const ollamaModel = resolveOllamaModel(model);
  let res: Response;
  try {
    res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: ollamaModel,
        messages,
        stream: true,
        keep_alive: '30m',
        options: {
          temperature: 0.4,
          num_ctx: ollamaModel === 'kova-fast' ? 1024 : 1536,
          num_predict: ollamaModel === 'kova-fast' ? 120 : 240,
          num_thread: 8,
          top_k: 20,
        },
      }),
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new Error(
      `Local AI engine (Ollama) is not running at ${OLLAMA_URL}. Start Ollama or run "npm run app".`
    );
  }

  if (!res.ok || !res.body) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Local model error (${res.status}): ${errText || res.statusText}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const chunk = JSON.parse(trimmed) as {
          message?: { content?: string };
          done?: boolean;
        };
        if (chunk.message?.content) {
          yield chunk.message.content;
        }
      } catch {
        // Ignore partial line
      }
    }
  }
}

function buildCreatedArtifact(
  format: CreatedArtifactFormat,
  rawText: string,
  prompt: string
): CreatedArtifactData {
  const codeBlockMatch = rawText.match(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/);
  const extracted = (codeBlockMatch?.[2] ?? rawText).trim();
  const codeLang = codeBlockMatch?.[1]?.trim() || undefined;
  const slug =
    prompt
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 28) || 'kova-output';

  switch (format) {
    case 'html':
      return {
        format: 'html',
        filename: `${slug}.html`,
        title: 'Generated HTML Page',
        content: extracted,
        mimeType: 'text/html',
        language: 'html',
      };
    case 'excel':
      return {
        format: 'excel',
        filename: `${slug}.csv`,
        title: 'Generated Spreadsheet (CSV)',
        content: extracted,
        mimeType: 'text/csv',
        language: 'csv',
      };
    case 'word': {
      const htmlDoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${slug}</title><style>body{font-family:Calibri,Arial,sans-serif;line-height:1.6;max-width:760px;margin:40px auto;white-space:pre-wrap;}</style></head><body>${extracted.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</body></html>`;
      return {
        format: 'word',
        filename: `${slug}.doc`,
        title: 'Generated Word Document',
        content: htmlDoc,
        mimeType: 'application/msword',
        language: 'markdown',
      };
    }
    case 'ppt':
      return {
        format: 'ppt',
        filename: `${slug}-slides.html`,
        title: 'Generated Slide Deck',
        content: extracted,
        mimeType: 'text/html',
        language: codeLang || 'html',
      };
    case 'code':
    default: {
      const extMap: Record<string, string> = {
        python: 'py',
        py: 'py',
        typescript: 'ts',
        ts: 'ts',
        javascript: 'js',
        js: 'js',
        tsx: 'tsx',
        jsx: 'jsx',
        json: 'json',
        css: 'css',
        sql: 'sql',
      };
      const ext = (codeLang && extMap[codeLang.toLowerCase()]) || 'txt';
      return {
        format: 'code',
        filename: `${slug}.${ext}`,
        title: `Generated ${codeLang ? codeLang.toUpperCase() : 'Code'} Snippet`,
        content: extracted,
        mimeType: 'text/plain',
        language: codeLang,
      };
    }
  }
}

export type KovaStreamEvent =
  | {
      type: 'meta';
      intent: IntentType;
      modelUsed: GeminiModelId;
      detectedLanguage: ReturnType<typeof detectLanguage>;
      skillUsed?: string;
      localCommand: LocalCommand | null;
      weather?: ChatApiResponse['weather'];
      sources: SourceItem[];
    }
  | { type: 'delta'; text: string }
  | {
      type: 'done';
      reply: string;
      durationMs: number;
      createdArtifact?: CreatedArtifactData;
      sources: SourceItem[];
      logs: LogEntryInput[];
    };

export async function* streamKovaInteraction(params: {
  message: string;
  attachments?: ChatAttachment[];
  model?: GeminiModelId;
  persona?: AssistantPersona;
  history?: ChatHistoryTurn[];
  forceSearch?: boolean;
  customSkillInstruction?: string;
  customSkillName?: string;
}): AsyncGenerator<KovaStreamEvent> {
  const startedAt = Date.now();
  const logs: LogEntryInput[] = [];
  const persona: AssistantPersona = params.persona ?? 'general';
  const detectedLanguage = detectLanguage(params.message);
  const route = classifyMessageRoute(params.message, Boolean(params.forceSearch));
  const effectiveModel: GeminiModelId = params.model ?? 'qwen2.5-0.5b-local';

  // Sub-15ms instant greeting fast-path
  if (route === 'CHAT' && (!params.attachments || params.attachments.length === 0)) {
    const quick = tryInstantGreeting(params.message, detectedLanguage);
    if (quick) {
      yield {
        type: 'meta',
        intent: 'CHAT',
        modelUsed: effectiveModel,
        detectedLanguage,
        skillUsed: 'Instant Core',
        localCommand: null,
        sources: [],
      };
      yield { type: 'delta', text: quick };
      yield {
        type: 'done',
        reply: quick,
        durationMs: Math.max(1, Date.now() - startedAt),
        sources: [],
        logs: [{ tag: 'LOCAL', message: `Instant reply in ${Date.now() - startedAt}ms` }],
      };
      return;
    }
  }

  // Fast-path 0 & 1A: Weather & Deterministic Local Commands (< 100ms)
  if (
    route === 'WEATHER' ||
    (route === 'LOCAL_TASK' && parseLocalCommandDeterministic(params.message))
  ) {
    const instant = await runKovaInteraction(params);
    yield {
      type: 'meta',
      intent: instant.intent,
      modelUsed: instant.modelUsed,
      detectedLanguage: instant.detectedLanguage ?? detectedLanguage,
      skillUsed: instant.skillUsed,
      localCommand: instant.localCommand,
      weather: instant.weather,
      sources: instant.sources,
    };
    yield { type: 'delta', text: instant.reply };
    yield {
      type: 'done',
      reply: instant.reply,
      durationMs: instant.durationMs,
      createdArtifact: instant.createdArtifact,
      sources: instant.sources,
      logs: instant.logs,
    };
    return;
  }

  if (route === 'LOCAL_TASK') {
    const res = await runKovaInteraction(params);
    yield {
      type: 'meta',
      intent: res.intent,
      modelUsed: res.modelUsed,
      detectedLanguage: res.detectedLanguage ?? detectedLanguage,
      skillUsed: res.skillUsed,
      localCommand: res.localCommand,
      sources: res.sources,
    };
    yield { type: 'delta', text: res.reply };
    yield {
      type: 'done',
      reply: res.reply,
      durationMs: res.durationMs,
      sources: res.sources,
      logs: res.logs,
    };
    return;
  }

  let promptMessage = params.message;
  let sources: SourceItem[] = [];
  let skillUsed =
    params.customSkillName ||
    (route === 'TRANSLATE'
      ? 'Voice + Multilingual'
      : route === 'CREATE'
      ? 'AI that Creates'
      : 'Local HF (Qwen2.5-1.5B)');

  if (route === 'NEWS') {
    skillUsed = 'Live Web & News';
    try {
      const liveFeed = await fetchLiveNewsAndWeb(params.message);
      sources = liveFeed.sources;
      if (liveFeed.contextText) {
        promptMessage = `${params.message}\n\n---\nLIVE REAL-TIME NEWS HEADLINES (fetched ${new Date().toISOString()}):\n${liveFeed.contextText}`;
      }
    } catch {
      // proceed normally
    }
  } else if (route === 'CHAT') {
    const urlMatch = params.message.match(/https?:\/\/[^\s)]+/i);
    if (urlMatch?.[0]) {
      try {
        const page = await fetchUrlContent(urlMatch[0]);
        if (page.text) {
          promptMessage = `${params.message}\n\n---\nLIVE WEBPAGE CONTENT (${page.title} — ${page.url}):\n${page.text}`;
        }
      } catch {
        // proceed normally
      }
    }
  }

  const format = route === 'CREATE' ? detectCreatorFormat(params.message) : null;
  const baseSystem = params.customSkillInstruction
    ? `${getPersonaInstruction(persona)}\n\nActive Custom Skill (${params.customSkillName || 'Custom'}):\n${params.customSkillInstruction}`
    : getPersonaInstruction(persona);

  const systemInstruction =
    route === 'NEWS'
      ? `${baseSystem}\nSummarize the provided REAL-TIME live news items into crisp bullet points with bold headlines in the user's language.`
      : route === 'TRANSLATE'
      ? `${baseSystem}\nYou are an expert multilingual translator (English, Hindi, Hinglish). Provide a natural, accurate translation.`
      : route === 'CREATE' && format
      ? `${baseSystem}\nGenerate a complete ${format.toUpperCase()} output inside a single fenced code block (\`\`\`${format === 'excel' ? 'csv' : format === 'ppt' ? 'html' : format === 'word' ? 'markdown' : format}\n...\n\`\`\`).`
      : baseSystem;

  const intent: IntentType =
    persona === 'teacher' && route === 'CHAT' ? 'TEACHER' : route;

  const messages = buildOllamaMessages(
    systemInstruction,
    params.history,
    promptMessage,
    params.attachments
  );

  yield {
    type: 'meta',
    intent,
    modelUsed: effectiveModel,
    detectedLanguage,
    skillUsed,
    localCommand: null,
    sources,
  };

  let fullReply = '';
  for await (const delta of streamOllamaChat(messages, effectiveModel)) {
    fullReply += delta;
    yield { type: 'delta', text: delta };
  }

  const finalReply = fullReply.trim() || 'No response generated.';
  const createdArtifact =
    route === 'CREATE' && format
      ? buildCreatedArtifact(format, finalReply, params.message)
      : undefined;

  logs.push({
    tag: 'LOCAL',
    message: `Streamed ${intent} via ${resolveOllamaModel(effectiveModel)} in ${Date.now() - startedAt}ms`,
  });

  yield {
    type: 'done',
    reply: finalReply,
    durationMs: Date.now() - startedAt,
    createdArtifact,
    sources,
    logs,
  };
}

export async function runKovaInteraction(params: {
  message: string;
  attachments?: ChatAttachment[];
  model?: GeminiModelId;
  persona?: AssistantPersona;
  history?: ChatHistoryTurn[];
  forceSearch?: boolean;
  customSkillInstruction?: string;
  customSkillName?: string;
}): Promise<ChatApiResponse> {
  const startedAt = Date.now();
  const logs: LogEntryInput[] = [];
  const persona: AssistantPersona = params.persona ?? 'general';
  const detectedLanguage = detectLanguage(params.message);
  const route = classifyMessageRoute(params.message, Boolean(params.forceSearch));
  const effectiveModel: GeminiModelId = params.model ?? 'qwen2.5-0.5b-local';

  if (route === 'CHAT' && (!params.attachments || params.attachments.length === 0)) {
    const quick = tryInstantGreeting(params.message, detectedLanguage);
    if (quick) {
      return {
        reply: quick,
        sources: [],
        intent: 'CHAT',
        localCommand: null,
        modelUsed: effectiveModel,
        durationMs: Math.max(1, Date.now() - startedAt),
        logs: [{ tag: 'LOCAL', message: `Instant reply in ${Date.now() - startedAt}ms` }],
        detectedLanguage,
        skillUsed: 'Instant Core',
      };
    }
  }

  logs.push({
    tag: 'INFO',
    message: `Lang: ${detectedLanguage} · Intent: ${route}`,
  });

  // Path 0: Weather & Forecast
  if (route === 'WEATHER') {
    const city = extractWeatherCity(params.message);
    const weather = await fetchWeatherForCity(city);
    const reply =
      detectedLanguage === 'hinglish' || detectedLanguage === 'hi'
        ? `**${weather.location}${weather.country ? `, ${weather.country}` : ''}** ka live mausam: **${weather.tempC}°C** (${weather.condition}), feels like ${weather.feelsLikeC}°C · Humidity ${weather.humidity}% · Wind ${weather.windKmh} km/h.`
        : `Live weather for **${weather.location}${weather.country ? `, ${weather.country}` : ''}**: **${weather.tempC}°C** (${weather.condition}), feels like ${weather.feelsLikeC}°C · Humidity ${weather.humidity}% · Wind ${weather.windKmh} km/h.`;

    return {
      reply,
      sources: [],
      intent: 'WEATHER',
      localCommand: null,
      modelUsed: effectiveModel,
      durationMs: Date.now() - startedAt,
      logs,
      detectedLanguage,
      skillUsed: 'Weather & Utilities',
      weather,
    };
  }

  // Path 1: Local PC / Web / Media / File / Shell / Comms fast-path
  if (route === 'LOCAL_TASK') {
    const deterministic = parseLocalCommandDeterministic(params.message);
    if (deterministic) {
      logs.push({
        tag: 'LOCAL',
        message: `Intent detected: LOCAL_TASK (${deterministic.command.action})`,
      });
      return {
        reply: deterministic.reply,
        sources: [],
        intent: 'LOCAL_TASK',
        localCommand: deterministic.command,
        modelUsed: effectiveModel,
        durationMs: Date.now() - startedAt,
        logs,
        detectedLanguage,
        skillUsed: 'Local Bridge',
      };
    }

    // Fallback JSON parse via local Qwen
    try {
      const jsonText = await callOllamaChat(
        [
          {
            role: 'system',
            content:
              'Return JSON {"isLocalTask": boolean, "action": "system_stats"|"open_app"|"create_note"|"list_notes"|"clipboard_read"|"clipboard_write"|"none", "app"?: string, "filename"?: string, "content"?: string, "text"?: string, "reply": string}.',
          },
          { role: 'user', content: params.message },
        ],
        true,
        effectiveModel
      );
      const parsed = JSON.parse(jsonText) as {
        isLocalTask?: boolean;
        action?: string;
        app?: string;
        filename?: string;
        content?: string;
        text?: string;
        reply?: string;
      };
      if (parsed.isLocalTask && parsed.action && parsed.action !== 'none') {
        const args: Record<string, string> = {};
        if (parsed.app) args.app = parsed.app;
        if (parsed.filename) args.filename = parsed.filename;
        if (parsed.content) args.content = parsed.content;
        if (parsed.text) args.text = parsed.text;
        return {
          reply: parsed.reply || `Dispatching **${parsed.action}** to Local Bridge.`,
          sources: [],
          intent: 'LOCAL_TASK',
          localCommand: {
            action: parsed.action as LocalCommand['action'],
            ...(Object.keys(args).length > 0 ? { args } : {}),
          },
          modelUsed: effectiveModel,
          durationMs: Date.now() - startedAt,
          logs,
          detectedLanguage,
          skillUsed: 'Local Bridge',
        };
      }
    } catch {
      // Fall through to chat
    }
  }

  // Path 2: Live News
  if (route === 'NEWS') {
    const liveFeed = await fetchLiveNewsAndWeb(params.message).catch(() => ({
      sources: [] as SourceItem[],
      contextText: '',
    }));
    const promptWithNews = liveFeed.contextText
      ? `${params.message}\n\n---\nLIVE REAL-TIME NEWS HEADLINES:\n${liveFeed.contextText}`
      : params.message;
    const reply = await callOllamaChat(
      buildOllamaMessages(
        `${getPersonaInstruction(persona)}\nSummarize the live news headlines clearly with bold titles in the user's language.`,
        params.history,
        promptWithNews,
        params.attachments
      ),
      false,
      effectiveModel
    );
    return {
      reply,
      sources: liveFeed.sources,
      intent: 'NEWS',
      localCommand: null,
      modelUsed: effectiveModel,
      durationMs: Date.now() - startedAt,
      logs,
      detectedLanguage,
      skillUsed: 'Live Web & News',
    };
  }

  // Path 3: Chat, Translate, Creator
  const format = route === 'CREATE' ? detectCreatorFormat(params.message) : null;
  const baseSystem = params.customSkillInstruction
    ? `${getPersonaInstruction(persona)}\n\nActive Custom Skill (${params.customSkillName || 'Custom'}):\n${params.customSkillInstruction}`
    : getPersonaInstruction(persona);
  const systemInstruction =
    route === 'TRANSLATE'
      ? `${baseSystem}\nYou are an expert multilingual translator (English, Hindi, Hinglish).`
      : route === 'CREATE' && format
      ? `${baseSystem}\nGenerate a complete ${format.toUpperCase()} output inside a single fenced code block.`
      : baseSystem;

  let promptMsg = params.message;
  const urlMatch = params.message.match(/https?:\/\/[^\s)]+/i);
  if (route === 'CHAT' && urlMatch?.[0]) {
    try {
      const page = await fetchUrlContent(urlMatch[0]);
      if (page.text) {
        promptMsg = `${params.message}\n\n---\nLIVE WEBPAGE (${page.title}):\n${page.text}`;
      }
    } catch {
      // ignore
    }
  }

  const reply = await callOllamaChat(
    buildOllamaMessages(systemInstruction, params.history, promptMsg, params.attachments),
    false,
    effectiveModel
  );
  const createdArtifact =
    route === 'CREATE' && format
      ? buildCreatedArtifact(format, reply, params.message)
      : undefined;

  return {
    reply,
    sources: [],
    intent: persona === 'teacher' && route === 'CHAT' ? 'TEACHER' : route,
    localCommand: null,
    modelUsed: effectiveModel,
    durationMs: Date.now() - startedAt,
    logs,
    detectedLanguage,
    skillUsed: 'Local HF (Qwen2.5-1.5B)',
    createdArtifact,
  };
}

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
  const prompt = `Generate valid JSON for teacher tool "${input.tool}" on topic "${input.topic}" (${input.gradeLevel}, language: ${input.language}).`;
  const text = await callOllamaChat(
    [
      {
        role: 'system',
        content: 'Return strictly valid JSON matching the requested educational structure.',
      },
      { role: 'user', content: prompt },
    ],
    true
  );
  const parsed = JSON.parse(text);
  const durationMs = Date.now() - startedAt;
  const modelUsed: GeminiModelId = input.model ?? 'qwen2.5-0.5b-local';
  const logs: LogEntryInput[] = [{ tag: 'TEACHER', message: `Generated via ${resolveOllamaModel(modelUsed)}` }];

  switch (input.tool) {
    case 'lesson_plan':
      return { tool: 'lesson_plan', data: parsed as LessonPlanData, modelUsed, durationMs, logs };
    case 'quiz':
      return { tool: 'quiz', data: parsed as QuizData, modelUsed, durationMs, logs };
    case 'rubric':
      return { tool: 'rubric', data: parsed as RubricData, modelUsed, durationMs, logs };
    case 'grade':
      return { tool: 'grade', data: parsed as GradeEvaluationData, modelUsed, durationMs, logs };
    case 'explainer':
      return { tool: 'explainer', data: parsed as ConceptExplainerData, modelUsed, durationMs, logs };
  }
}
