# Kova — Hybrid AI Assistant

Kova is a Next.js (App Router, TypeScript, Tailwind CSS) AI Assistant powered by the Google Gemini API (`@google/genai` SDK) with **Google Search Grounding**, an **Auto News Tab Opener**, a real-time **Live Execution Terminal**, and an optional **Local Bridge** for safe local PC tasks.

## Architecture

- **Cloud App (Vercel)**: Main split-screen UI (70% Chat / 30% Live Terminal), Gemini API chat & intent detection, Google Search Grounding for live news, and `window.open` tab orchestration.
- **Local Bridge (Optional, `localhost:4000`)**: Lightweight zero-dependency Node.js server (`local-bridge/server.js`) running on your machine to execute whitelisted local tasks (`system_stats`, `open_app`, `create_note`, `list_notes`, `clipboard_read`, `clipboard_write`). If offline, Kova gracefully runs in **Cloud Mode**.

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` and add your Gemini API key:
   ```bash
   cp .env.example .env.local
   ```
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

3. Start the Next.js app:
   ```bash
   npm run dev
   ```

4. *(Optional)* Start the Local Bridge in another terminal:
   ```bash
   node local-bridge/server.js
   ```

## GitHub & Vercel Deployment

1. Push this repository to GitHub (`.env.local` is ignored by `.gitignore`).
2. Import the GitHub repository in **Vercel**.
3. Go to **Project Settings -> Environment Variables** and add:
   - `GEMINI_API_KEY` = your Gemini API key
4. Deploy! Every `git push` will automatically redeploy Kova.

> **Note:** When using the deployed Vercel URL, you can still run `node local-bridge/server.js` on your laptop — the browser communicates directly with `http://localhost:4000`.
