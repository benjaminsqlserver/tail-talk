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

/**
 * Gemini returns 503 UNAVAILABLE when a model is congested, and it happens often
 * enough on the free tier to break a live demo. Retry the preferred model, then
 * fall through to alternates — they answer the same schema, so a fallback costs
 * nothing but a little latency.
 */
const MODEL_CHAIN = [
  ...new Set([MODEL, "gemini-3.6-flash", "gemini-3-flash-preview"]),
];
const ATTEMPTS_PER_MODEL = 2;
const BACKOFF_MS = 700;

/** Vercel kills the function at 60s; leave room to return a real error first. */
const TIME_BUDGET_MS = 45_000;

/** Raised when every model in the chain is congested. The route maps this to a 503. */
export class ModelBusyError extends Error {
  constructor() {
    super("Gemini is busy right now. Please try again in a moment.");
    this.name = "ModelBusyError";
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The SDK stringifies the upstream error into `message`; dig the status back out. */
function statusOf(err: unknown): number {
  if (typeof err === "object" && err !== null && "status" in err) {
    const s = (err as { status: unknown }).status;
    if (typeof s === "number") return s;
  }
  const m = err instanceof Error ? err.message.match(/"code":\s*(\d+)/) : null;
  return m ? Number(m[1]) : 0;
}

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
  const deadline = Date.now() + TIME_BUDGET_MS;
  let lastStatus = 0;

  for (const model of MODEL_CHAIN) {
    for (let attempt = 0; attempt < ATTEMPTS_PER_MODEL; attempt++) {
      if (Date.now() > deadline) throw new ModelBusyError();

      try {
        const res = await getClient().models.generateContent({
          model,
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

        return normalise(JSON.parse(text) as Partial<Analysis>);
      } catch (err) {
        if (err instanceof SyntaxError) {
          throw new Error("Gemini returned malformed JSON.");
        }

        const status = statusOf(err);
        lastStatus = status;

        // 4xx other than rate-limiting means this request will never succeed —
        // a bad key or an unusable image. Fail fast rather than burning the budget.
        if (status >= 400 && status < 500 && status !== 429) throw err;

        // Congestion. Back off briefly, then retry; after the last attempt on this
        // model the loop moves on to the next one in the chain.
        if (attempt < ATTEMPTS_PER_MODEL - 1) {
          await sleep(BACKOFF_MS * (attempt + 1));
        }
      }
    }
  }

  console.error(`[gemini] all models exhausted, last status ${lastStatus}`);
  throw new ModelBusyError();
}

export const modelName = MODEL;
