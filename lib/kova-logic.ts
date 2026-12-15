import type {
  ApiErrorCode,
  ChatSession,
  ConceptExplainerData,
  CreatedArtifactFormat,
  DetectedLanguage,
  GradeEvaluationData,
  LessonPlanData,
  LocalCommand,
  QuizData,
  QuizQuestion,
  RubricData,
  SavedTeacherArtifact,
} from './types';

export type MessageRoute =
  | 'NEWS'
  | 'LOCAL_TASK'
  | 'WEATHER'
  | 'CREATE'
  | 'TRANSLATE'
  | 'CHAT';

const DEVANAGARI_PATTERN = /[\u0900-\u097F]/;
const HINGLISH_HINT_PATTERN =
  /\b(aaj|kya|hai|hain|batao|karo|kholo|chalao|mausam|kaise|kaisa|mujhe|mera|meri|isko|usko|me|mein|nahi|haan|accha|samjhao|likho|banao|dikhao|chahiye|ka|ki|ke)\b/i;

export function detectLanguage(text: string): DetectedLanguage {
  const clean = text.trim();
  if (!clean) return 'en';
  if (DEVANAGARI_PATTERN.test(clean)) return 'hi';
  const matches = clean.match(new RegExp(HINGLISH_HINT_PATTERN.source, 'gi'));
  if (matches && matches.length >= 2) return 'hinglish';
  if (/\b(batao|kholo|chalao|karo|mausam|samjhao)\b/i.test(clean)) {
    return 'hinglish';
  }
  return 'en';
}

const LOCAL_APP_PATTERN =
  /\b(open|launch|start|kholo|chalao)\s+(vscode|vs\s*code|chrome|spotify|word|ms\s*word|excel|ms\s*excel|powerpoint|ppt|edge|notepad|calculator|explorer|terminal|paint|discord|telegram|vlc|obs|postman|whatsapp|zoom)\b/i;

const LOCAL_UI_CONTROL_PATTERN =
  /\b((focus|switch\s+to)\s+[a-z0-9._ -]{2,24}|(type|write\s+in\s+app)\s+.+|new\s+tab|close\s+tab|scroll\s+(down|up)|refresh\s*(page|tab)?|go\s+back|press\s+enter|switch\s+window|copy\s+this|paste\s+here|save\s+file)\b/i;

const LOCAL_MEMORY_SCREEN_PATTERN =
  /\b((remember(\s+that|\s+this)?|yaad\s+(rakho|karo|kar\s*lo)|save\s+(to\s+)?memory|save\s+(my\s+)?profile)\b|what\s+do\s+you\s+remember|show\s+(my\s+)?memory|read\s+(this\s+)?screen|screen\s+padho|read\s+(chrome|vscode|notepad|word|active\s+window))\b/i;

const LOCAL_SITE_OR_SEARCH_PATTERN =
  /\b(open\s+(youtube|google|github|gmail|chatgpt|wikipedia|reddit|netflix|https?:\/\/\S+|[a-z0-9-]+\.(com|org|in|io|dev|ai|net)\b)|(youtube|google|chatgpt|github|gmail)\s+(kholo|chala|chalao|open|se\s+(puch|pucho|chat|baat))|ask\s+chatgpt\b|search\s+(for|the\s+web\s+for)?\s+.+|google\s+search\s+.+|youtube\s+(pe|par)\s+.+\s+(search|chalao|kholo))\b/i;

const LOCAL_MEDIA_PATTERN =
  /\b(play\s*(media|music|song)?|pause\s*(media|music|song)?|stop\s*(media|music|song)?|play\s*\/\s*pause|next\s+(track|song)|previous\s+(track|song)|mute\s*(audio|sound|volume)?|volume\s+(up|down))\b/i;

const LOCAL_FILE_PATTERN =
  /(^details\s+\S+|\b(list\s+(my\s+)?(all\s+)?files(\s+in\s+\S+)?|list\s+(desktop|documents|downloads)|read\s+file\s+\S+|open\s+file\s+\S+|details\s+[a-z0-9_.-]+\.[a-z0-9]{1,6}|file\s+(info|details)\s+\S+|delete\s+file\s+\S+|(organize|sort)\s+(my\s+)?(downloads|desktop|documents|files))\b)/i;

const LOCAL_SHELL_PATTERN =
  /\b(run\s+(command|cmd|powershell|shell)\s+.+|execute\s+(command|shell)\s+.+)\b/i;

const LOCAL_REMINDER_PATTERN =
  /\b(remind\s+me\s+(to\s+)?.+|list\s+(my\s+)?reminders|show\s+(my\s+)?reminders|delete\s+reminder\s+.+)\b/i;

const LOCAL_SCREENSHOT_PATTERN =
  /\b(take\s+(a\s+)?screenshot|capture\s+(the\s+)?screen|screenshot\s*(lo|le\s*lo)?)\b/i;

const LOCAL_TASK_PATTERN =
  /\b(ram|cpu|uptime|system\s*stats|pc\s*stats|computer\s*stats|create\s+(a\s+)?(quick\s+)?note|save\s+(a\s+)?note|list\s+(my\s+)?(saved\s+)?notes|kovanotes|clipboard)\b/i;

