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
    args: ['app (vscode | chrome | edge | notepad | calculator | explorer | terminal)'],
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
