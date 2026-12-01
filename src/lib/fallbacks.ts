import type { Exercise, ProgramContent, ProgramDay, ProgramRequest } from "./program";
import type { CheckInRequest } from "./health";

/**
 * Pre-written responses used when the Claude API is slow, offline, or not
 * configured, so the booth demo never stalls. Pure functions, safe to run on
 * the server or in the browser.
 */

type Kind = "gym" | "dumbbell" | "barbell" | "bands" | "bodyweight";

const POOLS: Record<Kind, { lower: string[]; upper: string[]; core: string[] }> = {
  gym: {
    lower: ["Goblet squat", "Romanian deadlift", "Leg press", "Walking lunge", "Hip thrust"],
    upper: ["Dumbbell bench press", "Seated cable row", "Lat pulldown", "Seated dumbbell shoulder press", "Cable face pull"],
    core: ["Plank", "Dead bug", "Pallof press"],
  },
  barbell: {
    lower: ["Back squat", "Deadlift", "Romanian deadlift", "Front squat", "Barbell hip thrust"],
    upper: ["Bench press", "Barbell row", "Overhead press", "Pull-up", "Close-grip bench press"],
    core: ["Plank", "Hanging knee raise", "Ab wheel rollout"],
  },
  dumbbell: {
    lower: ["Goblet squat", "Dumbbell Romanian deadlift", "Reverse lunge", "Step-up", "Kettlebell swing"],
    upper: ["Dumbbell bench press", "One-arm dumbbell row", "Dumbbell shoulder press", "Push-up", "Dumbbell curl"],
    core: ["Plank", "Dead bug", "Side plank"],
  },
  bands: {
    lower: ["Band-resisted squat", "Glute bridge", "Band lateral walk", "Split squat", "Band good morning"],
    upper: ["Band row", "Push-up", "Band chest press", "Band pull-apart", "Band overhead press"],
    core: ["Bird dog", "Dead bug", "Side plank"],
  },
  bodyweight: {
    lower: ["Bodyweight squat", "Glute bridge", "Reverse lunge", "Step-up", "Wall sit"],
    upper: ["Incline push-up", "Inverted row", "Pike push-up", "Push-up", "Plank shoulder tap"],
    core: ["Plank", "Bird dog", "Dead bug"],
  },
};

function equipmentKind(equipment: string): Kind {
  const e = equipment.toLowerCase();
  if (e.includes("full gym")) return "gym";
  if (e.includes("barbell") || e.includes("rack")) return "barbell";
  if (e.includes("dumbbell") || e.includes("kettlebell")) return "dumbbell";
  if (e.includes("band")) return "bands";
  return "bodyweight";
}

const HEALTH_PATTERN =
  /\b(pain\w*|injur\w*|hurt\w*|surger\w*|doctor|physio\w*|pregnan\w*|postpartum|medication\w*|diabet\w*|heart|blood pressure|asthma|arthritis|rehab\w*|sciatica|concussion|knee\w*|shoulder\w*|back (?:pain|issue\w*|problem\w*|tight\w*))\b/gi;

function healthFlagsFor(req: ProgramRequest): string[] {
  const text = `${req.goal} ${req.notes}`;
  const hits = [...new Set((text.match(HEALTH_PATTERN) ?? []).map((h) => h.toLowerCase()))];
  if (hits.length === 0) return [];
  return [
    `The goal or notes mention something health-related (${hits.join(", ")}). Review this with ${req.name.split(" ")[0]} before approving, and check with a medical professional if needed.`,
  ];
}

const DAY_PLANS = [
  { label: "Lower body", pick: ["lower", "lower", "upper", "lower", "core"] },
  { label: "Upper body", pick: ["upper", "upper", "lower", "upper", "core"] },
  { label: "Full body", pick: ["lower", "upper", "lower", "upper", "core"] },
] as const;

function buildDay(kind: Kind, dayIdx: number, week: number, level: string): ProgramDay {
  const plan = DAY_PLANS[dayIdx % DAY_PLANS.length];
  const pool = POOLS[kind];
  const used = { lower: dayIdx, upper: dayIdx, core: dayIdx };
  const advanced = level === "Advanced";
  const beginner = level === "Beginner";
  const baseSets = beginner ? 2 : 3;
  const sets = Math.min(baseSets + (week >= 2 ? 1 : 0) + (advanced && week >= 3 ? 1 : 0), 5);
  const reps = ["12", "10", "8", "8"][week - 1];

  const exercises: Exercise[] = plan.pick.map((slot, i) => {
    const list = pool[slot];
    const name = list[used[slot]++ % list.length];
    if (slot === "core") {
      return { name, sets: baseSets + (week >= 3 ? 1 : 0), reps: `${20 + week * 10} sec`, notes: "Steady breathing" };
    }
    return {
      name,
      sets: i === 0 ? sets : Math.max(2, sets - 1),
      reps,
      notes:
        i === 0
          ? week === 1
            ? "Learn the movement, leave 3 reps in reserve"
            : "Add a little load from last week"
          : "",
    };
  });
  return { label: `Day ${dayIdx + 1}: ${plan.label}`, exercises };
}

export function fallbackProgram(req: ProgramRequest): ProgramContent {
  const kind = equipmentKind(req.equipment);
  const days = Math.max(1, Math.min(6, Math.round(req.sessionsPerWeek)));
  const focus = [
    "Learn the main movements at a comfortable load.",
    "Add one set to the main lifts and keep form crisp.",
    "Drop reps slightly and add load to the main lifts.",
    "Hold the heavier loads and add a core set to finish strong.",
  ];
  return {
    summary: `A ${days}-day-a-week plan for ${req.name.split(" ")[0]} (goal: ${req.goal.charAt(0).toLowerCase() + req.goal.slice(1)}). Volume rises in week 2, then load climbs in weeks 3 and 4.`,
    weeks: [1, 2, 3, 4].map((week) => ({
      week,
      focus: focus[week - 1],
      days: Array.from({ length: days }, (_, d) => buildDay(kind, d, week, req.experience)),
    })),
    healthFlags: healthFlagsFor(req),
  };
}

const CHECKIN_TEMPLATES = [
  (n: string) =>
    `Hey ${n}, missed you this week! Life gets busy, no stress at all. Want to grab a time Thursday or Saturday to get back on track? I'll save you a spot.`,
  (n: string) =>
    `Hey ${n}! Haven't seen you in a bit and wanted to check in. Totally get it if things got hectic. Want me to find a time this week that works better for you?`,
  (n: string) =>
    `${n}, you were making real progress and I'd hate to lose that momentum. No pressure. Want to reschedule for later this week? Just tell me a day.`,
];

const CHECKUP_TEMPLATE = (n: string) =>
  `${n}, noticed you missed a couple days. Everything alright? No pressure, just checking in. Want me to hold your Thursday spot?`;

export function fallbackCheckIn(req: CheckInRequest): string {
  if (req.style === "checkup") return CHECKUP_TEMPLATE(req.firstName);
  const idx = [...req.firstName].reduce((n, ch) => n + ch.charCodeAt(0), 0) % CHECKIN_TEMPLATES.length;
  return CHECKIN_TEMPLATES[idx](req.firstName);
}