const WEATHER_PATTERN =
  /\b(weather|forecast|temperature|mausam|barish|humidity)\b/i;

const TRANSLATE_PATTERN =
  /\b(translate|translation|anuvad|convert\s+to\s+(hindi|english|spanish|french|german)|in\s+(hindi|english)\s+translate)\b/i;

const CREATE_PATTERN =
  /\b(generate\s+(an?\s+)?html|create\s+(an?\s+)?html|html\s+page|landing\s+page|draft\s+(a\s+)?(formal\s+)?letter|word\s+doc(ument)?|create\s+(an?\s+)?(excel|csv|spreadsheet)|make\s+(an?\s+)?(excel|csv|spreadsheet)|craft\s+(a\s+)?(ppt|slides|presentation)|create\s+(a\s+)?(ppt|powerpoint|slide\s+deck)|write\s+code|debug\s+(this|my)\s+code)\b/i;

const LOCAL_COMMS_PATTERN =
  /\b((send\s+)?email\s+to\s+[^\s@]+@[^\s@]+\.[^\s@]+|(send\s+)?whatsapp\s+(message\s+)?(to\s+)?\+?\d{8,15}|schedule\s+(a\s+)?(meeting|event)\s+.+|add\s+calendar\s+event\s+.+)\b/i;

const LIVE_SEARCH_PATTERN =
  /\b(news|headlines|aaj\s+ki|today'?s?\s+news|latest\s+(news|updates|tech|ai|headlines|price|version)|current\s+(events|price)|trending|live\s+score|stock\s+price|who\s+won|briefing|breaking\s+news|2026\s+news)\b/i;

export function classifyMessageRoute(
  message: string,
  forceSearch = false
): MessageRoute {
  const clean = message.trim();
  if (!clean) return 'CHAT';
  if (forceSearch) return 'NEWS';

  if (clean.length > 400 && !/^(open|launch|run|remember|yaad|create\s+note|list)\b/i.test(clean)) {
    return 'CHAT';
  }

  if (
    LOCAL_TASK_PATTERN.test(clean) ||
    LOCAL_APP_PATTERN.test(clean) ||
    LOCAL_UI_CONTROL_PATTERN.test(clean) ||
    LOCAL_MEMORY_SCREEN_PATTERN.test(clean) ||
    LOCAL_SITE_OR_SEARCH_PATTERN.test(clean) ||
    LOCAL_MEDIA_PATTERN.test(clean) ||
    LOCAL_FILE_PATTERN.test(clean) ||
    LOCAL_SHELL_PATTERN.test(clean) ||
    LOCAL_REMINDER_PATTERN.test(clean) ||
    LOCAL_COMMS_PATTERN.test(clean) ||
    LOCAL_SCREENSHOT_PATTERN.test(clean)
  ) {
    return 'LOCAL_TASK';
  }
  if (WEATHER_PATTERN.test(clean) && !LIVE_SEARCH_PATTERN.test(clean)) {
    return 'WEATHER';
  }
  if (TRANSLATE_PATTERN.test(clean)) {
    return 'TRANSLATE';
  }
  if (CREATE_PATTERN.test(clean)) {
    return 'CREATE';
  }
  if (LIVE_SEARCH_PATTERN.test(clean)) {
    return 'NEWS';
  }
  return 'CHAT';
}

export function detectCreatorFormat(message: string): CreatedArtifactFormat {
  const lower = message.toLowerCase();
  if (/\b(html|landing\s+page|webpage|web\s+page)\b/.test(lower)) return 'html';
  if (/\b(excel|csv|spreadsheet|budget\s+sheet|table\s+sheet)\b/.test(lower)) return 'excel';
  if (/\b(ppt|powerpoint|slide|slides|presentation|deck)\b/.test(lower)) return 'ppt';
  if (/\b(letter|word\s+doc|document|application|resume|essay|report)\b/.test(lower)) return 'word';
  return 'code';
}

export function extractWeatherCity(message: string): string {
  const clean = message.trim();
  const inMatch = clean.match(
    /(?:weather|forecast|temperature|mausam)\s+(?:in|at|for|of|ka|ki|ke)?\s*([a-zA-Z\s,.-]{2,40})/i
  );
  if (inMatch?.[1]) {
    return inMatch[1]
      .replace(/\b(today|tomorrow|now|please|kaisa|hai|batao)\b/gi, '')
      .trim();
  }
  const cityBefore = clean.match(/^([a-zA-Z\s.-]{2,30})\s+(?:ka\s+)?(?:weather|mausam)/i);
  if (cityBefore?.[1]) return cityBefore[1].trim();
  return 'New Delhi';
}

const KNOWN_SITES: Record<string, string> = {
  youtube: 'https://www.youtube.com',
  google: 'https://www.google.com',
  github: 'https://github.com',
  gmail: 'https://mail.google.com',
  chatgpt: 'https://chatgpt.com',
  wikipedia: 'https://www.wikipedia.org',
  reddit: 'https://www.reddit.com',
  netflix: 'https://www.netflix.com',
  spotify: 'https://open.spotify.com',
};

export function parseLocalCommandDeterministic(
  message: string
): { command: LocalCommand; reply: string } | null {
  const clean = message.trim();
  const lower = clean.toLowerCase();

  // 1. Screenshot
  if (LOCAL_SCREENSHOT_PATTERN.test(clean)) {
    return {
      command: { action: 'screenshot' },
      reply: 'Capturing a desktop screenshot via Local Bridge...',
    };
  }

  // 2. System stats
  if (/\b(ram|cpu|uptime|system\s*stats|pc\s*stats|computer\s*stats)\b/i.test(clean)) {
    return {
      command: { action: 'system_stats' },
      reply: 'Checking your PC CPU, RAM, OS, and uptime via Local Bridge.',
    };
  }

  // 3. Media controls
  if (LOCAL_MEDIA_PATTERN.test(clean)) {
    let control = 'play_pause';
    if (/\bpause\b/i.test(lower)) control = 'play_pause';
    else if (/\bstop\b/i.test(lower)) control = 'stop';
    else if (/\bnext\b/i.test(lower)) control = 'next';
    else if (/\bprev(ious)?\b/i.test(lower)) control = 'previous';
    else if (/\bmute\b/i.test(lower)) control = 'mute';
    else if (/\bvolume\s+up\b/i.test(lower)) control = 'volume_up';
    else if (/\bvolume\s+down\b/i.test(lower)) control = 'volume_down';
    return {
      command: { action: 'media_control', args: { control } },
      reply: `Sending media command **${control}** to your system.`,
    };
  }

  // 4. File operations (list, read, organize, details, open, delete)
  const organizeMatch = clean.match(/\b(?:organize|sort)\s+(?:my\s+)?(downloads|desktop|documents|kovanotes|files)\b/i);
  if (organizeMatch?.[1]) {
    const dir = organizeMatch[1].toLowerCase() === 'files' ? 'downloads' : organizeMatch[1].toLowerCase();
    return {
      command: { action: 'file_organize', args: { directory: dir } },
      reply: `Organizing files in **${dir}** into category folders...`,
    };
  }
  const listDirMatch = clean.match(/\blist\s+(?:my\s+)?(?:all\s+)?files\s+in\s+([^\s]+)\b/i) ||
    clean.match(/\blist\s+(desktop|documents|downloads)\b/i);
  if (listDirMatch?.[1]) {
    return {
      command: { action: 'file_list', args: { directory: listDirMatch[1] } },
      reply: `Listing files in **${listDirMatch[1]}**...`,
    };
  }
  if (/\blist\s+(my\s+)?(all\s+)?files\b/i.test(clean)) {
    return {
      command: { action: 'file_list' },
      reply: 'Listing files in your Kova workspace (`~/KovaNotes`).',
    };
  }
  const readFileMatch = clean.match(/\bread\s+file\s+([^\s]+)/i);
  if (readFileMatch?.[1]) {
    return {
      command: { action: 'file_read', args: { filename: readFileMatch[1] } },
      reply: `Reading file **${readFileMatch[1]}**...`,
    };
  }
  // 4B. Shell / Terminal command
  const shellMatch = clean.match(/\b(?:run\s+(?:command|cmd|powershell|shell)|execute\s+(?:command|shell))\s+(.+)/i);
  if (shellMatch?.[1]) {
    return {
      command: { action: 'run_shell', args: { command: shellMatch[1].trim() } },
      reply: `Running terminal command: \`${shellMatch[1].trim()}\``,
    };
  }
  // 4C. Reminders
  if (/\b(list|show)\s+(my\s+)?reminders\b/i.test(clean)) {
    return {
      command: { action: 'reminder_list' },
      reply: 'Fetching your saved reminders...',
    };
  }
  const delRemMatch = clean.match(/\bdelete\s+reminder\s+(.+)/i);
  if (delRemMatch?.[1]) {
    return {
      command: { action: 'reminder_delete', args: { id: delRemMatch[1].trim() } },
      reply: `Removing reminder matching **${delRemMatch[1].trim()}**...`,
    };
  }
  const addRemMatch = clean.match(/\bremind\s+me\s+(?:to\s+)?(.+)/i);
  if (addRemMatch?.[1]) {
    return {
      command: { action: 'reminder_add', args: { text: addRemMatch[1].trim() } },
      reply: `Saved reminder: **${addRemMatch[1].trim()}**.`,
    };
  }
  const detailsMatch =
    clean.match(/^details\s+([^\s]+)/i) ||
    clean.match(/\b(?:file\s+(?:info|details)\s+([^\s]+)|details\s+([a-z0-9_.-]+\.[a-z0-9]{1,6}))\b/i);
  const detailsFile = detailsMatch?.[1] || detailsMatch?.[2];
  if (detailsFile) {
    return {
      command: { action: 'file_details', args: { filename: detailsFile } },
      reply: `Inspecting file details for **${detailsFile}**.`,
    };
  }
  const openFileMatch = clean.match(/\bopen\s+file\s+([^\s]+)/i);
  if (openFileMatch?.[1]) {
    return {
      command: { action: 'file_open', args: { filename: openFileMatch[1] } },
      reply: `Opening file **${openFileMatch[1]}**.`,
    };
  }
  const deleteFileMatch = clean.match(/\bdelete\s+file\s+([^\s]+)/i);
  if (deleteFileMatch?.[1]) {
    return {
      command: { action: 'file_delete', args: { filename: deleteFileMatch[1] } },
      reply: `Deleting file **${deleteFileMatch[1]}** from KovaNotes.`,
    };
  }

  // 4D. Email Draft, WhatsApp Message & Google Calendar Event
  const emailMatch = clean.match(
    /\b(?:send\s+)?email\s+to\s+([^\s@]+@[^\s@]+\.[^\s@]+)(?:\s+subject\s+(.+?))?(?:\s+body\s+(.+))?$/i
  );
  if (emailMatch?.[1]) {
    const to = emailMatch[1];
    const subject = encodeURIComponent(emailMatch[2]?.trim() || 'Hello');
    const body = encodeURIComponent(emailMatch[3]?.trim() || '');
    return {
      command: {
        action: 'open_url',
        args: { url: `mailto:${to}?subject=${subject}&body=${body}`, label: `Email to ${to}` },
      },
      reply: `Opening email draft to **${to}** in your Mail app...`,
    };
  }
  const waMatch = clean.match(
    /\b(?:send\s+)?whatsapp\s+(?:message\s+)?(?:to\s+)?(\+?\d{8,15})(?:\s+(?:saying|text|message)?\s*(.+))?$/i
  );
  if (waMatch?.[1]) {
    const digits = waMatch[1].replace(/\D/g, '');
    const text = encodeURIComponent(waMatch[2]?.trim() || '');
    return {
      command: {
        action: 'open_url',
        args: { url: `https://wa.me/${digits}${text ? `?text=${text}` : ''}`, label: `WhatsApp ${digits}` },
      },
      reply: `Opening WhatsApp chat for **+${digits}**...`,
    };
  }
  const calMatch = clean.match(
    /\b(?:schedule\s+(?:a\s+)?(?:meeting|event)|add\s+calendar\s+event)\s+(.+)/i
  );
  if (calMatch?.[1]) {
    const title = calMatch[1].trim();
    return {
      command: {
        action: 'open_url',
        args: {
          url: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}`,
          label: `Calendar: ${title}`,
        },
      },
      reply: `Opening Google Calendar to schedule **"${title}"**...`,
    };
  }

  // 4E. Universal Window / Browser UI Control (focus, type, hotkeys)
  const focusMatch = clean.match(/\b(?:focus|switch\s+to)\s+([a-z0-9._ -]{2,24})$/i);
  if (focusMatch?.[1]) {
    const target = focusMatch[1].trim();
    return {
      command: { action: 'app_focus', args: { target } },
      reply: `Focusing **${target}** window...`,
    };
  }
  const typeMatch = clean.match(/\b(?:type|write\s+in\s+app)\s+(.+)/i);
  if (typeMatch?.[1]) {
    const textToType = typeMatch[1].trim();
    return {
      command: { action: 'app_type', args: { text: textToType } },
      reply: `Typing into active window...`,
    };
  }
  if (LOCAL_UI_CONTROL_PATTERN.test(clean)) {
    let hotkey = '';
    if (/\bnew\s+tab\b/i.test(lower)) hotkey = 'new_tab';
    else if (/\bclose\s+tab\b/i.test(lower)) hotkey = 'close_tab';
    else if (/\bscroll\s+down\b/i.test(lower)) hotkey = 'scroll_down';
    else if (/\bscroll\s+up\b/i.test(lower)) hotkey = 'scroll_up';
    else if (/\brefresh\b/i.test(lower)) hotkey = 'refresh';
    else if (/\bgo\s+back\b/i.test(lower)) hotkey = 'back';
    else if (/\bpress\s+enter\b/i.test(lower)) hotkey = 'enter';
    else if (/\bswitch\s+window\b/i.test(lower)) hotkey = 'switch_window';
    else if (/\bcopy\s+this\b/i.test(lower)) hotkey = 'copy';
    else if (/\bpaste\s+here\b/i.test(lower)) hotkey = 'paste';
    else if (/\bsave\s+file\b/i.test(lower)) hotkey = 'save';

    if (hotkey) {
      return {
        command: { action: 'app_hotkey', args: { hotkey } },
        reply: `Executed **${hotkey}** in active window.`,
      };
    }
  }

  // 4F. Persistent Memory & Screen OCR Reading
  if (/\b(?:remember\s+this|isko\s+yaad\s+(?:rakho|karo|kar\s*lo)|yaad\s+(?:kar\s*lo|karo|rakho)|save\s+(?:my\s+)?profile)\b/i.test(clean)) {
    const explicit = clean
      .replace(/^.*?\b(?:remember(?:\s+that|\s+this)?|yaad\s+(?:rakho|karo|kar\s*lo)|save\s+(?:to\s+)?memory|save\s+(?:my\s+)?profile)\b[:\s-]*/i, '')
      .trim();
    const isRefToPrev = !explicit || /^(this|isko|use|ise|that|above|it)$/i.test(explicit);
    return {
      command: {
        action: 'memory_save',
        args: { text: isRefToPrev ? '__PREVIOUS_USER_MESSAGE__' : explicit },
      },
      reply: isRefToPrev
        ? 'Saving your details from the previous message to long-term memory...'
        : `Saved to my long-term memory: **"${explicit}"**.`,
    };
  }
  const remSaveMatch = clean.match(/\b(?:remember(?:\s+that)?|yaad\s+rakho|save\s+(?:to\s+)?memory)\s+(.+)/i);
  if (remSaveMatch?.[1]) {
    return {
      command: { action: 'memory_save', args: { text: remSaveMatch[1].trim() } },
      reply: `Saved to my long-term memory: **"${remSaveMatch[1].trim()}"**.`,
    };
  }
  if (/\b(what\s+do\s+you\s+remember|show\s+(?:my\s+)?memory)\b/i.test(clean)) {
    return {
      command: { action: 'memory_read' },
      reply: 'Reading my long-term memory about you...',
    };
  }
  const readScreenMatch = clean.match(
    /\b(?:read\s+(?:this\s+)?screen|screen\s+padho|read\s+(chrome|vscode|notepad|word|active\s+window))\b/i
  );
  if (readScreenMatch) {
    const target =
      readScreenMatch[1] && readScreenMatch[1].toLowerCase() !== 'active window'
        ? readScreenMatch[1]
        : undefined;
    return {
      command: {
        action: 'screen_read',
        ...(target ? { args: { target } } : {}),
      },
      reply: target
        ? `Reading text from **${target}** screen via OCR...`
        : 'Reading visible text on your screen via OCR...',
    };
  }

  // 5. List notes
  if (/\blist\s+(my\s+)?(saved\s+)?notes\b/i.test(clean)) {
    return {
      command: { action: 'list_notes' },
      reply: 'Listing your saved notes in `~/KovaNotes`.',
    };
  }

  // 6. Web search
  const searchMatch = clean.match(
    /\b(?:search\s+(?:for|the\s+web\s+for)?|google\s+search)\s+(.+)/i
  );
  if (searchMatch?.[1]) {
    const query = searchMatch[1].trim();
    const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    return {
      command: { action: 'web_search', args: { query, url } },
      reply: `Searching the web for **"${query}"**...`,
    };
  }

  // 7. Open app
  const appMatch = clean.match(LOCAL_APP_PATTERN);
  if (appMatch?.[2]) {
    let app = appMatch[2].toLowerCase().replace(/\s+/g, '');
    if (app === 'msword') app = 'word';
    if (app === 'msexcel') app = 'excel';
    if (app === 'ppt') app = 'powerpoint';
    return {
      command: { action: 'open_app', args: { app } },
      reply: `Launching **${app}** on your machine.`,
    };
  }

  // 8. Open website / URL (English or Hindi/Hinglish)
  if (/\b(chatgpt\s+se\s+(?:chat|baat|puch|pucho)|ask\s+chatgpt)\b/i.test(clean)) {
    const queryPrompt =
      'Summarize everything you know about me, my work, interests, and preferences from different angles.';
    return {
      command: {
        action: 'open_url',
        args: {
          url: `https://chatgpt.com/?q=${encodeURIComponent(queryPrompt)}`,
          label: 'ChatGPT Prompt',
        },
      },
      reply: `Opening ChatGPT in your browser with the prompt ready — copy its reply back here anytime so I remember everything about you!`,
    };
  }
  const siteMatch =
    clean.match(/\bopen\s+(https?:\/\/\S+|[a-z0-9.-]+\.[a-z]{2,}|youtube|google|github|gmail|chatgpt|wikipedia|reddit|netflix)\b/i) ||
    clean.match(/\b(youtube|google|chatgpt|github|gmail)\s+(?:kholo|chala|chalao|open|se\s+pucho)\b/i);
  if (siteMatch?.[1]) {
    const target = siteMatch[1].toLowerCase();
    const url = KNOWN_SITES[target] ?? (target.startsWith('http') ? target : `https://${target}`);
    return {
      command: { action: 'open_url', args: { url, label: siteMatch[1] } },
      reply: `Opening **${siteMatch[1]}** (${url}).`,
    };
  }

  return null;
}

