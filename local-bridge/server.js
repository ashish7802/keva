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
      spotify: ['cmd', ['/c', 'start', '', 'spotify:']],
      word: ['cmd', ['/c', 'start', '', 'winword']],
      excel: ['cmd', ['/c', 'start', '', 'excel']],
      powerpoint: ['cmd', ['/c', 'start', '', 'powerpnt']],
      edge: ['cmd', ['/c', 'start', '', 'msedge']],
      notepad: ['notepad.exe', []],
      calculator: ['calc.exe', []],
      explorer: ['explorer.exe', []],
      terminal: ['cmd', ['/c', 'start', '', 'wt']],
    },
    darwin: {
      vscode: ['open', ['-a', 'Visual Studio Code']],
      chrome: ['open', ['-a', 'Google Chrome']],
      spotify: ['open', ['-a', 'Spotify']],
      word: ['open', ['-a', 'Microsoft Word']],
      excel: ['open', ['-a', 'Microsoft Excel']],
      powerpoint: ['open', ['-a', 'Microsoft PowerPoint']],
      edge: ['open', ['-a', 'Microsoft Edge']],
      notepad: ['open', ['-a', 'TextEdit']],
      calculator: ['open', ['-a', 'Calculator']],
      explorer: ['open', ['-a', 'Finder']],
      terminal: ['open', ['-a', 'Terminal']],
    },
    linux: {
      vscode: ['code', []],
      chrome: ['google-chrome', []],
      spotify: ['spotify', []],
      word: ['libreoffice', ['--writer']],
      excel: ['libreoffice', ['--calc']],
      powerpoint: ['libreoffice', ['--impress']],
      edge: ['microsoft-edge', []],
      notepad: ['gedit', []],
      calculator: ['gnome-calculator', []],
      explorer: ['xdg-open', [os.homedir()]],
      terminal: ['x-terminal-emulator', []],
    },
  };

  const platformApps = APP_MAP[platform] || APP_MAP.linux;
  let spec = platformApps[appName];

  if (!spec) {
    if (/^[a-z0-9._ -]{1,32}$/i.test(appName)) {
      spec =
        platform === 'win32'
          ? ['cmd', ['/c', 'start', '', appName]]
          : platform === 'darwin'
          ? ['open', ['-a', appName]]
          : [appName, []];
    } else {
      return {
        ok: false,
        action: 'open_app',
        summary: `Invalid app name "${appName}".`,
        error: 'INVALID_APP_NAME',
      };
    }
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

function openUrlOrSearch(action, args = {}) {
  const rawUrl = String(args.url || '').trim();
  const query = String(args.query || '').trim();
  const targetUrl =
    rawUrl ||
    (query ? `https://www.google.com/search?q=${encodeURIComponent(query)}` : '');

  if (
    !targetUrl ||
    (!targetUrl.startsWith('https://') &&
      !targetUrl.startsWith('http://') &&
      !targetUrl.startsWith('mailto:'))
  ) {
    return {
      ok: false,
      action,
      summary: 'A valid http://, https://, or mailto: URL is required.',
      error: 'INVALID_URL',
    };
  }

  const platform = os.platform();
  const [cmd, cmdArgs] =
    platform === 'win32'
      ? ['cmd', ['/c', 'start', '', targetUrl]]
      : platform === 'darwin'
      ? ['open', [targetUrl]]
      : ['xdg-open', [targetUrl]];

  const child = spawn(cmd, cmdArgs, {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();

  return {
    ok: true,
    action,
    summary:
      action === 'web_search'
        ? `Opened web search for "${query || targetUrl}" in your browser.`
        : `Opened ${targetUrl} in your default browser.`,
    data: { url: targetUrl, query },
  };
}

function mediaControl(controlRaw) {
  const control = String(controlRaw || 'play_pause').toLowerCase().trim();
  const platform = os.platform();

  const WIN_VK = {
    play_pause: 0xb3,
    next: 0xb0,
    previous: 0xb1,
    stop: 0xb2,
    mute: 0xad,
    volume_up: 0xaf,
    volume_down: 0xae,
  };

  if (!(control in WIN_VK)) {
    return Promise.resolve({
      ok: false,
      action: 'media_control',
      summary: `Unsupported media control "${control}". Allowed: ${Object.keys(WIN_VK).join(', ')}.`,
      error: 'UNSUPPORTED_MEDIA_CONTROL',
    });
  }

  if (platform === 'win32') {
    const vk = WIN_VK[control];
    const psScript = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class KovaMediaKey {
  [DllImport("user32.dll")]
  public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
  public static void Send(byte vk) {
    keybd_event(vk, 0, 0, UIntPtr.Zero);
    keybd_event(vk, 0, 2, UIntPtr.Zero);
  }
}
"@
[KovaMediaKey]::Send(${vk})
`;
    return new Promise((resolve) => {
      execFile('powershell.exe', ['-NoProfile', '-Command', psScript], (err) => {
        resolve({
          ok: !err,
          action: 'media_control',
          summary: err
            ? `Failed to send media key (${control}): ${err.message}`
            : `Executed media control: ${control}.`,
          data: { control },
        });
      });
    });
  }

  const cmd = platform === 'darwin' ? 'osascript' : 'playerctl';
  const args =
    platform === 'darwin'
      ? ['-e', control === 'play_pause' ? 'tell application "Spotify" to playpause' : 'return']
      : [control === 'play_pause' ? 'play-pause' : control];

  return new Promise((resolve) => {
    execFile(cmd, args, (err) => {
      resolve({
        ok: !err,
        action: 'media_control',
        summary: err
          ? `Media control (${control}) failed: ${err.message}`
          : `Executed media control: ${control}.`,
        data: { control },
      });
    });
  });
}

function resolveSafeFile(filenameRaw) {
  fs.mkdirSync(NOTES_DIR, { recursive: true });
  const raw = String(filenameRaw || '').trim();
  if (!raw) return null;
  const resolved = resolveUserPath(raw, NOTES_DIR);
  if (!resolved) return null;
  return { filename: path.basename(resolved), fullPath: resolved };
}

function resolveUserPath(targetRaw, fallbackDir = NOTES_DIR) {
  const home = path.resolve(os.homedir());
  const raw = String(targetRaw || '').trim();
  if (!raw) return path.resolve(fallbackDir);

  const lower = raw.toLowerCase();
  if (lower === 'desktop') return path.join(home, 'Desktop');
  if (lower === 'documents') return path.join(home, 'Documents');
  if (lower === 'downloads') return path.join(home, 'Downloads');
  if (lower === 'kovanotes' || lower === 'notes') return path.resolve(NOTES_DIR);

  if (raw.startsWith('~/') || raw.startsWith('~\\')) {
    return path.resolve(home, raw.slice(2));
  }
  if (path.isAbsolute(raw)) {
    return path.resolve(raw);
  }
  return path.resolve(fallbackDir, raw);
}

function fileList(dirRaw) {
  const targetDir = resolveUserPath(dirRaw, NOTES_DIR);
  if (!fs.existsSync(targetDir)) {
    return {
      ok: false,
      action: 'file_list',
      summary: `Folder not found: ${targetDir}`,
      error: 'DIR_NOT_FOUND',
    };
  }
  const entries = fs.readdirSync(targetDir, { withFileTypes: true }).slice(0, 40);
  const files = entries.map((entry) => {
    const full = path.join(targetDir, entry.name);
    const stat = fs.statSync(full);
    return {
      name: entry.name,
      isDirectory: entry.isDirectory(),
      sizeBytes: stat.size,
      modifiedAt: stat.mtime.toISOString(),
    };
  });
  return {
    ok: true,
    action: 'file_list',
    summary:
      files.length > 0
        ? `Found ${files.length} item(s) in ${targetDir}:\n- ${files
            .map((f) => `${f.name} (${f.isDirectory ? 'dir' : `${f.sizeBytes} B`})`)
            .join('\n- ')}`
        : `No files found in ${targetDir}.`,
    data: { directory: targetDir, files },
  };
}

function fileRead(targetRaw) {
  const resolved = resolveSafeFile(targetRaw);
  if (!resolved || !fs.existsSync(resolved.fullPath)) {
    return {
      ok: false,
      action: 'file_read',
      summary: `File "${targetRaw || ''}" not found.`,
      error: 'FILE_NOT_FOUND',
    };
  }
  const stat = fs.statSync(resolved.fullPath);
  if (stat.isDirectory()) {
    return fileList(resolved.fullPath);
  }
  if (stat.size > 256 * 1024) {
    return {
      ok: false,
      action: 'file_read',
      summary: `File ${resolved.filename} is too large (${Math.round(stat.size / 1024)} KB) to display inline.`,
      error: 'FILE_TOO_LARGE',
    };
  }
  const content = fs.readFileSync(resolved.fullPath, 'utf8');
  return {
    ok: true,
    action: 'file_read',
    summary: `Read ${resolved.filename} (${content.length} chars):\n\`\`\`\n${content.slice(0, 4000)}\n\`\`\``,
    data: { filename: resolved.filename, path: resolved.fullPath, content },
  };
}

function fileWrite(args = {}) {
  const target = resolveUserPath(args.path || args.filename, NOTES_DIR);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const content = String(args.content || '');
  fs.writeFileSync(target, content, 'utf8');
  return {
    ok: true,
    action: 'file_write',
    summary: `Saved ${content.length} chars to ${target}.`,
    data: { path: target },
  };
}

function fileOrganize(dirRaw) {
  const targetDir = resolveUserPath(dirRaw || 'downloads', NOTES_DIR);
  if (!fs.existsSync(targetDir)) {
    return {
      ok: false,
      action: 'file_organize',
      summary: `Folder not found: ${targetDir}`,
      error: 'DIR_NOT_FOUND',
    };
  }
  const CATEGORY_MAP = {
    Images: ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp'],
    Documents: ['.pdf', '.doc', '.docx', '.txt', '.md', '.xlsx', '.xls', '.csv', '.ppt', '.pptx'],
    Code: ['.js', '.ts', '.tsx', '.jsx', '.py', '.html', '.css', '.json', '.java', '.cpp', '.go'],
    Media: ['.mp3', '.wav', '.mp4', '.mkv', '.mov', '.avi'],
    Archives: ['.zip', '.rar', '.7z', '.tar', '.gz'],
  };
  const entries = fs.readdirSync(targetDir, { withFileTypes: true });
  let movedCount = 0;
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    let bucket = 'Other';
    for (const [cat, exts] of Object.entries(CATEGORY_MAP)) {
      if (exts.includes(ext)) {
        bucket = cat;
        break;
      }
    }
    const destDir = path.join(targetDir, bucket);
    fs.mkdirSync(destDir, { recursive: true });
    const srcPath = path.join(targetDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (!fs.existsSync(destPath)) {
      fs.renameSync(srcPath, destPath);
      movedCount += 1;
    }
  }
  return {
    ok: true,
    action: 'file_organize',
    summary: `Organized ${movedCount} file(s) in ${targetDir} into category folders (Images, Documents, Code, Media, Archives, Other).`,
    data: { directory: targetDir, movedCount },
  };
}

function runShellCommand(commandRaw) {
  const cmdText = String(commandRaw || '').trim();
  if (!cmdText) {
    return Promise.resolve({
      ok: false,
      action: 'run_shell',
      summary: 'No command provided.',
      error: 'EMPTY_COMMAND',
    });
  }
  const platform = os.platform();
  const exe = platform === 'win32' ? 'powershell.exe' : '/bin/sh';
  const args = platform === 'win32' ? ['-NoProfile', '-Command', cmdText] : ['-c', cmdText];

  return new Promise((resolve) => {
    execFile(exe, args, { timeout: 20000, maxBuffer: 512 * 1024 }, (err, stdout, stderr) => {
      const out = (stdout || '').trim();
      const errOut = (stderr || '').trim();
      const combined = [out, errOut].filter(Boolean).join('\n');
      resolve({
        ok: !err,
        action: 'run_shell',
        summary: combined
          ? `Command output:\n\`\`\`\n${combined.slice(0, 3500)}\n\`\`\``
          : err
          ? `Command failed: ${err.message}`
          : 'Command executed with no output.',
        data: { command: cmdText, stdout: out, stderr: errOut },
      });
    });
  });
}

const REMINDERS_FILE = path.join(NOTES_DIR, 'kova-reminders.json');

function loadReminders() {
  fs.mkdirSync(NOTES_DIR, { recursive: true });
  if (!fs.existsSync(REMINDERS_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(REMINDERS_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function reminderAdd(args = {}) {
  const text = String(args.text || '').trim();
  const when = String(args.when || 'Soon').trim();
  if (!text) {
    return {
      ok: false,
      action: 'reminder_add',
      summary: 'Reminder text is required.',
      error: 'EMPTY_REMINDER',
    };
  }
  const list = loadReminders();
  const item = {
    id: `${Date.now()}`,
    text,
    when,
    createdAt: new Date().toISOString(),
  };
  list.push(item);
  fs.writeFileSync(REMINDERS_FILE, JSON.stringify(list, null, 2), 'utf8');
  return {
    ok: true,
    action: 'reminder_add',
    summary: `Reminder saved: "${text}" (${when}).`,
    data: { reminder: item, total: list.length },
  };
}

function reminderList() {
  const list = loadReminders();
  return {
    ok: true,
    action: 'reminder_list',
    summary:
      list.length > 0
        ? `Your reminders (${list.length}):\n- ${list.map((r) => `[${r.id}] ${r.text} (${r.when})`).join('\n- ')}`
        : 'You have no saved reminders.',
    data: { reminders: list },
  };
}

function reminderDelete(idRaw) {
  const id = String(idRaw || '').trim();
  const list = loadReminders();
  const next = list.filter((r) => r.id !== id && !r.text.toLowerCase().includes(id.toLowerCase()));
  fs.writeFileSync(REMINDERS_FILE, JSON.stringify(next, null, 2), 'utf8');
  return {
    ok: true,
    action: 'reminder_delete',
    summary:
      next.length < list.length
        ? `Removed ${list.length - next.length} reminder(s).`
        : `No matching reminder found for "${id}".`,
    data: { remaining: next.length },
  };
}

function fileDetails(filenameRaw) {
  const resolved = resolveSafeFile(filenameRaw);
  if (!resolved || !fs.existsSync(resolved.fullPath)) {
    return {
      ok: false,
      action: 'file_details',
      summary: `File "${filenameRaw || ''}" not found in ${NOTES_DIR}.`,
      error: 'FILE_NOT_FOUND',
    };
  }
  const stat = fs.statSync(resolved.fullPath);
  const ext = path.extname(resolved.filename) || 'none';
  let lineCount = null;
  if (stat.isFile() && stat.size <= 512 * 1024) {
    try {
      const content = fs.readFileSync(resolved.fullPath, 'utf8');
      lineCount = content.split(/\r?\n/).length;
    } catch {
      lineCount = null;
    }
  }
  const summaryLines = [
    `File: ${resolved.filename}`,
    `Path: ${resolved.fullPath}`,
    `Size: ${stat.size} bytes`,
    `Extension: ${ext}`,
    ...(lineCount !== null ? [`Lines: ${lineCount}`] : []),
    `Modified: ${stat.mtime.toISOString()}`,
  ];
  return {
    ok: true,
    action: 'file_details',
    summary: summaryLines.join('\n'),
    data: {
      filename: resolved.filename,
      path: resolved.fullPath,
      sizeBytes: stat.size,
      extension: ext,
      lineCount,
      modifiedAt: stat.mtime.toISOString(),
    },
  };
}

function fileOpen(filenameRaw) {
  const resolved = resolveSafeFile(filenameRaw);
  if (!resolved || !fs.existsSync(resolved.fullPath)) {
    return {
      ok: false,
      action: 'file_open',
      summary: `File "${filenameRaw || ''}" not found in ${NOTES_DIR}.`,
      error: 'FILE_NOT_FOUND',
    };
  }
  const platform = os.platform();
  const [cmd, cmdArgs] =
    platform === 'win32'
      ? ['cmd', ['/c', 'start', '', resolved.fullPath]]
      : platform === 'darwin'
      ? ['open', [resolved.fullPath]]
      : ['xdg-open', [resolved.fullPath]];

  const child = spawn(cmd, cmdArgs, {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();

  return {
    ok: true,
    action: 'file_open',
    summary: `Opened ${resolved.filename} (${resolved.fullPath}).`,
    data: { filename: resolved.filename, path: resolved.fullPath },
  };
}

function fileDelete(filenameRaw) {
  const resolved = resolveSafeFile(filenameRaw);
  if (!resolved || !fs.existsSync(resolved.fullPath)) {
    return {
      ok: false,
      action: 'file_delete',
      summary: `File "${filenameRaw || ''}" not found in ${NOTES_DIR}.`,
      error: 'FILE_NOT_FOUND',
    };
  }
  const stat = fs.statSync(resolved.fullPath);
  if (stat.isDirectory()) {
    return {
      ok: false,
      action: 'file_delete',
      summary: `Refusing to delete directory "${resolved.filename}".`,
      error: 'IS_DIRECTORY',
    };
  }
  fs.unlinkSync(resolved.fullPath);
  return {
    ok: true,
    action: 'file_delete',
    summary: `Deleted ${resolved.filename} from ${NOTES_DIR}.`,
    data: { filename: resolved.filename },
  };
}

function captureScreenshot() {
  const shotsDir = path.join(NOTES_DIR, 'screenshots');
  fs.mkdirSync(shotsDir, { recursive: true });
  const filename = `screenshot-${Date.now()}.png`;
  const filePath = path.join(shotsDir, filename);
  const platform = os.platform();

  if (platform === 'win32') {
    const escaped = filePath.replace(/'/g, "''");
    const psScript = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$bounds = [System.Windows.Forms.SystemInformation]::VirtualScreen
$bitmap = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
$bitmap.Save('${escaped}', [System.Drawing.Imaging.ImageFormat]::Png)
$graphics.Dispose()
$bitmap.Dispose()
`;
    return new Promise((resolve) => {
      execFile('powershell.exe', ['-NoProfile', '-Command', psScript], (err) => {
        if (err || !fs.existsSync(filePath)) {
          resolve({
            ok: false,
            action: 'screenshot',
            summary: `Screenshot failed: ${err?.message || 'Unable to capture screen'}`,
            error: 'SCREENSHOT_FAILED',
          });
          return;
        }
        const stat = fs.statSync(filePath);
        resolve({
          ok: true,
          action: 'screenshot',
          summary: `Screenshot saved to ${filePath} (${Math.round(stat.size / 1024)} KB).`,
          data: { filename, filePath, sizeBytes: stat.size },
        });
      });
    });
  }

  const cmd = platform === 'darwin' ? 'screencapture' : 'scrot';
  const args = platform === 'darwin' ? ['-x', filePath] : [filePath];
  return new Promise((resolve) => {
    execFile(cmd, args, (err) => {
      if (err || !fs.existsSync(filePath)) {
        resolve({
          ok: false,
          action: 'screenshot',
          summary: `Screenshot failed (${cmd}): ${err?.message || 'unknown error'}`,
          error: 'SCREENSHOT_FAILED',
        });
        return;
      }
      const stat = fs.statSync(filePath);
      resolve({
        ok: true,
        action: 'screenshot',
        summary: `Screenshot saved to ${filePath} (${Math.round(stat.size / 1024)} KB).`,
        data: { filename, filePath, sizeBytes: stat.size },
      });
    });
  });
}

function escapeSendKeys(text) {
  return String(text || '').replace(/([+^%~(){}[\]])/g, '{$1}');
}

function focusWindow(targetRaw) {
  const target = String(targetRaw || '').trim();
  if (!target) {
    return Promise.resolve({
      ok: false,
      action: 'app_focus',
      summary: 'Window or app name is required.',
      error: 'MISSING_TARGET',
    });
  }
  if (os.platform() !== 'win32') {
    return Promise.resolve({
      ok: false,
      action: 'app_focus',
      summary: 'Window focus automation is currently supported on Windows.',
      error: 'UNSUPPORTED_PLATFORM',
    });
  }
  const escaped = target.replace(/'/g, "''");
  const ps = `$w = New-Object -ComObject WScript.Shell; $ok = $w.AppActivate('${escaped}'); if ($ok) { Write-Output 'FOCUSED' } else { Write-Output 'NOT_FOUND' }`;
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-Command', ps], (err, stdout) => {
      const focused = (stdout || '').includes('FOCUSED');
      resolve({
        ok: !err && focused,
        action: 'app_focus',
        summary: focused
          ? `Brought "${target}" to foreground.`
          : `Could not find an open window matching "${target}".`,
      });
    });
  });
}

function typeTextInActiveWindow(textRaw, pressEnter = false) {
  const raw = String(textRaw || '');
  if (!raw) {
    return Promise.resolve({
      ok: false,
      action: 'app_type',
      summary: 'Text to type is required.',
      error: 'EMPTY_TEXT',
    });
  }
  if (os.platform() !== 'win32') {
    return Promise.resolve({
      ok: false,
      action: 'app_type',
      summary: 'Typing automation is currently supported on Windows.',
      error: 'UNSUPPORTED_PLATFORM',
    });
  }
  const keys = escapeSendKeys(raw) + (pressEnter ? '{ENTER}' : '');
  const escaped = keys.replace(/'/g, "''");
  const ps = `$w = New-Object -ComObject WScript.Shell; Start-Sleep -Milliseconds 120; $w.SendKeys('${escaped}')`;
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-Command', ps], (err) => {
      resolve({
        ok: !err,
        action: 'app_type',
        summary: err
          ? `Failed to type text: ${err.message}`
          : `Typed ${raw.length} character(s) into the active window.`,
        data: { length: raw.length, pressEnter },
      });
    });
  });
}

function sendHotkey(keyRaw) {
  const key = String(keyRaw || '').toLowerCase().trim();
  const HOTKEY_MAP = {
    new_tab: '^t',
    close_tab: '^w',
    address_bar: '^l',
    refresh: '{F5}',
    back: '%{LEFT}',
    forward: '%{RIGHT}',
    scroll_down: '{PGDN}',
    scroll_up: '{PGUP}',
    enter: '{ENTER}',
    escape: '{ESC}',
    copy: '^c',
    paste: '^v',
    save: '^s',
    select_all: '^a',
    undo: '^z',
    switch_window: '%{TAB}',
  };
  const seq = HOTKEY_MAP[key];
  if (!seq) {
    return Promise.resolve({
      ok: false,
      action: 'app_hotkey',
      summary: `Unknown hotkey "${key}". Allowed: ${Object.keys(HOTKEY_MAP).join(', ')}.`,
      error: 'UNKNOWN_HOTKEY',
    });
  }
  if (os.platform() !== 'win32') {
    return Promise.resolve({
      ok: false,
      action: 'app_hotkey',
      summary: 'Hotkey automation is currently supported on Windows.',
      error: 'UNSUPPORTED_PLATFORM',
    });
  }
  const ps = `$w = New-Object -ComObject WScript.Shell; Start-Sleep -Milliseconds 80; $w.SendKeys('${seq}')`;
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-Command', ps], (err) => {
      resolve({
        ok: !err,
        action: 'app_hotkey',
        summary: err ? `Hotkey failed: ${err.message}` : `Executed "${key}" shortcut.`,
        data: { hotkey: key },
      });
    });
  });
}

const MEMORY_FILE = path.join(NOTES_DIR, 'kova-memory.md');

function memorySave(textRaw) {
  const text = String(textRaw || '').trim();
  if (!text) {
    return {
      ok: false,
      action: 'memory_save',
      summary: 'Nothing to remember — provide details after "remember".',
      error: 'EMPTY_MEMORY',
    };
  }
  fs.mkdirSync(NOTES_DIR, { recursive: true });
  const line = `- ${text}\n`;
  fs.appendFileSync(MEMORY_FILE, line, 'utf8');
  return {
    ok: true,
    action: 'memory_save',
    summary: `Saved to Kova Memory: "${text}"`,
    data: { filePath: MEMORY_FILE },
  };
}

function memoryRead() {
  if (!fs.existsSync(MEMORY_FILE)) {
    return {
      ok: true,
      action: 'memory_read',
      summary: 'Kova Memory is empty right now. Say "remember ..." to save facts about you.',
      data: { content: '' },
    };
  }
  const content = fs.readFileSync(MEMORY_FILE, 'utf8').trim();
  return {
    ok: true,
    action: 'memory_read',
    summary: content ? `Kova Memory:\n${content}` : 'Kova Memory is empty.',
    data: { content },
  };
}

function readScreenWithOcr(targetApp) {
  if (os.platform() !== 'win32') {
    return Promise.resolve({
      ok: false,
      action: 'screen_read',
      summary: 'Screen OCR reading is currently supported on Windows 10/11.',
      error: 'UNSUPPORTED_PLATFORM',
    });
  }
  fs.mkdirSync(NOTES_DIR, { recursive: true });
  const tempShot = path.join(NOTES_DIR, `ocr-temp-${Date.now()}.png`);
  const escapedShot = tempShot.replace(/'/g, "''");
  const focusLine = targetApp
    ? `$w = New-Object -ComObject WScript.Shell; $null = $w.AppActivate('${String(targetApp).replace(/'/g, "''")}'); Start-Sleep -Milliseconds 350`
    : '';

  const psScript = `
${focusLine}
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$bounds = [System.Windows.Forms.SystemInformation]::VirtualScreen
$bitmap = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
$bitmap.Save('${escapedShot}', [System.Drawing.Imaging.ImageFormat]::Png)
$graphics.Dispose()
$bitmap.Dispose()

$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]

function Await($WinRtTask, $ResultType) {
  $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  $netTask.Result
}

$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync('${escapedShot}')) ([Windows.Storage.StorageFile])
$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$softBmp = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
$ocrRes = Await ($engine.RecognizeAsync($softBmp)) ([Windows.Media.Ocr.OcrResult])
$stream.Dispose()
Write-Output $ocrRes.Text
`;

  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-Command', psScript], { timeout: 25000 }, (err, stdout) => {
      try {
        if (fs.existsSync(tempShot)) fs.unlinkSync(tempShot);
      } catch {
        // ignore cleanup
      }
      const text = (stdout || '').trim();
      if (err) {
        resolve({
          ok: false,
          action: 'screen_read',
          summary: `Screen OCR failed: ${err.message}`,
          error: 'OCR_FAILED',
        });
        return;
      }
      resolve({
        ok: true,
        action: 'screen_read',
        summary: text
          ? `Read screen text (${text.length} chars):\n\`\`\`\n${text.slice(0, 3000)}\n\`\`\``
          : 'No readable text detected on screen.',
        data: { text },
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
        case 'open_url':
        case 'web_search':
          result = openUrlOrSearch(action, args);
          break;
        case 'app_focus':
          result = await focusWindow(args.app || args.target);
          break;
        case 'app_type':
          result = await typeTextInActiveWindow(args.text, Boolean(args.pressEnter));
          break;
        case 'app_hotkey':
          result = await sendHotkey(args.hotkey);
          break;
        case 'media_control':
          result = await mediaControl(args.control);
          break;
        case 'create_note':
          result = createNote(args);
          break;
        case 'list_notes':
          result = listNotes();
          break;
        case 'file_list':
          result = fileList(args.directory || args.path);
          break;
        case 'file_read':
          result = fileRead(args.filename || args.path);
          break;
        case 'file_write':
          result = fileWrite(args);
          break;
        case 'file_details':
          result = fileDetails(args.filename || args.path);
          break;
        case 'file_open':
          result = fileOpen(args.filename || args.path);
          break;
        case 'file_delete':
          result = fileDelete(args.filename || args.path);
          break;
        case 'file_organize':
          result = fileOrganize(args.directory || args.path);
          break;
        case 'run_shell':
          result = await runShellCommand(args.command);
          break;
        case 'reminder_add':
          result = reminderAdd(args);
          break;
        case 'reminder_list':
          result = reminderList();
          break;
        case 'reminder_delete':
          result = reminderDelete(args.id || args.text);
          break;
        case 'memory_save':
          result = memorySave(args.text);
          break;
        case 'memory_read':
          result = memoryRead();
          break;
        case 'screen_read':
          result = await readScreenWithOcr(args.target);
          break;
        case 'screenshot':
          result = await captureScreenshot();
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
