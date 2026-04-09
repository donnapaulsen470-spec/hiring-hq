import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { Platform } from "@prisma/client";

import { prisma } from "@/lib/db";

const execFileAsync = promisify(execFile);

const MONICA_ACCOUNT = "hiring@example.com";
const SLOT_DURATION_MIN = 30;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export interface InterviewerConfig {
  slug: string;
  name: string;
  calendarEmail: string;
  roleLabel: string;
  stageScope: string[];
  platformScope: Platform;
  workStartHour: number;
  workEndHour: number;
  maxSlotsPerDay: number;
  daysAhead: number;
  leadHours: number;
  sortOrder: number;
  isActive: boolean;
}

const FALLBACK_INTERVIEWERS: Record<string, InterviewerConfig> = {
  zia: {
    slug: "zia",
    name: "HR Team",
    calendarEmail: "zia@example.com",
    roleLabel: "HR",
    stageScope: ["zia_call"],
    platformScope: "both",
    workStartHour: 10,
    workEndHour: 19,
    maxSlotsPerDay: 2,
    daysAhead: 3,
    leadHours: 24,
    sortOrder: 10,
    isActive: true,
  },
  bhanu: {
    slug: "bhanu",
    name: "Bhanu",
    calendarEmail: "bhanu@example.com",
    roleLabel: "Co-founder",
    stageScope: ["founder_call"],
    platformScope: "meta",
    workStartHour: 10,
    workEndHour: 19,
    maxSlotsPerDay: 2,
    daysAhead: 3,
    leadHours: 24,
    sortOrder: 20,
    isActive: true,
  },
  krishna: {
    slug: "krishna",
    name: "Krishna",
    calendarEmail: "krishna@example.com",
    roleLabel: "Co-founder",
    stageScope: ["founder_call"],
    platformScope: "google",
    workStartHour: 10,
    workEndHour: 19,
    maxSlotsPerDay: 2,
    daysAhead: 3,
    leadHours: 24,
    sortOrder: 30,
    isActive: true,
  },
  krishnaSecondCall: {
    slug: "krishna_second_call",
    name: "Krishna",
    calendarEmail: "krishna@example.com",
    roleLabel: "Co-founder",
    stageScope: ["founder_call_2"],
    platformScope: "meta",
    workStartHour: 10,
    workEndHour: 19,
    maxSlotsPerDay: 2,
    daysAhead: 3,
    leadHours: 24,
    sortOrder: 35,
    isActive: true,
  },
  bhanuSecondCall: {
    slug: "bhanu_second_call",
    name: "Bhanu",
    calendarEmail: "bhanu@example.com",
    roleLabel: "Co-founder",
    stageScope: ["founder_call_2"],
    platformScope: "google",
    workStartHour: 10,
    workEndHour: 19,
    maxSlotsPerDay: 2,
    daysAhead: 3,
    leadHours: 24,
    sortOrder: 40,
    isActive: true,
  },
};

interface CalendarEvent {
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
}

export interface CalendarSlot {
  start: string;
  end: string;
  label: string;
}

export interface CreatedEvent {
  id: string;
  htmlLink: string;
  hangoutLink?: string;
  start: string;
  end: string;
  createdOnCalendar: string;
}

interface GogEventResponse {
  id?: string;
  eventId?: string;
  htmlLink?: string;
  hangoutLink?: string;
  conferenceData?: { entryPoints?: Array<{ uri?: string }> };
}

type ExecError = Error & {
  stderr?: string;
  stdout?: string;
};