export function parseGeminiError(error: unknown): {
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
        'GEMINI_API_KEY is missing. Please configure it in Settings > Secrets.',
      errorCode: 'MISSING_API_KEY',
      status: 500,
    };
  }

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('unauthorized') ||
    lower.includes('"status":401') ||
    lower.includes('"status": 401') ||
    lower.includes(' 401')
  ) {
    return {
      message:
        'Your Gemini API key appears invalid or expired. Please check your key in Settings > Secrets.',
      errorCode: 'INVALID_API_KEY',
      status: 401,
    };
  }

  if (
    lower.includes('permission_denied') ||
    lower.includes('"status":403') ||
    lower.includes('"status": 403') ||
    lower.includes(' 403')
  ) {
    return {
      message:
        'Permission denied by Gemini API. Check your API key permissions in Settings > Secrets.',
      errorCode: 'PERMISSION_DENIED',
      status: 403,
    };
  }

  if (
    lower.includes('not_found') ||
    lower.includes('is not found') ||
    lower.includes('"status":404') ||
    lower.includes('"status": 404')
  ) {
    return {
      message:
        'The selected Gemini model is currently unavailable. Switch to Gemini 4 Hydrogen or Gemini 3.5 Flash-Lite.',
      errorCode: 'MODEL_NOT_FOUND',
      status: 404,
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
        'Gemini API rate limit or quota reached. Wait a moment and retry, or switch to Gemini 3.5 Flash-Lite.',
      errorCode: 'RATE_LIMIT',
      status: 429,
    };
  }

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
      // Ignore malformed JSON blob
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

