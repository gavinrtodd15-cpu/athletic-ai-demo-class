/** Shared limits and helpers for the programs a coach has already written. */

export interface ReferenceProgram {
  id: string;
  title: string;
  notes: string;
  content: string;
  source_filename: string | null;
  created_at: string;
}

/** Matches the database check on ai_reference_programs.content. */
export const MAX_REFERENCE_CHARS = 60_000;
/** Vercel caps request bodies at 4.5 MB. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/** How much of the coach's past programs goes to Claude per draft (about 25k tokens). */
export const REFERENCE_BUDGET_CHARS = 100_000;

export function tidyText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function titleFromFilename(name: string): string {
  return name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 200) || "Untitled program";
}

/** Newest first, whole programs only, until the budget is used. Always includes at least one (trimmed). */
export function pickReferences<T extends { content: string }>(refs: T[], budget = REFERENCE_BUDGET_CHARS): T[] {
  const picked: T[] = [];
  let used = 0;
  for (const r of refs) {
    if (used + r.content.length > budget) {
      if (picked.length === 0) picked.push({ ...r, content: r.content.slice(0, budget) });
      break;
    }
    picked.push(r);
    used += r.content.length;
  }
  return picked;
}
