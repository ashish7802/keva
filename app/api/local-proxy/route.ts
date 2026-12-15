import { NextResponse } from 'next/server';

const WHITELISTED_COMMANDS = [
  {
    action: 'system_stats',
    description: 'Read CPU, memory, OS, and uptime from the local machine.',
    args: [],
  },
  {
    action: 'open_app',
    description: 'Launch a whitelisted desktop application.',
    args: ['app (vscode | chrome | spotify | word | excel | powerpoint | edge | notepad | calculator | explorer | terminal)'],
  },
  {
    action: 'open_url',
    description: 'Open a website URL in the default browser.',
    args: ['url'],
  },
  {
    action: 'web_search',
    description: 'Search the web in the default browser.',
    args: ['query', 'url'],
  },
  {
    action: 'media_control',
    description: 'Control system media playback and volume.',
    args: ['control (play_pause | next | previous | stop | mute | volume_up | volume_down)'],
  },
  {
    action: 'file_list',
    description: 'List files in ~/KovaNotes.',
    args: [],
  },
  {
    action: 'file_details',
    description: 'Inspect size, lines, extension, and modified time of a file in ~/KovaNotes.',
    args: ['filename'],
  },
  {
    action: 'file_open',
    description: 'Open a file from ~/KovaNotes with its default OS app.',
    args: ['filename'],
  },
  {
    action: 'file_delete',
    description: 'Delete a file inside ~/KovaNotes.',
    args: ['filename'],
  },
  {
    action: 'screenshot',
    description: 'Capture a desktop screenshot into ~/KovaNotes/screenshots.',
    args: [],
  },
  {
    action: 'create_note',
    description: 'Create a quick text/markdown note in ~/KovaNotes.',
    args: ['filename', 'content'],
  },
  {
    action: 'list_notes',
    description: 'List recent notes in ~/KovaNotes.',
    args: [],
  },
  {
    action: 'clipboard_read',
    description: 'Read plain text from the local clipboard.',
    args: [],
  },
  {
    action: 'clipboard_write',
    description: 'Write plain text to the local clipboard.',
    args: ['text'],
  },
];

export async function GET() {
  return NextResponse.json({
    bridgeUrl: 'http://localhost:4000',
    note: 'In production (Vercel), the browser communicates directly with localhost:4000 because cloud servers cannot reach your local machine.',
    whitelistedCommands: WHITELISTED_COMMANDS,
  });
}