export function calculateQuizScore(
  questions: QuizQuestion[],
  answers: Record<string, number>
): {
  answeredCount: number;
  correctCount: number;
  totalQuestions: number;
  percentage: number;
  masteryLabel: string;
} {
  const totalQuestions = questions.length;
  let answeredCount = 0;
  let correctCount = 0;

  for (const q of questions) {
    const chosen = answers[q.id];
    if (typeof chosen === 'number') {
      answeredCount += 1;
      if (chosen === q.correctIndex) {
        correctCount += 1;
      }
    }
  }

  const percentage =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  let masteryLabel = 'Needs Review';
  if (percentage >= 90) masteryLabel = 'Mastery Achieved';
  else if (percentage >= 75) masteryLabel = 'Proficient';
  else if (percentage >= 50) masteryLabel = 'Developing';

  return {
    answeredCount,
    correctCount,
    totalQuestions,
    percentage,
    masteryLabel,
  };
}

export type RubricLevelKey = 'exemplary' | 'proficient' | 'developing' | 'beginning';

const RUBRIC_MULTIPLIERS: Record<RubricLevelKey, number> = {
  exemplary: 1,
  proficient: 0.8,
  developing: 0.6,
  beginning: 0.35,
};

export function calculateRubricScore(
  rubric: RubricData,
  selections: Record<number, RubricLevelKey>
): {
  earnedPoints: number;
  maxPoints: number;
  scoredCriteria: number;
  totalCriteria: number;
  percentage: number;
  letterGrade: string;
} {
  const maxPoints = rubric.criteria.reduce(
    (sum, c) => sum + (Number.isFinite(c.weightPoints) ? c.weightPoints : 0),
    0
  );
  let earnedPoints = 0;
  let scoredCriteria = 0;

  rubric.criteria.forEach((criterion, index) => {
    const level = selections[index];
    if (level) {
      scoredCriteria += 1;
      earnedPoints += Math.round(criterion.weightPoints * RUBRIC_MULTIPLIERS[level] * 10) / 10;
    }
  });

  const percentage =
    maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 0;

  let letterGrade = 'F';
  if (percentage >= 90) letterGrade = 'A';
  else if (percentage >= 80) letterGrade = 'B';
  else if (percentage >= 70) letterGrade = 'C';
  else if (percentage >= 60) letterGrade = 'D';

  return {
    earnedPoints: Math.round(earnedPoints * 10) / 10,
    maxPoints,
    scoredCriteria,
    totalCriteria: rubric.criteria.length,
    percentage,
    letterGrade,
  };
}

