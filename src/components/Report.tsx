import type { Analysis, Approachability, BodyPart } from "@/lib/analysis";
import { Meter } from "./Meter";

const APPROACH_STYLE: Record<
  Approachability,
  { label: string; fg: string; bg: string; border: string }
> = {
  "safe-to-approach": {
    label: "Safe to approach",
    fg: "var(--good)",
    bg: "#6fbf7318",
    border: "#6fbf7355",
  },
  "ask-first": {
    label: "Ask the owner first",
    fg: "var(--warn)",
    bg: "#e8b73a18",
    border: "#e8b73a55",
  },
  "give-space": {
    label: "Give this dog space",
    fg: "var(--bad)",
    bg: "#e2603f18",
    border: "#e2603f55",
  },
  "do-not-approach": {
    label: "Do not approach",
    fg: "var(--bad)",
    bg: "#e2603f28",
    border: "#e2603f88",
  },
};

const PART_ICON: Record<BodyPart, string> = {
  ears: "👂",
  eyes: "👁️",
  mouth: "👅",
  tail: "🦴",
  posture: "🐕",
  weight: "⚖️",
  hackles: "🪮",
  other: "✨",
};

function Card({
  title,
  hint,
  children,
  className = "",
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-line bg-panel/70 p-5 backdrop-blur ${className}`}
    >
      <div className="mb-4">
        <h2 className="text-sm font-semibold tracking-wide text-ink uppercase">
          {title}
        </h2>
        {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export function Report({ a }: { a: Analysis }) {
  if (!a.isDog) {
    return (
      <div className="rise rounded-2xl border border-line bg-panel/70 p-8 text-center">
        <div className="text-4xl">🤔</div>
        <h2 className="mt-3 text-lg font-semibold">No dog in that one</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          {a.notDogReason || "Try a photo with a dog clearly in frame."}
        </p>
      </div>
    );
  }

  const approach = APPROACH_STYLE[a.approachability];
  const flagged = a.stressChecks.filter((s) => s.present);

  return (
    <div className="rise space-y-4">
      <section className="rounded-2xl border border-line bg-panel/70 p-6 backdrop-blur">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="text-2xl font-semibold tracking-tight text-balance">
            {a.headline}
          </h2>
          <span
            className="rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap"
            style={{
              color: approach.fg,
              background: approach.bg,
              borderColor: approach.border,
            }}
          >
            {approach.label}
          </span>
        </div>
        <p className="mt-3 leading-relaxed text-pretty text-muted">
          {a.summary}
        </p>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <Meter
            label="Arousal"
            value={a.arousal}
            lowLabel="Sleepy"
            highLabel="Wired"
            tone="accent"
          />
          <Meter
            label="Comfort"
            value={a.comfort}
            lowLabel="Distressed"
            highLabel="At ease"
            tone="comfort"
          />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          title="Most likely feelings"
          hint="Read independently — these are not shares of one total."
        >
          <ul className="space-y-4">
            {a.emotions.map((e) => (
              <li key={e.name}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium capitalize">{e.name}</span>
                  <span className="font-mono text-xs text-muted tabular-nums">
                    {e.confidence}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-panel-2">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-700 ease-out"
                    style={{ width: `${e.confidence}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-muted">{e.evidence}</p>
              </li>
            ))}
          </ul>
        </Card>

        <Card
          title="Stress ladder"
          hint="The escalating signals dogs use to ask for space. Most bites happen when the quiet rungs get missed."
        >
          <p className="mb-3 text-xs text-muted">
            {flagged.length === 0 ? (
              <span className="text-[var(--good)]">
                None of the ten signals are visible here.
              </span>
            ) : (
              <span className="text-[var(--warn)]">
                {flagged.length} of 10 signals visible.
              </span>
            )}
          </p>
          <ul className="grid gap-1.5">
            {a.stressChecks.map((s) => (
              <li
                key={s.sign}
                className={`flex items-start gap-2.5 rounded-lg px-2.5 py-1.5 text-sm ${
                  s.present ? "bg-[#e8b73a12]" : ""
                }`}
              >
                <span
                  aria-hidden
                  className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full text-[10px] ${
                    s.present
                      ? "bg-[var(--warn)] text-black"
                      : "border border-line text-transparent"
                  }`}
                >
                  ✓
                </span>
                <span className="min-w-0">
                  <span
                    className={s.present ? "text-ink" : "text-muted/70"}
                  >
                    {s.sign}
                  </span>
                  {s.present && s.note && (
                    <span className="block text-xs text-muted">{s.note}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card
        title="Signal by signal"
        hint="What each part of the body is saying — and what could not be seen."
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {a.signals.map((s) => (
            <div
              key={s.part}
              className={`rounded-xl border border-line bg-panel-2/60 p-3.5 ${
                s.visible ? "" : "opacity-45"
              }`}
            >
              <div className="flex items-center gap-2">
                <span aria-hidden>{PART_ICON[s.part]}</span>
                <span className="text-sm font-medium capitalize">{s.part}</span>
                {!s.visible && (
                  <span className="ml-auto text-[10px] tracking-wide text-muted uppercase">
                    not visible
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm text-ink/90">{s.observation}</p>
              {s.meaning && (
                <p className="mt-1.5 text-xs text-muted">{s.meaning}</p>
              )}
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Try this">
          <ul className="space-y-2.5">
            {a.doThis.map((d) => (
              <li key={d} className="flex gap-2.5 text-sm">
                <span aria-hidden className="text-[var(--good)]">
                  ✓
                </span>
                <span className="text-ink/90">{d}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Avoid right now">
          <ul className="space-y-2.5">
            {a.avoidThis.map((d) => (
              <li key={d} className="flex gap-2.5 text-sm">
                <span aria-hidden className="text-[var(--bad)]">
                  ✕
                </span>
                <span className="text-ink/90">{d}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card
        title="What this read can't tell you"
        hint="A photo is one frozen frame of a moving signal."
      >
        <ul className="space-y-2 text-sm text-muted">
          {a.caveats.map((c) => (
            <li key={c} className="flex gap-2.5">
              <span aria-hidden>•</span>
              <span>{c}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
