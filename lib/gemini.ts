import { GoogleGenAI } from '@google/genai';
import type {
  ChatApiResponse,
  GeminiModelId,
  IntentType,
  LocalCommand,
  LogEntryInput,
  SourceItem,
} from './types';

const SYSTEM_INSTRUCTION = `You are Kova, a fast, helpful, and concise AI assistant running in a Hybrid Cloud + Local Bridge architecture.

Your job is to classify each user message into one of three intents and return valid JSON:
1. "NEWS": User asks for today's news, latest headlines, current events, trending tech/world news, or live real-time updates.
   - If the google_search tool is available, use it to fetch up-to-date information.
   - Summarize the top stories concisely in "reply" (bullet points or short paragraphs).
   - Include relevant article links in "sources" as { "title": "...", "url": "https://..." } (or empty array if search is unavailable).
2. "LOCAL_TASK": User asks to perform a local PC action supported by the Local Bridge:
   - "system_stats": check RAM, CPU, OS, battery/uptime, or system info.
   - "open_app": launch a whitelisted app. Set args.app to one of: "vscode", "chrome", "edge", "notepad", "calculator", "explorer", "terminal".
   - "create_note": save a quick note/file. Set args.filename (e.g. "todo.md") and args.content (note text).
   - "list_notes": list saved notes in the KovaNotes folder.
   - "clipboard_read": read current clipboard text.
   - "clipboard_write": copy text to clipboard. Set args.text.
   - Set "localCommand" with { "action": "...", "args": { ... } } and write a brief "reply" explaining what you're dispatching to the Local Bridge.
3. "CHAT": General Q&A, coding help, brainstorming, explanations, or anything else.
   - Set "localCommand" to null.

Always respond in the user's language (English, Hinglish, Hindi, etc., matching the user).`;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    intent: {
      type: 'string',
      enum: ['CHAT', 'NEWS', 'LOCAL_TASK'],
    },
    reply: {
      type: 'string',
    },
    sources: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          url: { type: 'string' },
        },
        required: ['title', 'url'],
      },
    },
    localCommand: {
      type: 'object',
      nullable: true,
      properties: {
        action: {
          type: 'string',
          enum: [
            'system_stats',
            'open_app',
            'create_note',
            'list_notes',
            'clipboard_read',
            'clipboard_write',
          ],
        },
        args: {
          type: 'object',
          additionalProperties: { type: 'string' },
        },
      },
      required: ['action'],
    },
  },
  required: ['intent', 'reply', 'sources'],
};

type ParsedModelPayload = {
  intent?: IntentType;
  reply?: string;
  sources?: SourceItem[];
  localCommand?: LocalCommand | null;
};

function needsLiveSearch(message: string): boolean {
  const lower = message.toLowerCase();
  return /\b(news|headlines|aaj|today|latest|current|trending|weather|score|price|stock|briefing|2026|2025)\b/.test(
    lower
  );
}

function isQuotaError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit')
  );
}

function safeParseModelJson(rawText: string): ParsedModelPayload {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  try {
    const parsed = JSON.parse(candidate) as ParsedModelPayload;
    return parsed;
  } catch {
    return {
      intent: 'CHAT',
      reply: rawText,
      sources: [],
      localCommand: null,
    };
  }
}

function extractGroundingInfo(interaction: unknown): {
  usedSearch: boolean;
  citations: SourceItem[];
} {
  const citations: SourceItem[] = [];
  let usedSearch = false;

  if (!interaction || typeof interaction !== 'object') {
    return { usedSearch, citations };
  }

  const steps = (interaction as { steps?: unknown[] }).steps;
  if (!Array.isArray(steps)) {
    return { usedSearch, citations };
  }

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const typedStep = step as {
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{
          type?: string;
          title?: string;
          url?: string;
        }>;
      }>;
    };

    if (typedStep.type === 'google_search_call' || typedStep.type === 'google_search_result') {
      usedSearch = true;
    }

    if (typedStep.type === 'model_output' && Array.isArray(typedStep.content)) {
      for (const part of typedStep.content) {
        if (Array.isArray(part.annotations)) {
          for (const ann of part.annotations) {
            if (ann.type === 'url_citation' && ann.url) {
              citations.push({
                title: ann.title || ann.url,
                url: ann.url,
              });
            }
          }
        }
      }
    }
  }

  return { usedSearch, citations };
}