export function formatLessonPlanToMarkdown(plan: LessonPlanData): string {
  const lines: string[] = [
    `# ${plan.title}`,
    `**Subject:** ${plan.subject} · **Grade Level:** ${plan.gradeLevel} · **Duration:** ${plan.durationMinutes} min`,
    '',
    plan.summary,
    '',
    '## Learning Objectives',
    ...plan.objectives.map((o) => `- ${o}`),
    '',
    '## Materials Needed',
    ...plan.materialsNeeded.map((m) => `- ${m}`),
    '',
    '## Warm-Up Hook',
    plan.warmUpHook,
    '',
    '## Lesson Timeline',
    '| Phase | Time | Teacher Action | Student Activity |',
    '| --- | --- | --- | --- |',
    ...plan.timeline.map(
      (t) =>
        `| ${t.phase} | ${t.minutes} min | ${t.teacherAction} | ${t.studentActivity} |`
    ),
    '',
    '## Differentiation',
    `- **Support:** ${plan.differentiation.support}`,
    `- **Extension:** ${plan.differentiation.extension}`,
    '',
    '## Exit Ticket',
    ...plan.exitTicket.map((q, i) => `${i + 1}. ${q}`),
  ];
  return lines.join('\n');
}

export function formatQuizToMarkdown(
  quiz: QuizData,
  includeAnswers = true
): string {
  const letters = ['A', 'B', 'C', 'D', 'E'];
  const lines: string[] = [
    `# ${quiz.title}`,
    `**Topic:** ${quiz.topic} · **Grade Level:** ${quiz.gradeLevel} · **Difficulty:** ${quiz.difficulty}`,
    '',
    quiz.instructions,
    '',
  ];

  quiz.questions.forEach((q, idx) => {
    lines.push(`### ${idx + 1}. ${q.question}`);
    q.options.forEach((opt, optIdx) => {
      lines.push(`- **${letters[optIdx] ?? optIdx + 1}.** ${opt}`);
    });
    if (includeAnswers) {
      lines.push(
        `\n> **Answer:** ${letters[q.correctIndex] ?? q.correctIndex + 1} — ${q.explanation}`
      );
    }
    lines.push('');
  });

  return lines.join('\n');
}

