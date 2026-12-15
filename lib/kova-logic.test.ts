import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE_TEACHER_ARTIFACTS,
  calculateQuizScore,
  calculateRubricScore,
  classifyMessageRoute,
  detectCreatorFormat,
  detectLanguage,
  extractWeatherCity,
  formatLessonPlanToMarkdown,
  formatQuizToMarkdown,
  formatRubricToMarkdown,
  parseGeminiError,
  parseLocalCommandDeterministic,
} from './kova-logic';
import { BUILTIN_SKILLS, matchCustomSkill } from './skills';
import type { LessonPlanData, QuizData, RubricData } from './types';

test('classifyMessageRoute routes local PC commands, live news, and general chat accurately', () => {
  assert.equal(classifyMessageRoute('Check my PC RAM & CPU stats'), 'LOCAL_TASK');
  assert.equal(classifyMessageRoute('Open vscode please'), 'LOCAL_TASK');
  assert.equal(classifyMessageRoute('Create a quick note named todo.md'), 'LOCAL_TASK');
  assert.equal(classifyMessageRoute('Aaj ki top tech & AI news batao'), 'NEWS');
  assert.equal(classifyMessageRoute('Give me latest headlines in India'), 'NEWS');
  assert.equal(classifyMessageRoute('Explain photosynthesis simply'), 'CHAT');
  assert.equal(classifyMessageRoute('Explain photosynthesis simply', true), 'NEWS');
});

test('parseGeminiError maps error categories cleanly without raw JSON leaks', () => {
  const missing = parseGeminiError(new Error('GEMINI_API_KEY is not configured'));
  assert.equal(missing.errorCode, 'MISSING_API_KEY');
  assert.equal(missing.status, 500);

  const invalid = parseGeminiError(new Error('API_KEY_INVALID: bad key'));
  assert.equal(invalid.errorCode, 'INVALID_API_KEY');
  assert.equal(invalid.status, 401);

  const denied = parseGeminiError(new Error('PERMISSION_DENIED (403)'));
  assert.equal(denied.errorCode, 'PERMISSION_DENIED');
  assert.equal(denied.status, 403);

  const notFound = parseGeminiError(new Error('Model is not found (404)'));
  assert.equal(notFound.errorCode, 'MODEL_NOT_FOUND');
  assert.equal(notFound.status, 404);

  const quota = parseGeminiError(new Error('429 RESOURCE_EXHAUSTED quota'));
  assert.equal(quota.errorCode, 'RATE_LIMIT');
  assert.equal(quota.status, 429);

  const jsonBlob = parseGeminiError(
    new Error('API error {"error":{"message":"Invalid field in schema"}}')
  );
  assert.equal(jsonBlob.errorCode, 'API_ERROR');
  assert.equal(jsonBlob.message, 'Invalid field in schema');
});

test('calculateQuizScore computes mastery and accuracy accurately', () => {
  const quizSample = SAMPLE_TEACHER_ARTIFACTS.find((a) => a.tool === 'quiz');
  assert.ok(quizSample && quizSample.tool === 'quiz');
  const questions = (quizSample.data as QuizData).questions;

  const perfect = calculateQuizScore(questions, { q1: 1, q2: 2, q3: 0 });
  assert.equal(perfect.correctCount, 3);
  assert.equal(perfect.percentage, 100);
  assert.equal(perfect.masteryLabel, 'Mastery Achieved');

  const partial = calculateQuizScore(questions, { q1: 1, q2: 0 });
  assert.equal(partial.answeredCount, 2);
  assert.equal(partial.correctCount, 1);
  assert.equal(partial.percentage, 33);
  assert.equal(partial.masteryLabel, 'Needs Review');
});

test('calculateRubricScore computes earned points and letter grades accurately', () => {
  const rubricSample = SAMPLE_TEACHER_ARTIFACTS.find((a) => a.tool === 'rubric');
  assert.ok(rubricSample && rubricSample.tool === 'rubric');
  const rubric = rubricSample.data as RubricData;

  const fullScore = calculateRubricScore(rubric, {
    0: 'exemplary',
    1: 'exemplary',
    2: 'exemplary',
    3: 'exemplary',
  });
  assert.equal(fullScore.earnedPoints, 40);
  assert.equal(fullScore.maxPoints, 40);
  assert.equal(fullScore.percentage, 100);
  assert.equal(fullScore.letterGrade, 'A');

  const mixed = calculateRubricScore(rubric, {
    0: 'proficient', // 8
    1: 'developing', // 6
    2: 'exemplary', // 12
    3: 'proficient', // 6.4
  });
  assert.equal(mixed.scoredCriteria, 4);
  assert.equal(mixed.earnedPoints, 32.4);
  assert.equal(mixed.percentage, 81);
  assert.equal(mixed.letterGrade, 'B');
});

