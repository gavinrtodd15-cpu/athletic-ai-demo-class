import { NextResponse } from "next/server";
import { coachFromRequest } from "@/lib/supabase";
import { MAX_REFERENCE_CHARS, MAX_UPLOAD_BYTES, tidyText } from "@/lib/references";

export const runtime = "nodejs";

/** Turns an uploaded PDF or Word file into plain text so it can be saved as a reference program. */
export async function POST(request: Request) {
  const coach = await coachFromRequest(request);
  if (!coach) return NextResponse.json({ error: "Log in to upload programs." }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file was sent." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "That file is over 4 MB. Try a smaller file or paste the text in." }, { status: 413 });
  }

  const name = file.name.toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text = "";
  try {
    if (name.endsWith(".pdf")) {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes);
      const result = await extractText(pdf, { mergePages: false });
      text = (result.text as string[]).join("\n\n");
    } else if (name.endsWith(".docx")) {
      const mammoth = (await import("mammoth")).default;
      const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
      text = result.value;
    } else {
      return NextResponse.json({ error: "Upload a PDF, Word (.docx), or text file." }, { status: 415 });
    }
  } catch {
    return NextResponse.json({ error: "We couldn't open that file. Try saving it again, or paste the text in." }, { status: 422 });
  }

  text = tidyText(text);
  if (text.length < 20) {
    return NextResponse.json(
      { error: "We couldn't find any text in that file. If it's a scan or photo, paste the program in instead." },
      { status: 422 },
    );
  }
  return NextResponse.json({ text: text.slice(0, MAX_REFERENCE_CHARS), truncated: text.length > MAX_REFERENCE_CHARS });
}
