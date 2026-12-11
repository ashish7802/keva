# Kova — AI Command Center

Kova is a **Hybrid AI Command Center** built with Next.js (App Router, TypeScript, Tailwind CSS) and powered by the Google Gemini API (`@google/genai`) with **Google Search Grounding**, a **3-pane Workspace**, a **Live Execution Terminal**, and an optional **Local Bridge** for safe PC tasks.

---

## Features

- **3-Pane Command Center:** Collapsible chat history sidebar (`localStorage`), Bento empty-state dashboard, and collapsible dark-mode Live Execution Terminal.
- **Gemini Search Grounding:** Real-time news & web answers with verified source chips, favicons, and an **Open All Sources** action bar (plus optional auto-open toggle).
- **Rich Markdown & Code Blocks:** Formatted headings, lists, links, and fenced code blocks with one-click **Copy**.
- **Slash Commands & Voice Input:** Type `/` for `/news`, `/stats`, `/note`, `/open`, or use the browser Web Speech API mic button.
- **Keyboard Shortcuts:** `Ctrl/Cmd+K` (focus input), `Ctrl/Cmd+B` (toggle sidebar), `Ctrl/Cmd+J` (toggle terminal).
- **Hybrid Local Bridge (`localhost:4000`):** Optional zero-dependency Node.js script (`local-bridge/server.js`) for `system_stats` (visual CPU/RAM bars), `open_app`, `create_note`, `list_notes`, and clipboard actions. Gracefully runs in **Cloud Mode** when offline.

---

## Deploy to Vercel

1. **Push to GitHub**
   ```bash
   git remote add origin https://github.com/<your-username>/kova-assistant.git
   git push -u origin main
   ```
   *(Note: `.env.local` is ignored by `.gitignore` so your API key stays private.)*

2. **Import in Vercel**
   - Go to [vercel.com/new](https://vercel.com/new) and import your `kova-assistant` GitHub repository.
   - Framework Preset will auto-detect **Next.js** (configured via `vercel.json`).

3. **Configure Environment Variable**
   - In **Project Settings -> Environment Variables**, add:
     | Name | Value | Required |
     | --- | --- | --- |
     | `GEMINI_API_KEY` | Your key from [Google AI Studio](https://aistudio.google.com/apikey) | Yes |

4. **Deploy**
   - Click **Deploy**. Every subsequent `git push` to `main` will automatically trigger a new Vercel deployment.

> **Using Local Bridge with Vercel:** Even when Kova is hosted on `https://your-app.vercel.app`, you can run `node local-bridge/server.js` on your laptop — your browser connects directly to `http://localhost:4000` (with CORS + Private Network Access enabled).

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# Edit .env.local and set GEMINI_API_KEY=...

# 3. Start Next.js dev server
npm run dev
```

*(Optional)* Start the Local Bridge in a second terminal:

```bash
node local-bridge/server.js
```

---

## Project Structure

```text
kova-assistant/
├── app/
│   ├── api/
│   │   ├── chat/route.ts         # Gemini API + Search Grounding + clean error parser
│   │   └── local-proxy/route.ts  # Whitelisted Local Bridge schema
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx                  # 3-pane Command Center & keyboard shortcuts
├── components/
│   ├── ChatPanel.tsx             # Bento dashboard, Markdown, news & stats cards
│   ├── CommandInput.tsx          # Floating composer, slash menu, voice input
│   ├── LiveTerminal.tsx          # Searchable dark-mode log terminal + debug prompt
│   ├── MarkdownMessage.tsx       # ReactMarkdown + copyable code blocks
│   ├── NewsTabController.tsx     # Source chips with favicons & Open All button
│   ├── SettingsModal.tsx         # Native <dialog> preferences modal
│   ├── Sidebar.tsx               # Chat history, quick actions, mobile drawer
│   └── StatusHeader.tsx          # Model selector, bridge badge, pane toggles
├── lib/
│   ├── gemini.ts                 # @google/genai Interactions + Grounding parser
│   ├── logger.ts                 # Terminal event emitter
│   └── types.ts
├── local-bridge/
│   └── server.js                 # Zero-dependency local OS bridge (localhost:4000)
├── .env.example
├── vercel.json
└── README.md
```
