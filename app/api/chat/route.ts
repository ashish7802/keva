import { NextRequest, NextResponse } from 'next/server';
import { runKovaInteraction } from '@/lib/gemini';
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
    const message = body.message?.trim() || (attachments.length > 0 ? 'Analyze the attached file(s).' : '');
    if (!message) {
      return NextResponse.json(
        { error: 'Message or attachment is required.', errorCode: 'BAD_REQUEST' },
        { status: 400 }
      );
    }

    const result = await runKovaInteraction({
      message,
      attachments,
      model: body.model,
      persona: body.persona,
      history: Array.isArray(body.history) ? body.history : undefined,
      forceSearch: Boolean(body.forceSearch),
      customSkillInstruction: body.customSkillInstruction,
      customSkillName: body.customSkillName,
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
