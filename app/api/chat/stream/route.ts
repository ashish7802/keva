import { NextRequest } from 'next/server';
import { streamKovaInteraction } from '@/lib/gemini';
import { parseGeminiError } from '@/lib/kova-logic';
import type {
  AssistantPersona,
  ChatAttachment,
  ChatHistoryTurn,
  GeminiModelId,
} from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      message?: string;
      attachments?: ChatAttachment[];
      model?: GeminiModelId;
      persona?: AssistantPersona;
      history?: ChatHistoryTurn[];
      forceSearch?: boolean;
      customSkillInstruction?: string;
      customSkillName?: string;
    };

    const attachments = Array.isArray(body.attachments) ? body.attachments : [];
    const message =
      body.message?.trim() ||
      (attachments.length > 0 ? 'Analyze the attached file(s).' : '');
    if (!message) {
      return new Response(
        JSON.stringify({ error: 'Message or attachment is required.', errorCode: 'BAD_REQUEST' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const event of streamKovaInteraction({
            message,
            attachments,
            model: body.model,
            persona: body.persona,
            history: Array.isArray(body.history) ? body.history : undefined,
            forceSearch: Boolean(body.forceSearch),
            customSkillInstruction: body.customSkillInstruction,
            customSkillName: body.customSkillName,
          })) {
            controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
          }
        } catch (err) {
          const parsed = parseGeminiError(err);
          controller.enqueue(
            encoder.encode(
              `${JSON.stringify({
                type: 'error',
                error: parsed.message,
                errorCode: parsed.errorCode,
              })}\n`
            )
          );
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err) {
    const parsed = parseGeminiError(err);
    return new Response(
      JSON.stringify({ error: parsed.message, errorCode: parsed.errorCode }),
      { status: parsed.status, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
