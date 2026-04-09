import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

import { verifyCallScheduleToken } from "@/lib/call-schedule-link";
import { bookCall, findAvailableSlots, getInterviewersForStage, type InterviewerConfig } from "@/lib/calendar";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin, rateLimitResponse } from "@/lib/request-security";

export const dynamic = "force-dynamic";

const MAX_PUBLIC_WINDOW_DAYS = 14;

type PublicSlot = {
  start: string;
  end: string;
  label: string;
  interviewerSlug: string;
  interviewerName: string;
};

type PublicInterviewerBlock = {
  key: string;
  name: string;
  role: string;
  slots: PublicSlot[];
};

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function platformLabel(platform: string | null) {
  if (platform === "meta") return "Meta Ads";
  if (platform === "google") return "Google Ads";
  if (platform === "amazon") return "Amazon Ads";
  if (platform === "quick_commerce") return "Quick Commerce";
  return "Meta and Google Ads";
}

function parseRequestedWindowDays(rawValue: string | null, minDays: number) {
  if (!rawValue) {
    return minDays;
  }

  const parsed = Number.parseInt(rawValue, 10);
  if (Number.isNaN(parsed)) {
    throw new Error("Invalid daysAheadOverride value.");
  }

  return Math.min(Math.max(parsed, minDays), MAX_PUBLIC_WINDOW_DAYS);
}

function computeLookupWindowDays(slotStartIso: string, minDays: number) {
  const slotStartMs = Date.parse(slotStartIso);
  if (Number.isNaN(slotStartMs)) {
    return minDays;
  }

  const diffDays = Math.ceil((slotStartMs - Date.now()) / 86400000) + 1;
  return Math.min(Math.max(diffDays, minDays), MAX_PUBLIC_WINDOW_DAYS);
}

async function resolveTokenContext(token: string) {
  const payload = await verifyCallScheduleToken(token);
  if (!payload) {
    throw new Error("Invalid or expired scheduling link.");
  }

  const candidate = await prisma.candidate.findUnique({
    where: { id: payload.candidateId },
    include: {
      role: {
        select: {
          title: true,
        },
      },
    },
  });

  if (!candidate || candidate.deletedAt) {
    throw new Error("Candidate not found.");
  }

  if (candidate.stage !== payload.stage) {
    throw new Error("This scheduling link is no longer active.");
  }

  let allowedInterviewers = await getInterviewersForStage(candidate.stage, candidate.platform);

  if (candidate.stage === "technical_review" && candidate.technicalReviewerSlug) {
    const assigned = allowedInterviewers.filter((item) => item.slug === candidate.technicalReviewerSlug);
    if (assigned.length > 0) {
      allowedInterviewers = assigned;
    }
  }

  if (allowedInterviewers.length === 0) {
    throw new Error("Scheduling is not available at this stage.");
  }

  const combinedFounderSlots =
    (candidate.stage === "founder_call" || candidate.stage === "founder_call_2") &&
    candidate.platform === "both" &&
    allowedInterviewers.length > 1;

  return { candidate, allowedInterviewers, combinedFounderSlots };
}

async function buildInterviewerBlocks(
  allowedInterviewers: InterviewerConfig[],
  combinedFounderSlots: boolean,
  daysAheadOverride?: number,
): Promise<PublicInterviewerBlock[]> {
  const slotEntries = await Promise.all(
    allowedInterviewers.map(async (interviewer) => {
      const slots = await findAvailableSlots(interviewer.slug, undefined, daysAheadOverride);
      return { interviewer, slots };
    }),
  );

  if (combinedFounderSlots && allowedInterviewers.length > 1) {
    const mergedSlots: PublicSlot[] = slotEntries
      .flatMap(({ interviewer, slots }) =>
        slots.map((slot) => ({
          ...slot,
          label: `${slot.label} (${interviewer.name})`,
          interviewerSlug: interviewer.slug,
          interviewerName: interviewer.name,
        })),
      )
      .sort((a, b) => a.start.localeCompare(b.start));

    return [
      {
        key: "founder_panel",
        name: "Founder Panel",
        role: "Co-founder",
        slots: mergedSlots,
      },
    ];
  }

  return slotEntries.map(({ interviewer, slots }) => ({
    key: interviewer.slug,
    name: interviewer.name,
    role: interviewer.roleLabel,
    slots: slots.map((slot) => ({
      ...slot,
      interviewerSlug: interviewer.slug,
      interviewerName: interviewer.name,
    })),
  }));
}

