const http = require('node:http');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');

const PORT = Number(process.env.KOVA_BRIDGE_PORT || 4000);
const NOTES_DIR = path.join(os.homedir(), 'KovaNotes');

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
}

function sendJson(res, statusCode, payload) {
  setCorsHeaders(res);
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 64) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function getSystemStats() {
  const totalGb = os.totalmem() / 1024 ** 3;
  const freeGb = os.freemem() / 1024 ** 3;
  const usedGb = totalGb - freeGb;
  const ramPercent = totalGb > 0 ? Math.round((usedGb / totalGb) * 100) : 0;
  const uptimeHours = Number((os.uptime() / 3600).toFixed(1));
  const cpus = os.cpus();
  const cpuModel = cpus[0]?.model?.trim() || 'Unknown CPU';
  const osLabel = `${os.type()} ${os.release()} (${os.arch()})`;

  const summary = [
    `OS: ${osLabel}`,
    `CPU: ${cpuModel} (${cpus.length} cores)`,
    `RAM: ${usedGb.toFixed(1)} GB used / ${totalGb.toFixed(1)} GB total (${freeGb.toFixed(1)} GB free)`,
    `Uptime: ${uptimeHours} hrs`,
  ].join('\n');

  return {
    ok: true,
    action: 'system_stats',
    summary,
    data: {
      platform: os.platform(),
      osLabel,
      cpuModel,
      cpus: cpus.length,
      totalRamGb: Number(totalGb.toFixed(2)),
      freeRamGb: Number(freeGb.toFixed(2)),
      usedRamGb: Number(usedGb.toFixed(2)),
      ramPercent,
      uptimeHours,
    },
  };
}