test('Markdown formatters produce clean structured classroom exports', () => {
  const lessonSample = SAMPLE_TEACHER_ARTIFACTS.find((a) => a.tool === 'lesson_plan');
  const quizSample = SAMPLE_TEACHER_ARTIFACTS.find((a) => a.tool === 'quiz');
  const rubricSample = SAMPLE_TEACHER_ARTIFACTS.find((a) => a.tool === 'rubric');
  assert.ok(lessonSample && quizSample && rubricSample);

  const lessonMd = formatLessonPlanToMarkdown(lessonSample.data as LessonPlanData);
  assert.match(lessonMd, /## Lesson Timeline/);
  assert.match(lessonMd, /## Exit Ticket/);

  const studentQuizMd = formatQuizToMarkdown(quizSample.data as QuizData, false);
  assert.doesNotMatch(studentQuizMd, /> \*\*Answer:\*\*/);

  const teacherQuizMd = formatQuizToMarkdown(quizSample.data as QuizData, true);
  assert.match(teacherQuizMd, /> \*\*Answer:\*\*/);

  const rubricMd = formatRubricToMarkdown(rubricSample.data as RubricData);
  assert.match(rubricMd, /\| Criterion \| Pts \|/);
});

test('detectLanguage identifies English, Hindi (Devanagari), and Hinglish', () => {
  assert.equal(detectLanguage('Open YouTube and search for battery news'), 'en');
  assert.equal(detectLanguage('आज का मौसम कैसा है?'), 'hi');
  assert.equal(detectLanguage('Aaj ki top tech news batao'), 'hinglish');
});

test('classifyMessageRoute & parseLocalCommandDeterministic handle all new AI tool skills', () => {
  // Smart App & Web Control
  assert.equal(classifyMessageRoute('Launch Spotify'), 'LOCAL_TASK');
  assert.equal(classifyMessageRoute('Open YouTube'), 'LOCAL_TASK');
  assert.equal(classifyMessageRoute('Search for sodium-ion battery news'), 'LOCAL_TASK');

  const spotify = parseLocalCommandDeterministic('Launch Spotify');
  assert.equal(spotify?.command.action, 'open_app');
  assert.equal(spotify?.command.args?.app, 'spotify');

  const word = parseLocalCommandDeterministic('Open MS Word');
  assert.equal(word?.command.action, 'open_app');
  assert.equal(word?.command.args?.app, 'word');

  const yt = parseLocalCommandDeterministic('Open YouTube');
  assert.equal(yt?.command.action, 'open_url');
  assert.equal(yt?.command.args?.url, 'https://www.youtube.com');

  const search = parseLocalCommandDeterministic('Search for sodium-ion battery news');
  assert.equal(search?.command.action, 'web_search');
  assert.match(search?.command.args?.url ?? '', /sodium-ion/);

  // Media & Files
  assert.equal(classifyMessageRoute('Pause media'), 'LOCAL_TASK');
  assert.equal(classifyMessageRoute('List files'), 'LOCAL_TASK');
  assert.equal(classifyMessageRoute('Details readme.txt'), 'LOCAL_TASK');

  const media = parseLocalCommandDeterministic('Pause media');
  assert.equal(media?.command.action, 'media_control');
  assert.equal(media?.command.args?.control, 'play_pause');

  const details = parseLocalCommandDeterministic('details readme.txt');
  assert.equal(details?.command.action, 'file_details');
  assert.equal(details?.command.args?.filename, 'readme.txt');

  // Weather & Screenshot
  assert.equal(classifyMessageRoute('Weather in Mumbai'), 'WEATHER');
  assert.equal(extractWeatherCity('Weather in Mumbai tomorrow'), 'Mumbai');
  assert.equal(classifyMessageRoute('Take a screenshot'), 'LOCAL_TASK');
  assert.equal(parseLocalCommandDeterministic('Take a screenshot')?.command.action, 'screenshot');

  // Translator & AI Creator
  assert.equal(classifyMessageRoute('Translate hello to Hindi'), 'TRANSLATE');
  assert.equal(classifyMessageRoute('Create an HTML landing page for a café'), 'CREATE');
  assert.equal(detectCreatorFormat('Create an HTML landing page'), 'html');
  assert.equal(detectCreatorFormat('Make an Excel budget sheet'), 'excel');
  assert.equal(detectCreatorFormat('Craft a 5-slide PPT on AI'), 'ppt');
  assert.equal(detectCreatorFormat('Draft a formal letter'), 'word');
});

test('Extensible skills registry works', () => {
  assert.ok(BUILTIN_SKILLS.length >= 6);
  const matched = matchCustomSkill('/brief AI trends', [
    { id: '1', name: 'Exec Brief', trigger: '/brief', instruction: 'Summarize in 3 bullets' },
  ]);
  assert.equal(matched?.name, 'Exec Brief');
});
