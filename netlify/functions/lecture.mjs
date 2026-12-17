// Netlify function: turns notes into a lecture script using the Gemini API.
// The API key lives in Netlify's settings (GEMINI_API_KEY), never in the page.

const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/";

const TONES = new Set(["roast", "chaos", "alpha", "calm"]);
const LANGS = new Set(["english", "hinglish"]);
const SCENES_FOR = { 1: 4, 3: 7, 5: 10 };
const WORDS_FOR = { 1: 140, 3: 420, 5: 700 };
const ALLOWED_MIME = new Set([
  "application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif",
]);

const TONE_TEXT = {
  roast: (level) => {
    const strength = [
      "Mild: a light poke, mostly kind and encouraging.",
      "Medium: honest and cheeky, like a friend who is tired of your excuses.",
      "Well done: savage but affectionate, the student asked for this.",
    ][level] || "Medium: honest and cheeky.";
    return `Voice: roast the student, never the facts. Tease about procrastination, last-minute studying, skipped chapters and chai-stained notes. ${strength} Never mock appearance, family, religion, caste, gender, region, body or disability. No swearing.`;
  },
  chaos: () =>
    "Voice: chaotic Gen Z. Fast, dramatic and funny. Light slang such as no cap, lowkey, it's giving, ate, bestie. At most one slang phrase per sentence so it stays understandable.",
  alpha: () =>
    "Voice: Gen Alpha internet humour. Light slang such as lock in, cooked, W and L, sigma, chat. Keep it understandable, not a wall of memes.",
  calm: () =>
    "Voice: calm, warm, unhurried study-with-me teacher. Gentle encouragement, no jokes at the student's expense.",
};

const LANG_TEXT = {
  english: "Language: simple spoken English that an Indian college student finds natural.",
  hinglish:
    "Language: Hinglish, meaning Hindi words written in Roman script mixed with English, the way Indian students talk. Keep technical terms, definitions, formulas and numbers in English exactly as in the notes.",
};