export function formatRubricToMarkdown(rubric: RubricData): string {
  const lines: string[] = [
    `# ${rubric.title}`,
    `**Grade Level:** ${rubric.gradeLevel} · **Total Points:** ${rubric.totalPoints}`,
    '',
    rubric.overview,
    '',
    '| Criterion | Pts | Exemplary (100%) | Proficient (80%) | Developing (60%) | Beginning (35%) |',
    '| --- | ---: | --- | --- | --- | --- |',
    ...rubric.criteria.map(
      (c) =>
        `| **${c.name}** | ${c.weightPoints} | ${c.exemplary} | ${c.proficient} | ${c.developing} | ${c.beginning} |`
    ),
  ];
  return lines.join('\n');
}

export function formatEvaluationToMarkdown(evalData: GradeEvaluationData): string {
  return [
    `# Student Answer Evaluation`,
    `**Score:** ${evalData.scoreAwarded} / ${evalData.maxMarks} (${evalData.percentage}% · ${evalData.gradeLabel})`,
    '',
    '## Strengths',
    ...evalData.strengths.map((s) => `- ${s}`),
    '',
    '## Areas for Improvement',
    ...evalData.improvements.map((i) => `- ${i}`),
    '',
    '## Model Answer',
    evalData.modelAnswer,
    '',
    '## Teacher Feedback',
    evalData.teacherComment,
  ].join('\n');
}

