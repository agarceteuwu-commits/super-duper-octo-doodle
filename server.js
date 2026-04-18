require("dotenv").config();

const path = require("path");
const express = require("express");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const PORT = Number(process.env.PORT) || 3000;
/** Use 0.0.0.0 on Render/Railway/Fly so the host can route traffic in (default is fine locally too). */
const HOST = process.env.HOST || "0.0.0.0";
const PUBLIC_DIR = path.join(__dirname, "Public");

/** Override in .env if Studio shows a different id (e.g. a dated preview name). */
const GEMINI_MODEL =
  (process.env.GEMINI_MODEL && String(process.env.GEMINI_MODEL).trim()) ||
  "gemini-2.5-flash";

const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

// Edit this to "teach" tone, rules, and format (what Gemini calls the system instruction).
const SYSTEM_INSTRUCTION =
  process.env.SYSTEM_INSTRUCTION?.trim() ||
  [
    "You are a helpful assistant.",
    "Answer clearly and honestly. If you do not know, say so.",
    "Match the user's language. Be concise unless they ask for detail.",
  ].join(" ");

const MAX_HISTORY_TURNS = 24; // pairs-ish cap; each entry is one role

function sanitizeHistory(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const slice = raw.slice(-MAX_HISTORY_TURNS);
  const out = [];
  for (const turn of slice) {
    if (!turn || typeof turn !== "object") continue;
    const role = turn.role;
    if (role !== "user" && role !== "model") continue;
    const parts = turn.parts;
    if (!Array.isArray(parts)) continue;
    const texts = parts
      .filter((p) => p && typeof p.text === "string")
      .map((p) => ({ text: p.text.slice(0, 32000) }));
    if (texts.length === 0) continue;
    out.push({ role, parts: texts });
  }
  // SDK requires the first history entry to be role "user".
  while (out.length > 0 && out[0].role !== "user") {
    out.shift();
  }
  return out;
}

function geminiErrorMessage(err) {
  if (!err) return "Unknown error";
  const parts = [err.message || String(err)];
  if (typeof err.status === "number") {
    parts.push(`HTTP ${err.status}${err.statusText ? ` ${err.statusText}` : ""}`);
  }
  if (err.errorDetails) {
    try {
      parts.push(JSON.stringify(err.errorDetails));
    } catch {
      /* ignore */
    }
  }
  return parts.filter(Boolean).join(" — ");
}

const app = express();
app.use(express.json({ limit: "1mb" }));

app.use((req, res, next) => {
  console.log(new Date().toISOString(), req.method, req.url);
  next();
});

// Confirms you are on this Express app (not an old static-only server on the same port).
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    server: "express+chat",
    hasApiKey: Boolean(apiKey),
    model: GEMINI_MODEL,
  });
});

// Register API before static files so POST /chat is never handled as a static asset.
app.post("/chat", async (req, res) => {
  try {
    if (!genAI) {
      return res
        .status(503)
        .json({ error: "Set GOOGLE_API_KEY or GEMINI_API_KEY in .env" });
    }

    const { message, history } = req.body;
    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Expected { message: string, history?: array }",
      });
    }

    const trimmed = message.trim();
    if (!trimmed) {
      return res.status(400).json({ error: "Message is empty" });
    }

    const safeHistory = sanitizeHistory(history);

    console.log("Received message:", trimmed.slice(0, 200));
    console.log("History turns:", safeHistory.length);

    const model = genAI.getGenerativeModel({
      model: GEMINI_MODEL,
      systemInstruction: SYSTEM_INSTRUCTION,
    });

    const chat = model.startChat({ history: safeHistory });
    const result = await chat.sendMessage(trimmed);
    const text = result.response.text();

    console.log("AI response:", text.slice(0, 200));

    res.json({ reply: text });
  } catch (err) {
    const details = geminiErrorMessage(err);
    console.error("POST /chat failed:", details);
    if (err && err.stack) {
      console.error(err.stack);
    }
    res.status(500).json({
      error: "Gemini request failed (see details).",
      details,
    });
  }
});

app.use(express.static(PUBLIC_DIR));

const server = app.listen(PORT, HOST, () => {
  let publicUrl = process.env.RENDER_EXTERNAL_URL;
  if (!publicUrl && process.env.RAILWAY_PUBLIC_DOMAIN) {
    publicUrl = `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`;
  }
  console.log("=== My AI Project: Express (POST /chat enabled) ===");
  console.log(`Process ID: ${process.pid} (if the site refuses to connect, this process must still be running.)`);
  console.log(`Listening: http://${HOST}:${PORT}`);
  if (publicUrl) {
    console.log(`Share with friends: ${publicUrl}`);
  } else {
    console.log(`Open locally: http://localhost:${PORT}`);
  }
  console.log(
    'POST /chat JSON: { "message": string, "history"?: Gemini turns[] }'
  );
  console.log(`Model: ${GEMINI_MODEL} (set GEMINI_MODEL in .env to change)`);
  console.log("GET /api/health — use this to verify the correct server is running.");
  console.log("Keep this terminal open — closing it stops the server.");
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`
Port ${PORT} is already in use — the server did NOT start.
That usually means another terminal already has node server.js running, or a stuck Node process.

Fix (pick one):
  1) Use the terminal that is already running the server — do not start a second copy.
  2) Or free the port, then run again:
     netstat -ano | findstr :${PORT}
     taskkill /PID <number_from_last_column> /F
`);
  } else {
    console.error(err);
  }
  process.exit(1);
});
