# ULTRON — Personal Voice AI Assistant

> Dark red futuristic voice AI assistant built with **Next.js + TypeScript**, **Gemini API** (tool calling), **ElevenLabs TTS**, **Web Speech API** (`"Hey Ultron"` wake phrase + push-to-talk), **YouTube Data API v3**, **Google Calendar API**, **Live Stock Quotes**, and **Long-Term Memory**. Deployable to **Vercel** and installable on your phone via **Add to Home Screen**.

---

## Features

- **Dark Red Futuristic Ultron Core**: Animated multi-ring HUD orb that reacts to `idle`, `listening`, `thinking`, and `speaking` states — pulsing in real time with Web Audio energy while speaking.
- **Wake Phrase + Push-to-Talk**: Continuous `"Hey Ultron"` listener via Web Speech API, tap-to-talk orb/button, plus text command input.
- **Gemini Brain + Tool Calling** (`GEMINI_KEY`): Automatically runs tools and combines results into crisp spoken answers (with an instant **Demo Brain** fallback when keys are not yet configured).
- **ElevenLabs Voice** (`ELEVENLABS_KEY`, `VOICE_ID`): Deep commanding voice synthesis via `/api/tts` with automatic browser `speechSynthesis` fallback when keys aren't set or free-tier quota is reached.
- **YouTube Data API v3**: Channel stats, recent upload metrics, latest audience comments, and personalized upload ideas.
- **Google Calendar API**: List upcoming meetings/calls and schedule new events via voice or text.
- **Stock Quote + Short Analysis**: Live quotes (`NVDA`, `AAPL`, `TSLA`, `RELIANCE.NS`, `TCS.NS`, etc.) with concise momentum/52-week context (*informational only — not financial advice*).
- **Hybrid Long-Term Memory**: Toggleable Memory ON/OFF in the Control Deck, saves facts to `.ultron-data/memory.json` locally and syncs in browser `localStorage` for stateless Vercel deployments. Automatically blocks storing API keys, passwords, or sensitive credentials.

---

## 8-Step Setup Guide

### 1. Review Tasks Blueprint
Check [`ultron_tasks.md`](./ultron_tasks.md) to customize Ultron's focus areas (YouTube, meetings, calls, stocks, daily briefing).

### 2. ElevenLabs Voice (`ELEVENLABS_KEY` + `VOICE_ID`)
1. Go to [elevenlabs.io](https://elevenlabs.io) → **Voice Library** → pick a deep/commanding voice and copy its **Voice ID**.
2. Copy your **API Key** from ElevenLabs profile settings.

### 3. Gemini Brain (`GEMINI_KEY`)
1. Go to [Google AI Studio](https://aistudio.google.com) → **Get API key** (free tier available).

### 4. Google Cloud OAuth (`GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET`)
1. Open [console.cloud.google.com](https://console.cloud.google.com) and create a new project.
2. Enable **YouTube Data API v3** and **Google Calendar API**.
3. Configure **OAuth Consent Screen** (add your Google email under Test Users if in Testing mode).
4. Create **OAuth 2.0 Client ID** (Web application) and add Authorized Redirect URIs:
   - Local: `http://localhost:3000/api/auth/google/callback`
   - Vercel: `https://<your-project>.vercel.app/api/auth/google/callback`

### 5. Configure Environment Variables
Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in:

```env
GEMINI_KEY=...
ELEVENLABS_KEY=...
VOICE_ID=...
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

*(Note: Even without keys, Ultron boots immediately in Demo Fallback mode so you can test the UI, wake phrase, memory, and live stock quotes.)*

### 6. Run Locally
```bash
pnpm install
pnpm dev
```
Open `http://localhost:3000` (or test production build with `pnpm build && pnpm start`).

### 7. Enable Long-Term Memory & Connect Google
1. Open **Control Deck** (top-right gear button).
2. Ensure **Long-Term Memory** is **ON** and add your name, creator niche, or stock watchlist (e.g. `NVDA, RELIANCE.NS`).
3. Click **Connect Google** to authorize YouTube + Calendar (tokens are stored in an AES-256-GCM encrypted `HttpOnly` cookie).

### 8. Deploy to Vercel & Install on Phone
1. Push this repo to GitHub and import into [vercel.com](https://vercel.com).
2. Add the environment variables from `.env.example` in **Vercel Project Settings → Environment Variables**.
3. Copy your deployed Vercel callback URL (`https://<your-app>.vercel.app/api/auth/google/callback`) into Google Cloud Console Authorized Redirect URIs.
4. Open the Vercel URL on your phone (Android Chrome / iOS Safari) → **Add to Home Screen** for a full-screen PWA voice assistant.

---

## Troubleshooting

| Issue | Fix |
|---|---|
| Mic / `"Hey Ultron"` not working | Allow browser microphone permission and access over **HTTPS** (Vercel) or `localhost`. |
| ElevenLabs `401` | Verify `ELEVENLABS_KEY` and `VOICE_ID` in `.env.local` / Vercel env vars. |
| Google OAuth `redirect_uri_mismatch` | Add your exact `/api/auth/google/callback` URL (visible inside Control Deck) to Google Cloud Console. |
| Quota exceeded | Gemini / ElevenLabs / YouTube free tiers have daily/minute limits — Ultron falls back cleanly to Demo/Browser TTS until reset. |

---

## Verification Commands

```bash
pnpm typecheck
pnpm test
pnpm build
```
