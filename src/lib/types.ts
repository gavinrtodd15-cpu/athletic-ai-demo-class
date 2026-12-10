export type Experience = "Beginner" | "Intermediate" | "Advanced";

export type SessionStatus = "completed" | "missed";

export interface Session {
  date: string; // ISO date, yyyy-mm-dd
  status: SessionStatus;
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  goal: string;
  experience: Experience;
  equipment: string[];
  sessionsPerWeek: number;
  /** Training days, 0 = Sunday ... 6 = Saturday */
  trainingDays: number[];
  monthlyPrice: number;
  joinedDate: string;
  /** Real accounts: missed sessions are only counted from this date on. */
  trackFrom?: string;
  /** Last time the client replied to a message from the coach */
  lastReplyDate: string | null;
  /** Set when an at-risk client replies and books back in; clears the risk flag. */
  rebookedOn?: string | null;
  sessions: Session[];
}