export function formatExplainerToMarkdown(exp: ConceptExplainerData): string {
  return [
    `# ${exp.topic}`,
    `**Grade Level:** ${exp.gradeLevel} · **Analogy Style:** ${exp.analogyStyle}`,
    '',
    '## Core Idea',
    exp.coreIdea,
    '',
    '## Real-World Analogy',
    exp.realWorldAnalogy,
    '',
    '## Step-by-Step Breakdown',
    ...exp.stepByStep.map((s, i) => `${i + 1}. ${s}`),
    '',
    '## Key Vocabulary',
    ...exp.keyTerms.map((k) => `- **${k.term}:** ${k.definition}`),
    '',
    '## Common Misconceptions',
    ...exp.commonMisconceptions.map((m) => `- ${m}`),
    '',
    '## Check for Understanding',
    ...exp.checkQuestions.map((q, i) => `${i + 1}. ${q}`),
  ].join('\n');
}

export function formatSessionToMarkdown(session: ChatSession): string {
  const lines: string[] = [
    `# ${session.title}`,
    `Exported from Kova · ${new Date().toLocaleDateString()}`,
    '',
  ];
  for (const msg of session.messages) {
    lines.push(`## ${msg.role === 'user' ? 'You' : 'Kova'} (${msg.timestamp})`);
    lines.push(msg.content);
    lines.push('');
  }
  return lines.join('\n');
}

