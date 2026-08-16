import { Type } from "@google/genai";

/**
 * The body-language read we ask Gemini to produce.
 *
 * The shape is deliberately opinionated: instead of free-form prose we force the
 * model to commit to per-body-part observations and a stress-signal checklist,
 * so the UI can show *why* it reached a conclusion rather than just asserting one.
 */

export const BODY_PARTS = [
  "ears",
  "eyes",
  "mouth",
  "tail",
  "posture",
  "weight",
  "hackles",
  "other",
] as const;
export type BodyPart = (typeof BODY_PARTS)[number];

export const APPROACHABILITY = [
  "safe-to-approach",
  "ask-first",
  "give-space",
  "do-not-approach",
] as const;
export type Approachability = (typeof APPROACHABILITY)[number];

/**
 * Signals from the canine "ladder of aggression" (Kendal Shepherd) — the escalating
 * sequence dogs use to ask for space. Most bites happen because the low rungs get
 * missed, so we check every rung explicitly rather than letting the model volunteer
 * only the dramatic ones.
 */
export const STRESS_SIGNS = [
  "lip licking",
  "yawning",
  "turning head away",
  "whale eye (whites showing)",
  "lifted paw",
  "tucked tail",
  "stiff / frozen body",
  "lowered body",
  "ears pinned back",
  "showing teeth",
] as const;
export type StressSign = (typeof STRESS_SIGNS)[number];

export interface Signal {
  part: BodyPart;
  visible: boolean;
  observation: string;
  meaning: string;
}

export interface EmotionReading {
  name: string;
  confidence: number;
  evidence: string;
}

export interface StressCheck {
  sign: StressSign;
  present: boolean;
  note: string;
}

export interface Analysis {
  isDog: boolean;
  notDogReason: string;
  headline: string;
  summary: string;
  arousal: number;
  comfort: number;
  approachability: Approachability;
  emotions: EmotionReading[];
  signals: Signal[];
  stressChecks: StressCheck[];
  doThis: string[];
  avoidThis: string[];
  caveats: string[];
}

const str = (description: string) => ({ type: Type.STRING, description });

export const responseSchema = {
  type: Type.OBJECT,
  properties: {
    isDog: {
      type: Type.BOOLEAN,
      description: "True only if a dog is clearly visible in the image.",
    },
    notDogReason: str(
      "If isDog is false, one short sentence explaining what you saw instead. Empty string otherwise.",
    ),
    headline: str(
      "A 2-5 word plain-language label for the dog's current state, e.g. 'Relaxed and friendly' or 'Uneasy, asking for space'.",
    ),
    summary: str(
      "Two or three sentences describing what the dog's body is communicating, written for a caring owner with no training background. No jargon without explaining it.",
    ),
    arousal: {
      type: Type.INTEGER,
      description:
        "0-100 energy/activation level. 0 = deeply asleep, 50 = calm but awake, 100 = frantic or explosive.",
    },
    comfort: {
      type: Type.INTEGER,
      description:
        "0-100 emotional comfort. 0 = acutely distressed or fearful, 100 = completely at ease.",
    },
    approachability: {
      type: Type.STRING,
      enum: [...APPROACHABILITY],
      description:
        "How a stranger should behave around this dog right now, based only on what is visible.",
    },
    emotions: {
      type: Type.ARRAY,
      description:
        "The two to four most likely emotional states, strongest first. Confidences are independent, not a distribution.",
      items: {
        type: Type.OBJECT,
        properties: {
          name: str(
            "Single emotion word or short phrase, e.g. 'playful', 'wary', 'over-threshold'.",
          ),
          confidence: {
            type: Type.INTEGER,
            description: "0-100 confidence for this specific emotion.",
          },
          evidence: str(
            "The visual detail that supports this reading, e.g. 'loose open mouth with relaxed tongue'.",
          ),
        },
        required: ["name", "confidence", "evidence"],
      },
    },
    signals: {
      type: Type.ARRAY,
      description:
        "One entry for each body part in the enum. If a part is not visible in the photo, set visible to false and say so honestly rather than guessing.",
      items: {
        type: Type.OBJECT,
        properties: {
          part: { type: Type.STRING, enum: [...BODY_PARTS] },
          visible: {
            type: Type.BOOLEAN,
            description: "Whether this body part can actually be assessed.",
          },
          observation: str(
            "What is literally visible, e.g. 'ears held forward and slightly apart'. If not visible, say which part of the frame is missing.",
          ),
          meaning: str(
            "What that observation typically communicates in canine body language. Empty string if not visible.",
          ),
        },
        required: ["part", "visible", "observation", "meaning"],
      },
    },
    stressChecks: {
      type: Type.ARRAY,
      description:
        "One entry for every sign in the enum, in the given order. These are the rungs of the ladder of aggression.",
      items: {
        type: Type.OBJECT,
        properties: {
          sign: { type: Type.STRING, enum: [...STRESS_SIGNS] },
          present: {
            type: Type.BOOLEAN,
            description:
              "True only if you can actually see this sign. Do not infer it from mood.",
          },
          note: str(
            "Short justification when present is true; empty string when false.",
          ),
        },
        required: ["sign", "present", "note"],
      },
    },
    doThis: {
      type: Type.ARRAY,
      description:
        "Two to four concrete actions that would help this dog right now.",
      items: { type: Type.STRING },
    },
    avoidThis: {
      type: Type.ARRAY,
      description:
        "Two to four things a person should not do with this dog right now.",
      items: { type: Type.STRING },
    },
    caveats: {
      type: Type.ARRAY,
      description:
        "One to three honest limits on this reading — occlusion, a single frozen frame, breed features that mimic signals (e.g. naturally pinned ears), missing context.",
      items: { type: Type.STRING },
    },
  },
  required: [
    "isDog",
    "notDogReason",
    "headline",
    "summary",
    "arousal",
    "comfort",
    "approachability",
    "emotions",
    "signals",
    "stressChecks",
    "doThis",
    "avoidThis",
    "caveats",
  ],
};

export const SYSTEM_PROMPT = `You are an experienced, careful canine behaviour observer helping ordinary dog owners read their dog's body language from a photograph.

How to work:
- Describe only what is actually visible in this single frame. Never invent a wagging tail, a growl, or a behaviour you cannot see.
- A photograph is one frozen moment. Body language is a moving signal, so stay measured and flag uncertainty in the caveats rather than overclaiming.
- Watch for breed confounders: curled tails, cropped or naturally erect ears, heavy jowls, brachycephalic faces and thick coats can imitate signals they do not mean. Call this out when relevant.
- A relaxed, happy dog is a perfectly valid answer. Do not manufacture stress to seem insightful.
- Wagging is not the same as friendly. Judge tail height, stiffness and the whole body together.
- Your guidance is educational, not veterinary or behavioural diagnosis. If the dog looks distressed, injured or genuinely dangerous, say so plainly and recommend a qualified professional in the caveats.
- Write for a worried owner: warm, direct, concrete. No hedging filler, no lecturing.`;

export const USER_PROMPT = `Read this dog's body language and fill in the structured report.

Work through every body part in the signals list and every sign in the stress checklist, marking honestly what you can and cannot see. Then give the owner practical, specific guidance for this exact moment.`;