function createSlotLabel(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function isUniqueConstraintError(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === "P2002";
  }

  return false;
}

export async function GET(req: NextRequest) {
  const limit = checkRateLimit(req, "public-call", { limit: 10 });
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec);
  }

  const token = req.nextUrl.searchParams.get("token")?.trim() || "";
  if (!token) {
    return NextResponse.json({ error: "Missing token." }, { status: 400 });
  }

  try {
    const { candidate, allowedInterviewers, combinedFounderSlots } = await resolveTokenContext(token);

    const minWindowDays = Math.max(
      1,
      Math.min(...allowedInterviewers.map((interviewer) => Math.max(interviewer.daysAhead, 1))),
    );
    const requestedWindowDays = parseRequestedWindowDays(req.nextUrl.searchParams.get("daysAheadOverride"), minWindowDays);

    const slotsByInterviewer = await buildInterviewerBlocks(
      allowedInterviewers,
      combinedFounderSlots,
      requestedWindowDays,
    );

    return NextResponse.json({
      candidate: {
        firstName: candidate.firstName,
        lastName: candidate.lastName,
        email: candidate.email,
        roleTitle: candidate.role?.title ?? "Hiring HQ Hiring Role",
        stage: candidate.stage,
      },
      interviewers: slotsByInterviewer,
      windowDays: requestedWindowDays,
      canExpandMore: requestedWindowDays < MAX_PUBLIC_WINDOW_DAYS,
    });
  } catch (error) {
    console.error("[public-call:get]", error);
    return NextResponse.json(
      { error: "Unable to load scheduling slots." },
      { status: 400 },
    );
  }
}

