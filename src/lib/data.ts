import type { Client, Experience, Session } from "./types";
import { addDays, toISODate, startOfToday } from "./dates";

interface Seed {
  id: string;
  name: string;
  phone: string;
  goal: string;
  experience: Experience;
  equipment: string[];
  trainingDays: number[];
  monthlyPrice: number;
  joinedDaysAgo: number;
  lastReplyDaysAgo: number | null;
  /** Which scheduled sessions were missed, counted back from the most recent (0 = last session). */
  missedFromEnd: number[];
  /** New client with no history yet */
  isNew?: boolean;
}

const SEEDS: Seed[] = [
  {
    id: "sarah-chen",
    name: "Sarah Chen",
    phone: "(555) 010-2481",
    goal: "Build overall strength and confidence in the gym",
    experience: "Beginner",
    equipment: ["Full gym access"],
    trainingDays: [1, 3, 5],
    monthlyPrice: 320,
    joinedDaysAgo: 0,
    lastReplyDaysAgo: 0,
    missedFromEnd: [],
    isNew: true,
  },
  {
    id: "marcus-reed",
    name: "Marcus Reed",
    phone: "(555) 010-3317",
    goal: "Lose 20 lb before summer",
    experience: "Intermediate",
    equipment: ["Dumbbells", "Kettlebell", "Bench"],
    trainingDays: [1, 3, 5],
    monthlyPrice: 360,
    joinedDaysAgo: 140,
    lastReplyDaysAgo: 4,
    missedFromEnd: [0, 1],
  },
  {
    id: "priya-patel",
    name: "Priya Patel",
    phone: "(555) 010-5902",
    goal: "Finish her first half marathon",
    experience: "Intermediate",
    equipment: ["Treadmill", "Resistance bands"],
    trainingDays: [2, 6],
    monthlyPrice: 240,
    joinedDaysAgo: 95,
    lastReplyDaysAgo: 1,
    missedFromEnd: [5],
  },
  {
    id: "daniel-okafor",
    name: "Daniel Okafor",
    phone: "(555) 010-7724",
    goal: "Add 10 lb of lean muscle",
    experience: "Advanced",
    equipment: ["Full gym access"],
    trainingDays: [1, 2, 4, 5],
    monthlyPrice: 480,
    joinedDaysAgo: 310,
    lastReplyDaysAgo: 2,
    missedFromEnd: [],
  },
  {
    id: "emily-novak",
    name: "Emily Novak",
    phone: "(555) 010-1846",
    goal: "Improve mobility and posture",
    experience: "Beginner",
    equipment: ["Resistance bands", "Yoga mat"],
    trainingDays: [2, 4],
    monthlyPrice: 220,
    joinedDaysAgo: 60,
    lastReplyDaysAgo: 5,
    missedFromEnd: [0, 1],
  },
  {
    id: "james-whitfield",
    name: "James Whitfield",
    phone: "(555) 010-6630",
    goal: "Deadlift 500 lb",
    experience: "Advanced",
    equipment: ["Barbell", "Power rack", "Plates"],
    trainingDays: [1, 3, 6],
    monthlyPrice: 400,
    joinedDaysAgo: 420,
    lastReplyDaysAgo: 1,
    missedFromEnd: [7],
  },
  {
    id: "lena-fischer",
    name: "Lena Fischer",
    phone: "(555) 010-4195",
    goal: "Build endurance and tone up",
    experience: "Intermediate",
    equipment: ["Dumbbells", "Bench", "Jump rope"],
    trainingDays: [1, 3, 5],
    monthlyPrice: 340,
    joinedDaysAgo: 180,
    lastReplyDaysAgo: 3,
    missedFromEnd: [4],
  },
  {
    id: "tom-alvarez",
    name: "Tom Alvarez",
    phone: "(555) 010-8053",
    goal: "Stay strong and active at 60",
    experience: "Beginner",
    equipment: ["Bodyweight", "Resistance bands", "Light dumbbells"],
    trainingDays: [2, 5],
    monthlyPrice: 260,
    joinedDaysAgo: 75,
    lastReplyDaysAgo: 2,
    missedFromEnd: [],
  },
];

export const HISTORY_DAYS = 28;

/** Builds the last 4 weeks of scheduled sessions (today excluded) for one client. */
function buildHistory(seed: Seed, today: Date): Session[] {
  if (seed.isNew) return [];
  const sessions: Session[] = [];
  for (let back = HISTORY_DAYS; back >= 1; back--) {
    const day = addDays(today, -back);
    if (seed.trainingDays.includes(day.getDay())) {
      sessions.push({ date: toISODate(day), status: "completed" });
    }
  }
  seed.missedFromEnd.forEach((fromEnd) => {
    const idx = sessions.length - 1 - fromEnd;
    if (idx >= 0) sessions[idx].status = "missed";
  });
  return sessions;
}

export function buildClients(today: Date = startOfToday()): Client[] {
  return SEEDS.map((seed) => ({
    id: seed.id,
    name: seed.name,
    phone: seed.phone,
    goal: seed.goal,
    experience: seed.experience,
    equipment: seed.equipment,
    sessionsPerWeek: seed.trainingDays.length,
    trainingDays: seed.trainingDays,
    monthlyPrice: seed.monthlyPrice,
    joinedDate: toISODate(addDays(today, -seed.joinedDaysAgo)),
    lastReplyDate:
      seed.lastReplyDaysAgo === null
        ? null
        : toISODate(addDays(today, -seed.lastReplyDaysAgo)),
    sessions: buildHistory(seed, today),
  }));
}
