import { NextRequest, NextResponse } from 'next/server';
import { runTeacherTool, type TeacherGenerateInput } from '@/lib/gemini';
import { parseGeminiError } from '@/lib/kova-logic';
import type { TeacherToolType } from '@/lib/types';

const VALID_TOOLS = new Set<TeacherToolType>([
  'lesson_plan',
  'quiz',
  'rubric',
  'grade',
  'explainer',
]);

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<TeacherGenerateInput>;

    if (!body.tool || !VALID_TOOLS.has(body.tool)) {
      return NextResponse.json(
        { error: 'Invalid Teacher Studio tool selected.', errorCode: 'BAD_REQUEST' },
        { status: 400 }
      );
    }

    const topic = body.topic?.trim() || body.questionPrompt?.trim() || '';
    if (!topic) {
      return NextResponse.json(
        { error: 'Please enter a topic or question first.', errorCode: 'BAD_REQUEST' },
        { status: 400 }
      );
    }

    if (body.tool === 'grade' && !body.studentAnswer?.trim()) {
      return NextResponse.json(
        {
          error: 'Please paste the student answer to evaluate.',
          errorCode: 'BAD_REQUEST',
        },
        { status: 400 }
      );
    }

    const result = await runTeacherTool({
      tool: body.tool,
      model: body.model,
      topic,
      subject: body.subject?.trim(),
      gradeLevel: body.gradeLevel?.trim() || 'Grade 9-10',
      language: body.language?.trim() || 'English',
      durationMinutes: body.durationMinutes,
      questionCount: body.questionCount,
      difficulty: body.difficulty,
      criteriaCount: body.criteriaCount,
      questionPrompt: body.questionPrompt?.trim(),
      studentAnswer: body.studentAnswer?.trim(),
      maxMarks: body.maxMarks,
      analogyStyle: body.analogyStyle,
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
