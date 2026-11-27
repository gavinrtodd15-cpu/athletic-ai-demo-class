import { z } from "zod";
import type { Client } from "./types";
import { formatDays } from "./dates";

/** Shape Claude must return for a 4-week program. Shared by the API route and the UI. */
export const ExerciseSchema = z.object({
  name: z.string(),
  sets: z.number().describe("Number of sets, a whole number"),
  reps: z.string().describe('Reps or duration, e.g. "8-10", "12", "30 sec"'),
  notes: z.string().describe("Short coaching cue or load guidance; empty string if none"),
});

export const DaySchema = z.object({
  label: z.string().describe('e.g. "Day 1: Lower body"'),
  exercises: z.array(ExerciseSchema),
});

export const WeekSchema = z.object({
  week: z.number().describe("Week number, 1 to 4"),
  focus: z.string().describe("One line on how this week progresses from the last"),
  days: z.array(DaySchema),
});

export const ProgramSchema = z.object({
  summary: z.string().describe("Two sentences for the trainer on the program's approach"),
  weeks: z.array(WeekSchema).describe("Exactly 4 weeks"),
  healthFlags: z
    .array(z.string())
    .describe(
      "Anything health-, medical-, or injury-related the trainer should review personally. Empty if none.",
    ),
});

export type Exercise = z.infer<typeof ExerciseSchema>;
export type ProgramDay = z.infer<typeof DaySchema>;
export type ProgramWeek = z.infer<typeof WeekSchema>;
export type ProgramContent = z.infer<typeof ProgramSchema>;

export type ProgramStatus = "draft" | "approved";

export interface Program extends ProgramContent {
  clientId: string;
  status: ProgramStatus;
  createdAt: string;
  approvedAt: string | null;
  /** Whether Claude wrote this or a saved example was used. */
  source?: "claude" | "fallback";
  notice?: string;
}

/** What the trainer confirms in the form before building. */
export interface ProgramRequest {
  name: string;
  goal: string;
  experience: string;
  sessionsPerWeek: number;
  trainingDays: string;
  equipment: string;
  notes: string;
}

export function programRequestFor(c: Client): ProgramRequest {
  return {
    name: c.name,
    goal: c.goal,
    experience: c.experience,
    sessionsPerWeek: c.sessionsPerWeek,
    trainingDays: formatDays(c.trainingDays),
    equipment: c.equipment.join(", "),
    notes: "",
  };
}
