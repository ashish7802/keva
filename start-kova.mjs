import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const WEB_URL = 'http://localhost:3000';
const BRIDGE_URL = 'http://localhost:4000/health';
const OLLAMA_URL = 'http://127.0.0.1:11434/api/tags';
const isWin = os.platform() === 'win32';

function checkUrl(url) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: 1500 }, (res) => {
      res.resume();
      resolve(res.statusCode !== undefined && res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await checkUrl(url)) return true;
    await new Promise((r) => setTimeout(r, 600));
  }
  return false;
}

function findWindowsBrowserExe() {
  const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const pf64 = process.env.ProgramFiles || 'C:\\Program Files';
  const localApp = process.env.LOCALAPPDATA || '';

  const candidates = [
    path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(pf64, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(pf64, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    ...(localApp
      ? [path.join(localApp, 'Google', 'Chrome', 'Application', 'chrome.exe')]
      : []),
  ];

  return candidates.find((p) => fs.existsSync(p)) || null;
}

function openStandaloneWindow(url) {
  const platform = os.platform();

  if (platform === 'win32') {
    const browserExe = findWindowsBrowserExe();
    if (browserExe) {
      console.log(`[Kova] Launching app window via: ${browserExe}`);
      const child = spawn(
        browserExe,
        [`--app=${url}`, '--new-window', '--window-size=1200,820'],
        {
          detached: true,
          stdio: 'ignore',
        }
      );
      child.unref();
      return;
    }

    // Fallback: use explorer to open URL if neither Edge nor Chrome was found
    spawn('explorer.exe', [url], {
      detached: true,
      stdio: 'ignore',
    }).unref();
    return;
  }

  if (platform === 'darwin') {
    spawn('open', ['-na', 'Google Chrome', '--args', `--app=${url}`], {
      detached: true,
      stdio: 'ignore',
    }).unref();
    return;
  }

  spawn('google-chrome', [`--app=${url}`], {
    detached: true,
    stdio: 'ignore',
  }).unref();
}

async function main() {
  const ollamaUp = await checkUrl(OLLAMA_URL);
  if (!ollamaUp) {
    console.log('[Kova] Starting local Ollama AI engine...');
    const ollamaProc = spawn('ollama', ['serve'], {
      stdio: 'ignore',
      detached: true,
      windowsHide: true,
    });
    ollamaProc.on('error', (err) => console.error('[Kova Ollama Error]', err));
    ollamaProc.unref();
  } else {
    console.log('[Kova] Local Ollama AI engine already running.');
  }

  const bridgeUp = await checkUrl(BRIDGE_URL);
  if (!bridgeUp) {
    console.log('[Kova] Starting Local Bridge on http://localhost:4000...');
    const bridge = spawn(process.execPath, ['local-bridge/server.js'], {
      stdio: 'inherit',
      windowsHide: true,
    });
    bridge.on('error', (err) => console.error('[Kova Bridge Error]', err));
  } else {
    console.log('[Kova] Local Bridge already running.');
  }

  const webUp = await checkUrl(WEB_URL);
  if (!webUp) {
    console.log('[Kova] Starting Next.js local server on http://localhost:3000...');
    const npmCmd = isWin ? 'npm.cmd' : 'npm';
    const web = spawn(npmCmd, ['run', 'dev'], {
      stdio: 'inherit',
      shell: isWin,
    });
    web.on('error', (err) => console.error('[Kova Web Error]', err));
  } else {
    console.log('[Kova] Web server already running.');
  }

  console.log('[Kova] Waiting for app to be ready...');
  const ready = await waitForServer(WEB_URL);
  if (ready) {
    console.log('[Kova] Opening standalone Kova window...');
    openStandaloneWindow(WEB_URL);
  } else {
    console.error('[Kova] Server did not respond in time. Try opening http://localhost:3000 manually.');
  }
}

void main();
