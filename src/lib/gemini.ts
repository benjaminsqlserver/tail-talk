import { GoogleGenAI } from "@google/genai";
import {
  Analysis,
  BODY_PARTS,
  STRESS_SIGNS,
  SYSTEM_PROMPT,
  USER_PROMPT,
  responseSchema,
} from "./analysis";

/**
 * Env vars set through a dashboard or a shell pipeline routinely arrive with a
 * stray BOM or trailing newline. The key goes straight into an HTTP header, where
 * a BOM throws an opaque "Cannot convert argument to a ByteString" — so scrub it
 * here rather than debugging it again from a 502.
 */
const clean = (v: string | undefined) =>
  v === undefined
    ? undefined
    : (v.codePointAt(0) === 0xfeff ? v.slice(1) : v).trim();

const MODEL = clean(process.env.GEMINI_MODEL) || "gemini-3.7-flash";

let client: GoogleGenAI | null = null;

function getClient() {
  const apiKey = clean(process.env.GEMINI_API_KEY);
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add it to .env.local — get a free key at https://aistudio.google.com/apikey",
    );
  }
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

const clamp = (n: unknown, fallback = 50) =>
  typeof n === "number" && Number.isFinite(n)
    ? Math.max(0, Math.min(100, Math.round(n)))
    : fallback;

/**
 * Gemini honours the schema but not always the "one entry per enum value"
 * instruction, so we normalise both checklists to a fixed length. That keeps the
 * UI stable: the stress ladder always renders all ten rungs, in order.
 */
function normalise(raw: Partial<Analysis>): Analysis {
  const signals = BODY_PARTS.map((part) => {
    const found = raw.signals?.find((s) => s.part === part);
    return {
      part,
      visible: found?.visible ?? false,
      observation: found?.observation ?? "Not assessable in this photo.",
      meaning: found?.meaning ?? "",
    };
  });

  const stressChecks = STRESS_SIGNS.map((sign) => {
    const found = raw.stressChecks?.find((s) => s.sign === sign);
    return {
      sign,
      present: found?.present ?? false,
      note: found?.note ?? "",
    };
  });

  return {
    isDog: raw.isDog ?? false,
    notDogReason: raw.notDogReason ?? "",
    headline: raw.headline ?? "Unclear",
    summary: raw.summary ?? "",
    arousal: clamp(raw.arousal),
    comfort: clamp(raw.comfort),
    approachability: raw.approachability ?? "ask-first",
    emotions: (raw.emotions ?? [])
      .slice(0, 4)
      .map((e) => ({ ...e, confidence: clamp(e.confidence) })),
    signals,
    stressChecks,
    doThis: raw.doThis ?? [],
    avoidThis: raw.avoidThis ?? [],
    caveats: raw.caveats ?? [],
  };
}

export async function analyseDogPhoto(
  imageBase64: string,
  mimeType: string,
): Promise<Analysis> {
  const res = await getClient().models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { data: imageBase64, mimeType } },
          { text: USER_PROMPT },
        ],
      },
    ],
    config: {
      systemInstruction: SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseSchema,
      temperature: 0.4,
    },
  });

  const text = res.text;
  if (!text) throw new Error("Gemini returned an empty response.");

  let parsed: Partial<Analysis>;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Gemini returned malformed JSON.");
  }

  return normalise(parsed);
}

export const modelName = MODEL;
