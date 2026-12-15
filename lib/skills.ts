import type { CustomSkill, IntentType } from './types';

export type SkillCategory =
  | 'voice'
  | 'web_app'
  | 'media_files'
  | 'creator'
  | 'utilities'
  | 'neural';

export type BuiltinSkill = {
  id: string;
  name: string;
  category: SkillCategory;
  intent: IntentType;
  description: string;
  examples: string[];
  tags: string[];
};

export const BUILTIN_SKILLS: BuiltinSkill[] = [
  {
    id: 'voice-multilingual',
    name: 'Voice + Multilingual',
    category: 'voice',
    intent: 'TRANSLATE',
    description:
      'Hands-free speech recognition & TTS with English/Hindi language detection and instant translation.',
    examples: [
      'Translate "Good morning, how are you?" to Hindi',
      'Isko English me translate karo: Aaj mausam bahut accha hai',
    ],
    tags: ['Voice I/O', 'Lang Detect', 'Translator'],
  },
  {
    id: 'smart-app-web',
    name: 'Smart App & Web Control',
    category: 'web_app',
    intent: 'LOCAL_TASK',
    description:
      'Launch Chrome, Spotify, Word, Excel, PowerPoint, VS Code; open websites or search the web fast.',
    examples: [
      'Open YouTube',
      'Launch Spotify',
      'Search for sodium-ion battery news',
    ],
    tags: ['Chrome', 'Spotify', 'YouTube'],
  },
  {
    id: 'media-files',
    name: 'Media & Files',
    category: 'media_files',
    intent: 'LOCAL_TASK',
    description:
      'Play, pause, stop, or skip media. Open, list, inspect details, and delete local files.',
    examples: [
      'Pause media',
      'List files',
      'Details readme.txt',
    ],
    tags: ['Play/Pause', 'File Ops'],
  },
  {
    id: 'ai-creator',
    name: 'AI that Creates',
    category: 'creator',
    intent: 'CREATE',
    description:
      'Generate HTML pages, draft Word letters/docs, build Excel CSV sheets, craft PPT slide decks, and write/debug code.',
    examples: [
      'Create an HTML landing page for a coffee shop',
      'Make an Excel monthly budget sheet',
      'Craft a 5-slide PPT on Renewable Energy',
    ],
    tags: ['HTML', 'Word', 'Excel', 'PPT', 'Code'],
  },
  {
    id: 'weather-utilities',
    name: 'Weather & Utilities',
    category: 'utilities',
    intent: 'WEATHER',
    description:
      'Live weather & 3-day forecast, desktop screenshots, system stats, and extensible custom skills.',
    examples: [
      'Weather in New Delhi',
      'Take a screenshot',
      'Check my PC RAM & CPU stats',
    ],
    tags: ['Weather', 'Screenshot', 'Extensible'],
  },
  {
    id: 'neural-networks',
    name: 'Neural Networks',
    category: 'neural',
    intent: 'CHAT',
    description:
      'Multi-provider AI reasoning powered by Gemini and OpenRouter (GPT-4o Mini, Claude 3.5 Sonnet, Llama 3.3).',
    examples: [
      'Compare transformer attention vs RNNs',
      'Debug this TypeScript async race condition',
    ],
    tags: ['OpenRouter', 'Gemini', 'Neural AI'],
  },
];

export function matchCustomSkill(
  message: string,
  customSkills: CustomSkill[] = []
): CustomSkill | null {
  const lower = message.trim().toLowerCase();
  if (!lower || customSkills.length === 0) return null;

  for (const skill of customSkills) {
    const trigger = skill.trigger.trim().toLowerCase();
    if (!trigger) continue;
    if (lower.startsWith(trigger) || lower.includes(trigger)) {
      return skill;
    }
  }
  return null;
}