function mergeSources(primary: SourceItem[] = [], secondary: SourceItem[] = []): SourceItem[] {
  const seen = new Set<string>();
  const merged: SourceItem[] = [];

  for (const item of [...primary, ...secondary]) {
    if (!item?.url || typeof item.url !== 'string') continue;
    const normalized = item.url.trim();
    if (!normalized.startsWith('http://') && !normalized.startsWith('https://')) continue;
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    merged.push({
      title: (item.title || normalized).trim(),
      url: normalized,
    });
  }

  return merged;
}

export async function runKovaInteraction(params: {
  message: string;
  model?: GeminiModelId;
  previousInteractionId?: string;
}): Promise<ChatApiResponse> {
  const startedAt = Date.now();
  const logs: LogEntryInput[] = [];
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment variables.');
  }

  const requestedModel: GeminiModelId = params.model || 'gemini-3.5-flash-lite';
  const ai = new GoogleGenAI({ apiKey });
  const shouldSearch = needsLiveSearch(params.message);

  const fallbackModels: GeminiModelId[] = Array.from(
    new Set([requestedModel, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'])
  );

  let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
  let lastError: unknown = null;

  for (const candidateModel of fallbackModels) {
    const attemptModes = shouldSearch ? [true, false] : [false];

    for (const useSearch of attemptModes) {
      try {
        logs.push({
          tag: 'GEMINI',
          message: useSearch
            ? `Sending prompt to ${candidateModel} with Google Search Grounding...`
            : `Sending prompt to ${candidateModel}...`,
        });

        interaction = await ai.interactions.create({
          model: candidateModel,
          input: params.message,
          system_instruction: SYSTEM_INSTRUCTION,
          ...(useSearch ? { tools: [{ type: 'google_search' }] } : {}),
          ...(params.previousInteractionId
            ? { previous_interaction_id: params.previousInteractionId }
            : {}),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: RESPONSE_SCHEMA,
          },
        });
        break;
      } catch (err) {
        lastError = err;
        if (!isQuotaError(err)) {
          throw err;
        }
        if (useSearch) {
          logs.push({
            tag: 'SEARCH',
            message: `Search Grounding quota reached on ${candidateModel} — retrying without live search...`,
          });
        } else {
          logs.push({
            tag: 'GEMINI',
            message: `Quota limit on ${candidateModel} — trying fallback model...`,
          });
        }
      }
    }

    if (interaction) break;
  }

  if (!interaction) {
    throw lastError ?? new Error('All Gemini model attempts failed.');
  }

  const rawText = interaction.output_text ?? '';
  const parsed = safeParseModelJson(rawText);
  const { usedSearch, citations } = extractGroundingInfo(interaction);

  const intent: IntentType =
    parsed.intent === 'NEWS' || parsed.intent === 'LOCAL_TASK' ? parsed.intent : 'CHAT';

  logs.push({
    tag: 'GEMINI',
    message: `Intent detected: ${intent}`,
  });

  const sources = mergeSources(parsed.sources, citations);

  if (usedSearch || (intent === 'NEWS' && sources.length > 0)) {
    logs.push({
      tag: 'SEARCH',
      message:
        sources.length > 0
          ? `Google Search Grounding returned ${sources.length} verified source(s)`
          : 'Google Search Grounding executed',
    });
  }

  const durationMs = Date.now() - startedAt;

  return {
    reply: parsed.reply || rawText || 'No response generated.',
    sources,
    intent,
    localCommand: intent === 'LOCAL_TASK' ? (parsed.localCommand ?? null) : null,
    interactionId: interaction.id,
    durationMs,
    logs,
  };
}