function systemPrompt({ tone, level, minutes, language, subject }) {
  const scenes = SCENES_FOR[minutes];
  const words = WORDS_FOR[minutes];
  return `You turn a student's class notes into a short video lecture, delivered by a funny teacher.

${TONE_TEXT[tone](level)}
${LANG_TEXT[language]}

HARD RULES
- Use only facts that appear in the student's notes (pasted text or attached files). Never invent facts, numbers, dates, names or formulas. If something is unclear, leave it out.
- Keep every exam-relevant definition, formula and number exactly as in the notes. The humour goes around the facts, never into them.
- Teach in a useful order: a hook first, then the ideas from simple to exam-ready, then a recap.
- The last scene is a recap that repeats the most important points.

SIZE
- Exactly ${scenes} scenes (about ${words} spoken words in total across all narrations).
${subject ? `- The chapter topic is: ${subject}.\n` : ""}
OUTPUT
Reply with JSON only, no markdown fences, in exactly this shape:
{"title": "short lecture title", "scenes": [{"heading": "...", "emoji": "one emoji", "points": ["..."], "narration": "...", "closer": "..."}]}
- heading: at most 6 words, lowercase, punchy.
- emoji: a single emoji that fits the scene.
- points: 1 to 3 short slide bullets, at most 12 words each, taken from the notes. The hook scene may use 0 or 1.
- narration: what the teacher says out loud for this scene, 2 to 5 short sentences. Plain text only: no emoji, no markdown, no bullet symbols. Write it so a text-to-speech voice reads it naturally.
- closer: one short punchy line, at most 8 words, shown at the bottom of the slide.`;
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export function extractJson(text) {
  if (!text) return null;
  let t = String(text).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const a = t.indexOf("{");
  const b = t.lastIndexOf("}");
  if (a === -1 || b <= a) return null;
  try {
    return JSON.parse(t.slice(a, b + 1));
  } catch {
    return null;
  }
}

const clip = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

export function cleanScenes(data) {
  const raw = Array.isArray(data?.scenes) ? data.scenes : [];
  const scenes = raw
    .map((s) => ({
      heading: clip(s?.heading, 80),
      emoji: clip(s?.emoji, 8),
      points: (Array.isArray(s?.points) ? s.points : []).map((p) => clip(p, 160)).filter(Boolean).slice(0, 4),
      narration: clip(s?.narration, 1000),
      closer: clip(s?.closer, 100),
    }))
    .filter((s) => s.narration);
  scenes.forEach((s, i) => {
    if (!s.heading) s.heading = `part ${i + 1}`;
  });
  return { title: clip(data?.title, 100), scenes: scenes.slice(0, 14) };
}

async function callGemini(key, system, parts) {
  const res = await fetch(`${ENDPOINT}${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts }],
      generationConfig: { temperature: 0.9, maxOutputTokens: 8192 },
    }),
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

export default async (req) => {
  if (req.method !== "POST") return json({ error: "send a POST request." }, 405);

  const key = process.env.GEMINI_API_KEY;
  if (!key) return json({ error: "the ai key is missing. add GEMINI_API_KEY in Netlify settings, then redeploy." }, 500);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "could not read the request." }, 400);
  }

  const tone = TONES.has(body.tone) ? body.tone : "roast";
  const language = LANGS.has(body.language) ? body.language : "english";
  const minutes = SCENES_FOR[Number(body.minutes)] ? Number(body.minutes) : 3;
  const level = Math.min(2, Math.max(0, Number(body.level) || 0));
  const subject = clip(body.subject, 120);
  const notes = String(body.notes || "").slice(0, 20000);

  const files = Array.isArray(body.files) ? body.files.slice(0, 8) : [];
  let total = 0;
  const fileParts = [];
  for (const f of files) {
    if (!ALLOWED_MIME.has(f?.mimeType) || typeof f?.data !== "string") continue;
    total += f.data.length;
    fileParts.push({ inlineData: { mimeType: f.mimeType, data: f.data } });
  }
  if (total > 4500000) return json({ error: "your files are too big together. send fewer pages or smaller photos." }, 413);
  if (!notes.trim() && !fileParts.length) return json({ error: "no notes found. paste text or add a file." }, 400);

  const parts = [
    { text: "Here are the student's notes. They may be pasted text below and/or attached files (PDF pages or photos of handwriting)." },
    ...(notes.trim() ? [{ text: "NOTES:\n" + notes }] : []),
    ...fileParts,
  ];
  const system = systemPrompt({ tone, level, minutes, language, subject });

  let lecture = null;
  for (let attempt = 0; attempt < 2 && !lecture; attempt++) {
    let out;
    try {
      out = await callGemini(key, system, parts);
    } catch {
      return json({ error: "could not reach the ai service. try again in a minute." }, 502);
    }
    const { res, data } = out;
    if (!res.ok) {
      if (res.status === 429) return json({ error: "the free ai quota is used up for now. wait a minute and try again." }, 429);
      if (res.status === 404) return json({ error: `the ai model name "${MODEL}" was not found. set GEMINI_MODEL in Netlify to a model listed in Google AI Studio.` }, 502);
      if (res.status === 400 || res.status === 401 || res.status === 403)
        return json({ error: "the ai service refused the request. check that GEMINI_API_KEY is correct and the key is active." }, 502);
      return json({ error: `the ai service had a problem (${res.status}). try again in a minute.` }, 502);
    }
    if (data?.promptFeedback?.blockReason) return json({ error: "the ai service blocked these notes. try different notes." }, 422);
    const text = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
    const cleaned = cleanScenes(extractJson(text));
    if (cleaned.scenes.length >= 2) lecture = cleaned;
  }

  if (!lecture) return json({ error: "the ai writer sent back something unreadable. press the button again." }, 502);
  return json(lecture);
};
