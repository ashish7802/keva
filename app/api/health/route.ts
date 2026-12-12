import { NextResponse } from 'next/server';
import { GEMINI_MODELS } from '@/lib/types';

export async function GET() {
  return NextResponse.json({
    ok: true,
    apiConfigured: Boolean(process.env.GEMINI_API_KEY),
    models: GEMINI_MODELS,
    timestamp: new Date().toISOString(),
  });
}