export async function POST(req: NextRequest) {
  const originError = assertSameOrigin(req);
  if (originError) {
    return originError;
  }

  const limit = checkRateLimit(req, "public-call", { limit: 10 });
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec);
  }

  const body = await req.json().catch(() => null);
  const token = String(body?.token ?? "").trim();
  const interviewerSlug = String(body?.interviewer ?? "").trim();
  const slotStart = String(body?.slotStart ?? "").trim();
  const slotEnd = String(body?.slotEnd ?? "").trim();
  const inviteEmail = String(body?.inviteEmail ?? "").trim().toLowerCase();

  if (!token || !interviewerSlug || !slotStart || !slotEnd || !inviteEmail) {
    return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
  }

  if (!isValidEmail(inviteEmail)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  try {
    const { candidate, allowedInterviewers } = await resolveTokenContext(token);

    const interviewer = allowedInterviewers.find((item) => item.slug === interviewerSlug);
    if (!interviewer) {
      return NextResponse.json({ error: "Invalid interviewer for this stage." }, { status: 400 });
    }

    if (candidate.stage === "zia_call" && candidate.ziaCallScheduledAt) {
      return NextResponse.json({ error: "Introduction call is already scheduled." }, { status: 400 });
    }
    if (candidate.stage === "founder_call" && candidate.founderCallScheduledAt) {
      return NextResponse.json({ error: "Founder call is already scheduled." }, { status: 400 });
    }
    if (candidate.stage === "founder_call_2" && candidate.founderCall2ScheduledAt) {
      return NextResponse.json({ error: "Second founder call is already scheduled." }, { status: 400 });
    }
    if (candidate.stage === "technical_review" && candidate.technicalReviewScheduledAt) {
      return NextResponse.json({ error: "Technical review call is already scheduled." }, { status: 400 });
    }

    const lookupWindowDays = computeLookupWindowDays(slotStart, Math.max(interviewer.daysAhead, 1));
    const slots = await findAvailableSlots(interviewer.slug, undefined, lookupWindowDays);
    const slotExists = slots.some((slot) => slot.start === slotStart && slot.end === slotEnd);
    if (!slotExists) {
      return NextResponse.json({ error: "Selected slot is no longer available. Please choose another slot." }, { status: 409 });
    }

    const slotStartDate = new Date(slotStart);
    const slotEndDate = new Date(slotEnd);

    let reservationId = "";

    try {
      const reservation = await prisma.bookedSlot.create({
        data: {
          interviewerSlug: interviewer.slug,
          slotStart: slotStartDate,
          slotEnd: slotEndDate,
          status: "reserved",
          candidateId: candidate.id,
          candidateEmail: inviteEmail,
          stage: candidate.stage,
        },
      });
      reservationId = reservation.id;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return NextResponse.json({ error: "Selected slot is no longer available. Please choose another slot." }, { status: 409 });
      }
      throw error;
    }

    const fullName = `${candidate.firstName} ${candidate.lastName}`.trim();

    try {
      const event = await bookCall(
        interviewer.slug,
        inviteEmail,
        fullName,
        slotStartDate.toISOString(),
        slotEndDate.toISOString(),
        platformLabel(candidate.platform),
      );

      const slotLabel = createSlotLabel(slotStartDate.toISOString());

      await prisma.$transaction(async (tx) => {
        const updateData: Record<string, unknown> = {};

        if (candidate.stage === "zia_call") {
          updateData.ziaCallScheduledAt = slotStartDate;
          updateData.ziaCallLink = event.hangoutLink || event.htmlLink;
        } else if (candidate.stage === "founder_call") {
          updateData.founderCallScheduledAt = slotStartDate;
          updateData.founderCallLink = event.hangoutLink || event.htmlLink;
        } else if (candidate.stage === "founder_call_2") {
          updateData.founderCall2ScheduledAt = slotStartDate;
          updateData.founderCall2Link = event.hangoutLink || event.htmlLink;
        } else if (candidate.stage === "technical_review") {
          updateData.technicalReviewScheduledAt = slotStartDate;
          updateData.technicalReviewLink = event.hangoutLink || event.htmlLink;
        }

        if (Object.keys(updateData).length > 0) {
          await tx.candidate.update({
            where: { id: candidate.id },
            data: updateData,
          });
        }

        await tx.bookedSlot.update({
          where: { id: reservationId },
          data: {
            status: "confirmed",
            confirmedAt: new Date(),
            eventId: event.id || null,
            eventLink: event.hangoutLink || event.htmlLink,
          },
        });

        await tx.stageHistory.create({
          data: {
            candidateId: candidate.id,
            fromStage: candidate.stage,
            toStage: candidate.stage,
            changedBy: "candidate",
            reason: `${interviewer.name} call booked by candidate (${inviteEmail}) for ${slotLabel} IST`,
          },
        });
      });

      return NextResponse.json({
        ok: true,
        event: {
          meetLink: event.hangoutLink || event.htmlLink,
          calendarLink: event.htmlLink,
          interviewer: interviewer.name,
        },
      });
    } catch (error) {
      await prisma.bookedSlot.update({
        where: { id: reservationId },
        data: {
          status: "released",
          releasedAt: new Date(),
          releaseReason: error instanceof Error ? error.message : "calendar_create_failed",
        },
      });
      throw error;
    }
  } catch (error) {
    console.error("[public-call:post]", error);
    return NextResponse.json(
      { error: "Unable to book this slot right now." },
      { status: 400 },
    );
  }
}
