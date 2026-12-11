import { NextRequest, NextResponse } from 'next/server';
import { runKovaInteraction } from '@/lib/gemini';
import type { GeminiModelId } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      message?: string;
      model?: GeminiModelId;
      previousInteractionId?: string;
    };

    const message = body.message?.trim();
    if (!message) {
      return NextResponse.json(
        { error: 'Message is required.' },
        { status: 400 }
      );
    }

    const result = await runKovaInteraction({
      message,
      model: body.model,
      previousInteractionId: body.previousInteractionId,
    });

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unexpected server error.';
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
