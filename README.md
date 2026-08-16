# 🐕 Tail Talk

**Read the half of the conversation your dog is already having with you.**

Upload a photo of a dog and Gemini walks the whole body — ears, eyes, mouth, tail, posture, weight, hackles — then checks every rung of the canine *ladder of aggression* and tells you what to do next.

**🔗 Live demo: [tail-talk-rosy.vercel.app](https://tail-talk-rosy.vercel.app)**

Built for the [DEV Weekend Challenge: Dog Days Edition](https://dev.to/challenges/weekend-2026-08-13) · **Best use of Google AI**

---

## Why this exists

Dogs warn us for a long time before they growl. A lip lick, a yawn out of context, a turned head, a flash of white in the eye — these are the quiet rungs of a ladder that ends in a bite. The tragedy of most dog bites is that the dog *did* ask for space, repeatedly, and nobody in the room could read it.

Tail Talk is a reading aid for that vocabulary. It is not a breed identifier and not a cuteness scorer — it is a structured, evidence-first body-language report.

## What makes it more than a chat wrapper

The interesting engineering here is in refusing to let the model free-associate.

**1. The output schema is the product.** Gemini is bound to a strict `responseSchema` that forces it to commit to:

- a per-body-part reading, with an explicit `visible: false` when a part is out of frame
- all ten rungs of the stress ladder, each marked present or absent
- independent confidences per emotion, plus the *specific visual evidence* behind each
- honest caveats

Free-form prose lets a model sound confident about a tail it cannot see. A schema with a `visible` flag on every body part makes hedging structurally impossible to hide — the UI dims what the model admitted it couldn't assess.

**2. Checklists are normalised server-side.** The model honours the schema but not always the "one entry per enum value" instruction, so `normalise()` in `src/lib/gemini.ts` rebuilds both checklists against the canonical enum order. The stress ladder always renders all ten rungs, in the same order, whatever comes back.

**3. The prompt encodes real domain traps.** The system instruction tells the model to watch for breed confounders — curled tails, cropped or naturally erect ears, heavy jowls, brachycephalic faces, thick coats — that mimic signals they do not mean. It also explicitly permits "this dog is happy" as an answer, because a model rewarded for insight will otherwise manufacture stress.

**4. It says what it can't know.** Every report ends with what a single frozen frame cannot tell you. Body language is a moving signal; a photo is one sample of it.

## Stack

| | |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack) + TypeScript |
| Model | Google Gemini (`gemini-3.7-flash`) via `@google/genai` |
| Styling | Tailwind CSS v4 |
| Hosting | Vercel |

The API key never reaches the browser — analysis runs in a Node route handler at `/api/analyze`. Uploaded photos are held in memory for the length of one request and never written to disk.

## Run it locally

```bash
git clone <this-repo>
cd tail-talk
npm install

cp .env.example .env.local   # then paste your key from aistudio.google.com/apikey

npm run dev
```

Open http://localhost:3000. There are five sample photos built in, so you can see a full report without uploading anything.

## Project layout

```
src/
  lib/analysis.ts        Response schema, domain enums, system prompt
  lib/gemini.ts          Gemini client + server-side normalisation
  app/api/analyze/       Route handler: upload validation → Gemini → JSON
  components/Decoder.tsx Upload, drag-drop, samples, progressive loading
  components/Report.tsx  The report rendering
  data/samples.json      Sample photos + attribution
```

## Credits & limits

Sample photographs come from Wikimedia Commons under their respective licences; attribution is shown in the app on hover and beneath each analysed sample.

**Tail Talk is educational, not veterinary or behavioural advice.** If a dog in your life seems distressed, fearful, or is showing aggression, please talk to a qualified trainer or veterinary behaviourist. No web app is a substitute for a professional watching the dog move.