export const SAMPLE_TEACHER_ARTIFACTS: SavedTeacherArtifact[] = [
  {
    id: 'sample-quiz-photosynthesis',
    tool: 'quiz',
    title: 'Photosynthesis & Cellular Energy Check',
    createdAt: '2026-12-12T04:00:00.000Z',
    data: {
      title: 'Photosynthesis & Cellular Energy Check',
      topic: 'Photosynthesis',
      gradeLevel: 'Grade 9-10',
      difficulty: 'Medium',
      instructions:
        'Select the single best answer for each question. Review the feedback to strengthen conceptual understanding.',
      questions: [
        {
          id: 'q1',
          question:
            'Which organelle is primarily responsible for capturing light energy during photosynthesis?',
          options: [
            'Mitochondrion',
            'Chloroplast',
            'Ribosome',
            'Golgi apparatus',
          ],
          correctIndex: 1,
          explanation:
            'Chloroplasts contain chlorophyll pigments inside thylakoid membranes that absorb light energy.',
          bloomLevel: 'Remember',
        },
        {
          id: 'q2',
          question:
            'What are the two main outputs produced when plants complete photosynthesis?',
          options: [
            'Carbon dioxide and water',
            'Nitrogen and starch',
            'Glucose and oxygen',
            'Lactic acid and ATP',
          ],
          correctIndex: 2,
          explanation:
            'Using sunlight, water, and CO2, plants synthesize glucose (C6H12O6) and release oxygen (O2) as a byproduct.',
          bloomLevel: 'Understand',
        },
        {
          id: 'q3',
          question:
            'If a healthy potted plant is placed in a completely dark room for 48 hours, which stage of photosynthesis stops first?',
          options: [
            'Light-dependent reactions in the thylakoid',
            'Root water absorption by osmosis',
            'Cellular respiration in mitochondria',
            'Gas exchange through the soil',
          ],
          correctIndex: 0,
          explanation:
            'Light-dependent reactions directly require photons to excite electrons and produce ATP and NADPH.',
          bloomLevel: 'Apply',
        },
      ],
    },
  },
  {
    id: 'sample-lesson-newtons-laws',
    tool: 'lesson_plan',
    title: "Newton's Second Law in Everyday Motion",
    createdAt: '2026-12-12T03:30:00.000Z',
    data: {
      title: "Newton's Second Law in Everyday Motion",
      subject: 'Physics',
      gradeLevel: 'Grade 9-10',
      durationMinutes: 45,
      summary:
        'Students investigate how force and mass jointly determine acceleration using quick classroom demonstrations and F = ma problem solving.',
      objectives: [
        'Explain the relationship between net force, mass, and acceleration.',
        'Calculate unknown force, mass, or acceleration using F = ma with SI units.',
        'Predict how doubling mass or net force changes an object’s acceleration.',
      ],
      materialsNeeded: [
        'Whiteboard & markers',
        'Two rolling carts or toy cars (one weighted)',
        'Spring scale or rubber bands',
        'Printed 3-problem exit ticket slip',
      ],
      warmUpHook:
        'Ask students: Why is it much easier to push an empty shopping cart up to speed than a full cart loaded with textbooks, even when you push equally hard?',
      timeline: [
        {
          phase: 'Engage & Predict',
          minutes: 7,
          teacherAction: 'Demonstrate pushing empty vs. weighted cart with equal force.',
          studentActivity: 'Write a 1-sentence prediction and share with a neighbor.',
        },
        {
          phase: 'Direct Instruction',
          minutes: 13,
          teacherAction: 'Derive F = ma, clarify Newtons (kg·m/s²), and solve 2 guided examples.',
          studentActivity: 'Annotate formula triangle and check unit conversions in notebooks.',
        },
        {
          phase: 'Guided Lab Practice',
          minutes: 18,
          teacherAction: 'Circulate and coach pairs through 4 tiered word problems.',
          studentActivity: 'Solve real-world scenarios (bicycle, cricket ball, elevator) in pairs.',
        },
        {
          phase: 'Exit Ticket & Debrief',
          minutes: 7,
          teacherAction: 'Collect quick checks and address the top misconception.',
          studentActivity: 'Complete 2 numerical + 1 conceptual exit prompt independently.',
        },
      ],
      differentiation: {
        support:
          'Provide a worked unit-conversion reference strip and highlight known/unknown variables in color.',
        extension:
          'Challenge fast finishers to include friction force (F_net = F_applied - F_friction) before solving for acceleration.',
      },
      exitTicket: [
        'A 4 kg box accelerates at 3 m/s². What net force is acting on it?',
        'If the net force stays constant and mass doubles, what happens to acceleration?',
      ],
    },
  },
  {
    id: 'sample-rubric-lab-report',
    tool: 'rubric',
    title: 'Science Lab Investigation Rubric',
    createdAt: '2026-12-12T03:00:00.000Z',
    data: {
      title: 'Science Lab Investigation Rubric',
      gradeLevel: 'Grade 9-10',
      totalPoints: 40,
      overview:
        'Click any performance cell in each row to calculate a live student score tally.',
      criteria: [
        {
          name: 'Hypothesis & Variables',
          weightPoints: 10,
          exemplary: 'Testable hypothesis with independent, dependent, and control variables clearly defined.',
          proficient: 'Clear hypothesis with most variables correctly identified.',
          developing: 'Hypothesis stated, but control or dependent variables are vague.',
          beginning: 'Hypothesis missing or does not align with the experiment.',
        },
        {
          name: 'Data Collection & Accuracy',
          weightPoints: 10,
          exemplary: 'Complete, well-labeled tables with correct SI units and repeated trials.',
          proficient: 'Accurate measurements recorded with minor unit or label omissions.',
          developing: 'Partial data recorded or inconsistent units across trials.',
          beginning: 'Data incomplete, unlabeled, or missing measurements.',
        },
        {
          name: 'Analysis & Evidence',
          weightPoints: 12,
          exemplary: 'Insightful trend analysis citing numerical evidence and addressing error sources.',
          proficient: 'Accurate interpretation of results linked to collected data.',
          developing: 'Basic summary of results without referencing specific numbers.',
          beginning: 'Conclusion is unsupported or contradicts the recorded data.',
        },
        {
          name: 'Clarity & Organization',
          weightPoints: 8,
          exemplary: 'Clean structure, concise scientific prose, and clearly labeled diagrams.',
          proficient: 'Logical sections with clear, readable explanations.',
          developing: 'Some sections disorganized or difficult to follow.',
          beginning: 'Missing required sections and unclear presentation.',
        },
      ],
    },
  },
];