function openWhitelistedApp(appNameRaw) {
  const appName = String(appNameRaw || '').toLowerCase().trim();
  const platform = os.platform();

  const APP_MAP = {
    win32: {
      vscode: ['cmd', ['/c', 'start', '', 'code']],
      chrome: ['cmd', ['/c', 'start', '', 'chrome']],
      edge: ['cmd', ['/c', 'start', '', 'msedge']],
      notepad: ['notepad.exe', []],
      calculator: ['calc.exe', []],
      explorer: ['explorer.exe', []],
      terminal: ['cmd', ['/c', 'start', '', 'wt']],
    },
    darwin: {
      vscode: ['open', ['-a', 'Visual Studio Code']],
      chrome: ['open', ['-a', 'Google Chrome']],
      edge: ['open', ['-a', 'Microsoft Edge']],
      notepad: ['open', ['-a', 'TextEdit']],
      calculator: ['open', ['-a', 'Calculator']],
      explorer: ['open', ['-a', 'Finder']],
      terminal: ['open', ['-a', 'Terminal']],
    },
    linux: {
      vscode: ['code', []],
      chrome: ['google-chrome', []],
      edge: ['microsoft-edge', []],
      notepad: ['gedit', []],
      calculator: ['gnome-calculator', []],
      explorer: ['xdg-open', [os.homedir()]],
      terminal: ['x-terminal-emulator', []],
    },
  };

  const platformApps = APP_MAP[platform] || APP_MAP.linux;
  const spec = platformApps[appName];

  if (!spec) {
    return {
      ok: false,
      action: 'open_app',
      summary: `App "${appName}" is not whitelisted. Allowed: ${Object.keys(platformApps).join(', ')}.`,
      error: 'APP_NOT_WHITELISTED',
    };
  }

  const [cmd, args] = spec;
  const child = spawn(cmd, args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();

  return {
    ok: true,
    action: 'open_app',
    summary: `Launched "${appName}" on ${platform}.`,
    data: { app: appName, platform },
  };
}

function createNote(args = {}) {
  fs.mkdirSync(NOTES_DIR, { recursive: true });
  const rawName = String(args.filename || `note-${Date.now()}.md`);
  const safeBase = rawName.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  const filename = safeBase.endsWith('.md') || safeBase.endsWith('.txt')
    ? safeBase
    : `${safeBase || 'kova-note'}.md`;

  const filePath = path.join(NOTES_DIR, filename);
  const content = String(args.content || '');
  fs.writeFileSync(filePath, content, 'utf8');

  return {
    ok: true,
    action: 'create_note',
    summary: `Saved note to ${filePath} (${content.length} chars).`,
    data: { filePath },
  };
}

function listNotes() {
  if (!fs.existsSync(NOTES_DIR)) {
    return {
      ok: true,
      action: 'list_notes',
      summary: `No notes yet in ${NOTES_DIR}.`,
      data: { files: [] },
    };
  }

  const files = fs.readdirSync(NOTES_DIR).slice(0, 15);
  return {
    ok: true,
    action: 'list_notes',
    summary:
      files.length > 0
        ? `Found ${files.length} note(s) in ${NOTES_DIR}:\n- ${files.join('\n- ')}`
        : `No notes found in ${NOTES_DIR}.`,
    data: { files },
  };
}

function readClipboard() {
  return new Promise((resolve) => {
    const platform = os.platform();
    if (platform === 'win32') {
      execFile('powershell.exe', ['-NoProfile', '-Command', 'Get-Clipboard'], (err, stdout) => {
        if (err) {
          resolve({
            ok: false,
            action: 'clipboard_read',
            summary: 'Failed to read clipboard.',
            error: err.message,
          });
          return;
        }
        const text = stdout.trim();
        resolve({
          ok: true,
          action: 'clipboard_read',
          summary: text ? `Clipboard content:\n${text}` : 'Clipboard is empty.',
          data: { text },
        });
      });
      return;
    }

    const cmd = platform === 'darwin' ? 'pbpaste' : 'xclip';
    const args = platform === 'darwin' ? [] : ['-o', '-selection', 'clipboard'];
    execFile(cmd, args, (err, stdout) => {
      if (err) {
        resolve({
          ok: false,
          action: 'clipboard_read',
          summary: `Clipboard read failed (${cmd}).`,
          error: err.message,
        });
        return;
      }
      resolve({
        ok: true,
        action: 'clipboard_read',
        summary: stdout.trim() || 'Clipboard is empty.',
        data: { text: stdout },
      });
    });
  });
}

function writeClipboard(textRaw) {
  return new Promise((resolve) => {
    const text = String(textRaw || '');
    const platform = os.platform();

    if (platform === 'win32') {
      const child = spawn('powershell.exe', [
        '-NoProfile',
        '-Command',
        '$input | Set-Clipboard',
      ]);
      child.stdin.write(text);
      child.stdin.end();
      child.on('close', (code) => {
        resolve({
          ok: code === 0,
          action: 'clipboard_write',
          summary:
            code === 0
              ? `Copied ${text.length} character(s) to clipboard.`
              : 'Failed to write to clipboard.',
        });
      });
      return;
    }

    const cmd = platform === 'darwin' ? 'pbcopy' : 'xclip';
    const args = platform === 'darwin' ? [] : ['-selection', 'clipboard'];
    const child = spawn(cmd, args);
    child.stdin.write(text);
    child.stdin.end();
    child.on('close', (code) => {
      resolve({
        ok: code === 0,
        action: 'clipboard_write',
        summary:
          code === 0
            ? `Copied ${text.length} character(s) to clipboard.`
            : `Clipboard write failed (${cmd}).`,
      });
    });
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    setCorsHeaders(res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    sendJson(res, 200, {
      status: 'ok',
      platform: os.platform(),
      hostname: os.hostname(),
      uptime: Math.round(os.uptime()),
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/execute') {
    try {
      const body = await readJsonBody(req);
      const action = body.action;
      const args = body.args || {};

      let result;
      switch (action) {
        case 'system_stats':
          result = getSystemStats();
          break;
        case 'open_app':
          result = openWhitelistedApp(args.app);
          break;
        case 'create_note':
          result = createNote(args);
          break;
        case 'list_notes':
          result = listNotes();
          break;
        case 'clipboard_read':
          result = await readClipboard();
          break;
        case 'clipboard_write':
          result = await writeClipboard(args.text);
          break;
        default:
          result = {
            ok: false,
            action: String(action || 'unknown'),
            summary: `Unsupported local action: ${action}`,
            error: 'ACTION_NOT_ALLOWED',
          };
      }

      sendJson(res, result.ok ? 200 : 400, result);
    } catch (err) {
      sendJson(res, 400, {
        ok: false,
        action: 'unknown',
        summary: err instanceof Error ? err.message : 'Invalid request',
      });
    }
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[Kova Local Bridge] Listening on http://localhost:${PORT}`);
  console.log(`[Kova Local Bridge] Notes directory: ${NOTES_DIR}`);
});