function parseStageScope(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function toInterviewerConfig(input: {
  slug: string;
  name: string;
  calendarEmail: string;
  roleLabel: string;
  stageScope: string;
  platformScope: Platform;
  workStartHour: number;
  workEndHour: number;
  maxSlotsPerDay: number;
  daysAhead: number;
  leadHours: number;
  sortOrder: number;
  isActive: boolean;
}): InterviewerConfig {
  return {
    slug: input.slug,
    name: input.name,
    calendarEmail: input.calendarEmail,
    roleLabel: input.roleLabel,
    stageScope: parseStageScope(input.stageScope),
    platformScope: input.platformScope,
    workStartHour: input.workStartHour,
    workEndHour: input.workEndHour,
    maxSlotsPerDay: input.maxSlotsPerDay,
    daysAhead: input.daysAhead,
    leadHours: input.leadHours,
    sortOrder: input.sortOrder,
    isActive: input.isActive,
  };
}

function gogEnv() {
  return {
    env: {
      ...process.env,
      GOG_KEYRING_PASSWORD: process.env.GOG_KEYRING_PASSWORD || "ba-gog-2026",
    },
  };
}

function extractErrorText(err: unknown): string {
  const e = err as ExecError;
  const parts = [e?.message, e?.stderr, e?.stdout].filter(Boolean);
  return parts.join("\n");
}

export async function getInterviewerBySlug(slug: string): Promise<InterviewerConfig | null> {
  const row = await prisma.interviewer.findUnique({
    where: { slug },
  });

  if (row && row.isActive) {
    return toInterviewerConfig(row);
  }

  return FALLBACK_INTERVIEWERS[slug] ?? null;
}

export async function listActiveInterviewers(): Promise<InterviewerConfig[]> {
  const rows = await prisma.interviewer.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  if (rows.length > 0) {
    return rows.map(toInterviewerConfig);
  }

  return Object.values(FALLBACK_INTERVIEWERS).sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function getInterviewersForStage(stage: string, platform: Platform | null): Promise<InterviewerConfig[]> {
  const all = await listActiveInterviewers();

  const matched = all.filter((item) => {
    const stageMatch = item.stageScope.includes(stage);
    if (!stageMatch) return false;

    if (item.platformScope === "both" || !platform) return true;
    if (platform === "both") return true;
    return item.platformScope === platform;
  });

  return matched.sort((a, b) => a.sortOrder - b.sortOrder);
}

async function getBusySlots(calendarId: string, daysAhead: number): Promise<CalendarEvent[]> {
  try {
    const from = new Date();
    const { stdout } = await execFileAsync(
      "gog",
      [
        "calendar",
        "events",
        calendarId,
        "--account",
        MONICA_ACCOUNT,
        "--from",
        from.toISOString(),
        "--days",
        String(daysAhead),
        "--max",
        "100",
        "--json",
      ],
      gogEnv(),
    );

    const data = JSON.parse(stdout) as { events?: CalendarEvent[] };
    return data.events || [];
  } catch (err) {
    console.error("[calendar:getBusySlots]", extractErrorText(err));
    throw new Error("Unable to fetch calendar slots right now. Please try again.");
  }
}

export async function findAvailableSlots(
  interviewerSlug: string,
  count?: number,
  daysAhead?: number,
): Promise<CalendarSlot[]> {
  const interviewer = await getInterviewerBySlug(interviewerSlug);
  if (!interviewer) throw new Error(`Unknown interviewer: ${interviewerSlug}`);

  const defaultDaysAhead = Math.max(interviewer.daysAhead, 1);
  const requestedDaysAhead = daysAhead ?? defaultDaysAhead;
  const effectiveDaysAhead = Math.min(Math.max(requestedDaysAhead, defaultDaysAhead), 14);
  const defaultLimit = Math.max(interviewer.maxSlotsPerDay * effectiveDaysAhead, 1);
  const limit = Math.min(Math.max(count ?? defaultLimit, 1), effectiveDaysAhead * interviewer.maxSlotsPerDay);

  const events = await getBusySlots(interviewer.calendarEmail, effectiveDaysAhead);

  const busy: Array<{ start: number; end: number }> = events
    .filter((e) => e.start.dateTime && e.end.dateTime)
    .map((e) => ({
      start: new Date(e.start.dateTime as string).getTime(),
      end: new Date(e.end.dateTime as string).getTime(),
    }))
    .sort((a, b) => a.start - b.start);

  const slots: CalendarSlot[] = [];
  const now = Date.now();
  const minStartMs = now + interviewer.leadHours * 60 * 60 * 1000;
  const slotMs = SLOT_DURATION_MIN * 60 * 1000;

  let businessDaysConsidered = 0;
  const scanWindowDays = Math.max(effectiveDaysAhead + 14, effectiveDaysAhead);

  for (let d = 0; d < scanWindowDays && businessDaysConsidered < effectiveDaysAhead && slots.length < limit; d += 1) {
    const day = new Date(now + d * 86400000);
    const dayOfWeek = day.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue;

    businessDaysConsidered += 1;

    let slotsForDay = 0;

    for (let hour = interviewer.workStartHour; hour < interviewer.workEndHour && slots.length < limit; hour += 1) {
      for (const minute of [0, 30]) {
        if (slots.length >= limit || slotsForDay >= interviewer.maxSlotsPerDay) break;

        const istDate = new Date(day);
        istDate.setHours(hour, minute, 0, 0);
        const utcMs = istDate.getTime() - IST_OFFSET_MS;

        if (utcMs < minStartMs) continue;

        const slotEnd = utcMs + slotMs;
        const conflict = busy.some((b) => utcMs < b.end && slotEnd > b.start);
        if (conflict) continue;

        const startDate = new Date(utcMs);
        const endDate = new Date(slotEnd);

        const istStart = new Date(utcMs + IST_OFFSET_MS);
        const istEnd = new Date(slotEnd + IST_OFFSET_MS);
        const dayLabel = istStart.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
        });
        const timeStart = istStart.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
        const timeEnd = istEnd.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

        slots.push({
          start: startDate.toISOString(),
          end: endDate.toISOString(),
          label: `${dayLabel}, ${timeStart} - ${timeEnd} IST`,
        });

        slotsForDay += 1;
      }

      if (slotsForDay >= interviewer.maxSlotsPerDay) break;
    }
  }

  return slots;
}

