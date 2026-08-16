import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { ModelBusyError, analyseDogPhoto } from "@/lib/gemini";
import samples from "@/data/samples.json";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status });

export async function POST(req: Request) {
  let base64: string;
  let mimeType: string;

  try {
    const form = await req.formData();
    const sample = form.get("sample");

    if (typeof sample === "string" && sample) {
      // Guard against path traversal: only files listed in the manifest are readable.
      const known = samples.find((s) => s.file === sample);
      if (!known) return fail("Unknown sample image.", 400);

      const abs = path.join(process.cwd(), "public", known.file);
      base64 = (await readFile(abs)).toString("base64");
      mimeType = "image/jpeg";
    } else {
      const file = form.get("image");
      if (!(file instanceof File)) return fail("No image was uploaded.", 400);
      if (!ALLOWED.includes(file.type)) {
        return fail("Please upload a JPEG, PNG or WebP image.", 415);
      }
      if (file.size > MAX_BYTES) {
        return fail("That image is larger than 8 MB.", 413);
      }
      base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
      mimeType = file.type;
    }
  } catch {
    return fail("Could not read the uploaded image.", 400);
  }

  try {
    const analysis = await analyseDogPhoto(base64, mimeType);
    return NextResponse.json(analysis);
  } catch (err) {
    // Congestion is temporary and worth retrying, so say so plainly instead of
    // implying the photo was the problem.
    if (err instanceof ModelBusyError) return fail(err.message, 503);

    const message = err instanceof Error ? err.message : "Unknown error.";
    // Surface the missing-key case verbatim; it is the one error the user can fix.
    if (message.includes("GEMINI_API_KEY")) return fail(message, 500);
    console.error("[analyze]", message);
    return fail("Gemini could not analyse that photo. Please try again.", 502);
  }
}
