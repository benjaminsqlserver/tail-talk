"use client";

import Image from "next/image";
import { useCallback, useRef, useState } from "react";
import type { Analysis } from "@/lib/analysis";
import samples from "@/data/samples.json";
import { Report } from "./Report";

type Sample = (typeof samples)[number];

const STAGES = [
  "Looking at the whole dog…",
  "Reading ears, eyes and mouth…",
  "Checking the stress ladder…",
  "Writing it up…",
  "Gemini is under load — still trying…",
];

export function Decoder() {
  const [preview, setPreview] = useState<string | null>(null);
  const [credit, setCredit] = useState<Sample | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [dragging, setDragging] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrl = useRef<string | null>(null);
  const lastRequest = useRef<{ body: FormData; previewUrl: string } | null>(null);

  const run = useCallback(async (body: FormData, previewUrl: string) => {
    lastRequest.current = { body, previewUrl };
    setBusy(true);
    setError(null);
    setAnalysis(null);
    setPreview(previewUrl);
    setStage(0);

    // Purely cosmetic: the request is one call, but a single spinner for ~8s
    // feels broken. The stages tell the user what the model is actually doing.
    const ticker = setInterval(
      () => setStage((s) => Math.min(s + 1, STAGES.length - 1)),
      2200,
    );

    try {
      const res = await fetch("/api/analyze", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setAnalysis(data as Analysis);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      clearInterval(ticker);
      setBusy(false);
    }
  }, []);

  const handleFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/")) {
        setError("That file isn't an image.");
        return;
      }
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = URL.createObjectURL(file);

      setCredit(null);
      const body = new FormData();
      body.set("image", file);
      void run(body, objectUrl.current);
    },
    [run],
  );

  const handleSample = useCallback(
    (s: Sample) => {
      setCredit(s);
      const body = new FormData();
      body.set("sample", s.file);
      void run(body, s.file);
    },
    [run],
  );

  return (
    <div className="space-y-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFile(file);
        }}
        className={`rounded-3xl border-2 border-dashed p-6 transition-colors sm:p-8 ${
          dragging
            ? "border-accent bg-[var(--accent-soft)]"
            : "border-line bg-panel/40"
        }`}
      >
        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div>
            <h2 className="text-lg font-semibold">
              Drop a dog photo here, or pick one below
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              JPEG, PNG or WebP, up to 8&nbsp;MB. Photos are sent to Google
              Gemini for analysis and are never stored by this app.
            </p>
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="rounded-xl bg-accent px-5 py-3 font-semibold text-black transition hover:brightness-110 disabled:opacity-50 md:justify-self-end"
          >
            Choose a photo
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
              e.target.value = "";
            }}
          />
        </div>

        <div className="mt-6 border-t border-line pt-5">
          <p className="mb-3 text-xs tracking-wide text-muted uppercase">
            Or try a sample
          </p>
          <div className="flex flex-wrap gap-3">
            {samples.map((s) => (
              <button
                key={s.file}
                type="button"
                onClick={() => handleSample(s)}
                disabled={busy}
                title={`${s.title} — ${s.author}, ${s.license}`}
                className="group relative size-20 overflow-hidden rounded-xl border border-line transition hover:border-accent disabled:opacity-50"
              >
                <Image
                  src={s.file}
                  alt={s.title}
                  fill
                  sizes="80px"
                  className="object-cover transition group-hover:scale-105"
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2603f55] bg-[#e2603f14] p-4 text-sm text-[var(--bad)]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => {
              const r = lastRequest.current;
              if (r) void run(r.body, r.previewUrl);
            }}
            disabled={busy}
            className="rounded-lg border border-[#e2603f55] px-3 py-1.5 font-medium transition hover:bg-[#e2603f22] disabled:opacity-50"
          >
            Try again
          </button>
        </div>
      )}

      {preview && (
        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start">
          <div className="lg:sticky lg:top-6">
            <div className="relative aspect-square overflow-hidden rounded-2xl border border-line bg-panel">
              {/* Uploads are blob: URLs, which next/image cannot optimise. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview}
                alt="The dog being analysed"
                className="size-full object-cover"
              />
            </div>
            {credit && (
              <p className="mt-2 text-[11px] text-muted">
                {credit.title} ·{" "}
                <a
                  href={credit.source}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline decoration-line underline-offset-2 hover:text-ink"
                >
                  {credit.author}, {credit.license}
                </a>
              </p>
            )}
          </div>

          <div>
            {busy ? (
              <div className="rounded-2xl border border-line bg-panel/70 p-10 text-center">
                <div className="sniff text-4xl">🐕‍🦺</div>
                <p className="mt-4 font-medium">{STAGES[stage]}</p>
                <p className="mt-1 text-xs text-muted">
                  Gemini is looking closely — this takes a few seconds.
                </p>
              </div>
            ) : (
              analysis && <Report a={analysis} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
