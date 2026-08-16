import { Decoder } from "@/components/Decoder";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8 sm:py-14">
      <header className="mb-10">
        <p className="text-xs font-semibold tracking-[0.2em] text-accent uppercase">
          Tail Talk
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
          Your dog is talking. This reads the part you can&rsquo;t hear.
        </h1>
        <p className="mt-4 max-w-2xl leading-relaxed text-pretty text-muted">
          Dogs warn us long before they growl — a lip lick, a turned head, a
          flash of white in the eye. Most people miss those signals, and that is
          how most bites happen. Upload a photo and Gemini walks the whole body,
          part by part, then checks every rung of the ladder of aggression and
          tells you what to do next.
        </p>
      </header>

      <Decoder />

      <footer className="mt-16 border-t border-line pt-6 text-xs leading-relaxed text-muted">
        <p>
          <strong className="text-ink/80">Not veterinary advice.</strong> Tail
          Talk is an educational tool built for the DEV Weekend Challenge: Dog
          Days Edition. A single photograph cannot replace a qualified trainer or
          behaviourist — if your dog seems distressed, fearful or aggressive,
          please speak to one.
        </p>
        <p className="mt-3">
          Built with Next.js and Google Gemini. Sample photos from Wikimedia
          Commons under their respective licences — hover a thumbnail for
          attribution.
        </p>
      </footer>
    </main>
  );
}
