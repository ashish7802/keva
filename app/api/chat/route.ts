import { NextRequest, NextResponse } from 'next/server';
import { runKovaInteraction } from '@/lib/gemini';
import type { ApiErrorCode, GeminiModelId } from '@/lib/types';

function parseGeminiError(error: unknown): {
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
        'GEMINI_API_KEY is missing. Add it to .env.local (local) or Vercel Project Settings -> Environment Variables.',
      errorCode: 'MISSING_API_KEY',
      status: 500,
    };
  }

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('unauthorized') ||
    lower.includes('status":401') ||
    lower.includes('status": 401') ||
    lower.includes('401')
  ) {
    return {
      message:
        'Your GEMINI_API_KEY appears invalid or expired. Generate a fresh key in Google AI Studio and update .env.local.',
      errorCode: 'INVALID_API_KEY',
      status: 401,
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
        'Gemini API rate limit or quota reached. Wait a moment and try again, or switch to Gemini 3.5 Flash-Lite.',
      errorCode: 'RATE_LIMIT',
      status: 429,
    };
  }

  // Extract human-readable message if the SDK threw a JSON blob (e.g. {"httpMeta":..., "error":{"message":...}})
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
      // Fall through to generic clean message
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
        { error: 'Message is required.', errorCode: 'BAD_REQUEST' },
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
    const parsed = parseGeminiError(error);
    return NextResponse.json(
      { error: parsed.message, errorCode: parsed.errorCode },
      { status: parsed.status }
    );
  }
}
