import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { bookCall, findAvailableSlots, getInterviewerBySlug } from "@/lib/calendar";
import { prisma } from "@/lib/db";
import { queueEmail } from "@/lib/email-queue";
import { assertSameOrigin } from "@/lib/request-security";

export const dynamic = "force-dynamic";

function isUniqueConstraintError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

// GET /api/calendar?interviewer=zia -- get available slots
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const interviewerKey = req.nextUrl.searchParams.get("interviewer") || "zia";
  const interviewer = await getInterviewerBySlug(interviewerKey);
  if (!interviewer) {
    return NextResponse.json({ error: "Unknown interviewer" }, { status: 400 });
  }

  try {
    const slots = await findAvailableSlots(interviewer.slug);
    return NextResponse.json({
      slots,
      interviewer: { name: interviewer.name, role: interviewer.roleLabel, slug: interviewer.slug },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch calendar";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// POST /api/calendar -- book a slot
export async function POST(req: NextRequest) {
  const originError = assertSameOrigin(req);
  if (originError) {
    return originError;
  }

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { candidateId, slotStart, slotEnd, interviewer: interviewerKey = "zia", templateKey } = body;

  if (!candidateId || !slotStart || !slotEnd) {
    return NextResponse.json({ error: "Missing candidateId, slotStart, or slotEnd" }, { status: 400 });
  }

  const interviewer = await getInterviewerBySlug(String(interviewerKey));
  if (!interviewer) {
    return NextResponse.json({ error: "Unknown interviewer" }, { status: 400 });
  }

  const candidate = await prisma.candidate.findUnique({ where: { id: candidateId } });
  if (!candidate || candidate.deletedAt) return NextResponse.json({ error: "Candidate not found" }, { status: 404 });

  if (candidate.stage === "zia_call" && candidate.ziaCallScheduledAt) {
    return NextResponse.json({ error: "Introduction call is already scheduled" }, { status: 400 });
  }
  if (candidate.stage === "founder_call" && candidate.founderCallScheduledAt) {
    return NextResponse.json({ error: "Founder call is already scheduled" }, { status: 400 });
  }
  if (candidate.stage === "founder_call_2" && candidate.founderCall2ScheduledAt) {
    return NextResponse.json({ error: "Second founder call is already scheduled" }, { status: 400 });
  }

  const platformLabel = candidate.platform === "meta" ? "Meta Ads" : candidate.platform === "google" ? "Google Ads" : "Meta & Google Ads";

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
        candidateId,
        candidateEmail: candidate.email,
        stage: candidate.stage,
      },
    });
    reservationId = reservation.id;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json({ error: "Selected slot is no longer available" }, { status: 409 });
    }
    throw error;
  }

  try {
    const event = await bookCall(
      interviewer.slug,
      candidate.email,
      `${candidate.firstName} ${candidate.lastName}`,
      slotStartDate.toISOString(),
      slotEndDate.toISOString(),
      platformLabel,
    );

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
    }

    await prisma.$transaction(async (tx) => {
      if (Object.keys(updateData).length > 0) {
        await tx.candidate.update({ where: { id: candidateId }, data: updateData });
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
          candidateId,
          fromStage: candidate.stage,
          toStage: candidate.stage,
          changedBy: "monica",
          reason: `${interviewer.name} call booked: ${new Date(slotStart).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`,
        },
      });
    });

    const slotLabel = new Date(slotStart).toLocaleString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    });

    const emailTemplate =
      templateKey ||
      (candidate.stage === "zia_call"
        ? "zia_call_invite"
        : candidate.stage === "founder_call_2"
          ? "founder_call_2_invite"
          : "founder_call_invite");
    try {
      await queueEmail(emailTemplate, candidateId, {
        ziaCallLink: event.hangoutLink || event.htmlLink,
        ziaCallDate: `${slotLabel} IST`,
        ziaName: interviewer.name,
        interviewerName: interviewer.name,
        interviewerRole: interviewer.roleLabel,
        meetLink: event.hangoutLink || event.htmlLink,
        callDate: `${slotLabel} IST`,
      });
    } catch {
      // ignore optional template mismatch
    }

    return NextResponse.json({
      ok: true,
      event: {
        meetLink: event.hangoutLink,
        calendarLink: event.htmlLink,
        start: slotStart,
        end: slotEnd,
        interviewer: interviewer.name,
      },
    });
  } catch (err) {
    await prisma.bookedSlot.update({
      where: { id: reservationId },
      data: {
        status: "released",
        releasedAt: new Date(),
        releaseReason: err instanceof Error ? err.message : "calendar_create_failed",
      },
    });

    const msg = err instanceof Error ? err.message : "Failed to book call";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
