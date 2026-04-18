# Share your app with a public link

Your friends need a **URL on the internet**, not `localhost`. Easiest path: **Render** (free tier) + **GitHub**.

## Before you publish

1. **Never commit `.env`** — it contains your API key. This repo’s `.gitignore` ignores it.
2. **Anyone with the link can use your Gemini key** (same as giving them your app). For a small group of friends this is usually fine; for the public web you would add login or rate limits later.

## Option A — Render (recommended)

1. Push this project to a **GitHub** repository (private is OK).
2. Sign up at [render.com](https://render.com) and click **New +** → **Web Service**.
3. Connect the GitHub repo, pick the repo branch.
4. Settings:
   - **Runtime:** Node
   - **Build command:** `npm install`
   - **Start command:** `npm start`
   - **Instance type:** Free (if available)
5. **Environment** → **Environment variables** (add as **Secret** where offered):
   - `GOOGLE_API_KEY` — your [Google AI Studio](https://aistudio.google.com/apikey) key  
     *(or `GEMINI_API_KEY` if you use that name instead)*
   - `GEMINI_MODEL` — optional; defaults to `gemini-2.5-flash` in code if unset
6. **Create Web Service**. Wait for deploy; Render gives you a URL like `https://my-ai-chat.onrender.com`.
7. Send that **https** link to your friends.

**Free tier:** The service **sleeps** after idle time; the first visit after sleep may take ~30–60 seconds to wake up.

**Health check:** Render can use `/api/health` (already in `render.yaml` if you use a Blueprint).

## Option B — Docker (Render, Railway, Fly, etc.)

With Docker installed:

```bash
docker build -t my-ai-chat .
docker run -p 3000:3000 -e GOOGLE_API_KEY=your_key_here -e GEMINI_MODEL=gemini-2.5-flash my-ai-chat
```

Point your host’s public URL at port **3000** (or the port the platform assigns via `PORT`).

## After deploy

- Open your **Render URL** in a browser; chat should work like on localhost.
- If `/chat` errors, check **Render → Logs** for the same `details` messages you see locally.
