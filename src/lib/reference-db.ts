"use client";

import { useEffect, useState } from "react";
import { accessToken, useAuth } from "@/lib/auth";
import { supabase } from "./supabase";
import { MAX_REFERENCE_CHARS, tidyText, titleFromFilename, type ReferenceProgram } from "./references";

/** The coach's past programs, newest first. Row-level security limits it to their own. */
export async function listReferences(): Promise<ReferenceProgram[]> {
  const { data, error } = await supabase()
    .from("ai_reference_programs")
    .select("id, title, notes, content, source_filename, created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function saveReference(input: {
  title: string;
  notes?: string;
  content: string;
  source_filename?: string | null;
}): Promise<ReferenceProgram> {
  const content = tidyText(input.content).slice(0, MAX_REFERENCE_CHARS);
  const { data, error } = await supabase()
    .from("ai_reference_programs")
    .insert({
      title: input.title.trim().slice(0, 200) || "Untitled program",
      notes: (input.notes ?? "").trim().slice(0, 1000),
      content,
      source_filename: input.source_filename ?? null,
    })
    .select("id, title, notes, content, source_filename, created_at")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateReference(id: string, patch: { title: string; notes: string }): Promise<void> {
  const { error } = await supabase()
    .from("ai_reference_programs")
    .update({ title: patch.title.trim().slice(0, 200) || "Untitled program", notes: patch.notes.trim().slice(0, 1000) })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteReference(id: string): Promise<void> {
  const { error } = await supabase().from("ai_reference_programs").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

const TEXT_TYPES = [".txt", ".md", ".csv", ".text"];

/** Reads a file into plain text. Text files are read here; PDF and Word files go to the server. */
export async function fileToReference(file: File): Promise<{ title: string; content: string; truncated: boolean }> {
  const name = file.name.toLowerCase();
  const title = titleFromFilename(file.name);
  if (TEXT_TYPES.some((ext) => name.endsWith(ext))) {
    const text = tidyText(await file.text());
    if (text.length < 20) throw new Error("This file looks empty.");
    return { title, content: text.slice(0, MAX_REFERENCE_CHARS), truncated: text.length > MAX_REFERENCE_CHARS };
  }
  if (name.endsWith(".doc")) throw new Error("Old .doc files can't be read. Save it as .docx or PDF and try again.");
  if (!name.endsWith(".pdf") && !name.endsWith(".docx")) throw new Error("Upload a PDF, Word (.docx), or text file.");

  const token = await accessToken().catch(() => null);
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/extract-text", {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body,
    signal: AbortSignal.timeout(60_000),
  });
  const data = (await res.json().catch(() => ({}))) as { text?: string; truncated?: boolean; error?: string };
  if (!res.ok || !data.text) throw new Error(data.error ?? `Upload failed (${res.status}).`);
  return { title, content: data.text, truncated: !!data.truncated };
}

/** How many past programs the signed-in coach has saved; null in the demo or while loading. */
export function useReferenceCount(enabled: boolean): number | null {
  const { user } = useAuth();
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled || !user) return setCount(null);
    let live = true;
    supabase()
      .from("ai_reference_programs")
      .select("id", { count: "exact", head: true })
      .then(({ count: n, error }) => live && setCount(error ? null : (n ?? 0)));
    return () => {
      live = false;
    };
  }, [enabled, user]);
  return count;
}