async function createEvent(
  calendarId: string,
  summary: string,
  description: string,
  startIso: string,
  endIso: string,
  attendees: string,
): Promise<CreatedEvent> {
  const { stdout } = await execFileAsync(
    "gog",
    [
      "calendar",
      "create",
      calendarId,
      "--account",
      MONICA_ACCOUNT,
      "--summary",
      summary,
      "--from",
      startIso,
      "--to",
      endIso,
      "--attendees",
      attendees,
      "--with-meet",
      "--description",
      description,
      "--send-updates",
      "all",
      "--json",
      "--force",
    ],
    gogEnv(),
  );

  const event = JSON.parse(stdout) as GogEventResponse;
  return {
    id: event.id || event.eventId || "",
    htmlLink: event.htmlLink || "",
    hangoutLink: event.hangoutLink || event.conferenceData?.entryPoints?.[0]?.uri || "",
    start: startIso,
    end: endIso,
    createdOnCalendar: calendarId,
  };
}

export async function bookCall(
  interviewerSlug: string,
  candidateEmail: string,
  candidateName: string,
  startIso: string,
  endIso: string,
  platform: string,
): Promise<CreatedEvent> {
  const interviewer = await getInterviewerBySlug(interviewerSlug);
  if (!interviewer) throw new Error(`Unknown interviewer: ${interviewerSlug}`);

  const summary = `Hiring Call: ${candidateName} (${platform})`;
  const description = `Hiring HQ hiring call.\nCandidate: ${candidateName}\nPlatform: ${platform}\nCandidate email: ${candidateEmail}\nInterviewer: ${interviewer.name} (${interviewer.roleLabel})\n\nScheduled by Monica.`;
  const attendees = `${candidateEmail},${interviewer.calendarEmail}`;

  try {
    return await createEvent(MONICA_ACCOUNT, summary, description, startIso, endIso, attendees);
  } catch (err) {
    console.error("[calendar:bookCall]", extractErrorText(err));
    throw new Error("Unable to schedule this call right now. Please try again.");
  }
}

export async function getGogVersion() {
  const { stdout } = await execFileAsync("gog", ["--version"]);
  return stdout.trim();
}
