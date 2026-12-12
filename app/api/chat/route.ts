import { NextRequest, NextResponse } from 'next/server';
import { runKovaInteraction } from '@/lib/gemini';
import { parseGeminiError } from '@/lib/kova-logic';
import type {
  AssistantPersona,
  ChatHistoryTurn,
  GeminiModelId,
} from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      message?: string;
      model?: GeminiModelId;
      persona?: AssistantPersona;
      history?: ChatHistoryTurn[];
      forceSearch?: boolean;
    };

    const message = body.message?.trim();
    if (!message) {
      return NextResponse.json(
        { error: 'Message is required.', errorCode: 'BAD_REQUEST' },
        { status: 400 }
      );
    }

    const result = await runKovaInteraction({
      message,
      model: body.model,
      persona: body.persona,
      history: Array.isArray(body.history) ? body.history : undefined,
      forceSearch: Boolean(body.forceSearch),
    });

    return NextResponse.json(result);
  } catch (error) {
    const parsed = parseGeminiError(error);
    return NextResponse.json(
      { error: parsed.message, errorCode: parsed.errorCode },
      { status: parsed.status }
    );
  }
}
