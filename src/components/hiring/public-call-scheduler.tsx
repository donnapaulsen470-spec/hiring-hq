"use client";

import { useEffect, useState } from "react";

import { trackEvent } from "@/lib/meta-pixel";

const DEFAULT_WINDOW_DAYS = 3;
const MAX_WINDOW_DAYS = 14;

type Slot = {
  start: string;
  end: string;
  label: string;
  interviewerSlug: string;
  interviewerName: string;
};

type InterviewerSlots = {
  key: string;
  name: string;
  role: string;
  slots: Slot[];
};

type ScheduleData = {
  candidate: {
    firstName: string;
    lastName: string;
    email: string;
    roleTitle: string;
    stage: string;
  };
  interviewers: InterviewerSlots[];
  windowDays: number;
  canExpandMore: boolean;
};

type SelectedSlot = {
  interviewer: string;
  interviewerName: string;
  start: string;
  end: string;
  label: string;
};

export function PublicCallScheduler({ token }: { token: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState<ScheduleData | null>(null);
  const [selected, setSelected] = useState<SelectedSlot | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [booking, setBooking] = useState(false);
  const [success, setSuccess] = useState<{ interviewer: string; meetLink: string } | null>(null);
  const [windowDays, setWindowDays] = useState(DEFAULT_WINDOW_DAYS);
  const [isExpanding, setIsExpanding] = useState(false);

  async function loadSlots(requestedWindowDays: number, expanding = false) {
    if (expanding) {
      setIsExpanding(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const params = new URLSearchParams({
        token,
        daysAheadOverride: String(requestedWindowDays),
      });

      const res = await fetch(`/api/public-call?${params.toString()}`);
      const payload = await res.json();

      if (!res.ok) {
        setError(payload.error || "Unable to load slots.");
        return;
      }

      setData(payload);
      setWindowDays(payload?.windowDays || requestedWindowDays);
      setInviteEmail((prev) => prev.trim() || payload?.candidate?.email || "");

      setSelected((prev) => {
        if (!prev) return null;
        const stillAvailable = payload?.interviewers?.some((interviewer: InterviewerSlots) =>
          interviewer.slots.some(
            (slot) =>
              slot.interviewerSlug === prev.interviewer && slot.start === prev.start && slot.end === prev.end,
          ),
        );
        return stillAvailable ? prev : null;
      });
    } catch {
      setError("Unable to load slots.");
    } finally {
      if (expanding) {
        setIsExpanding(false);
      } else {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    void loadSlots(DEFAULT_WINDOW_DAYS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function onExpandSlots() {
    if (isExpanding || !data?.canExpandMore) {
      return;
    }

    const nextWindowDays = Math.min(windowDays + 3, MAX_WINDOW_DAYS);
    await loadSlots(nextWindowDays, true);
  }

  async function onBookSlot() {
    if (!selected) return;
    if (!inviteEmail.trim()) {
      setError("Please enter your email address.");
      return;
    }

    setBooking(true);
    setError("");
    try {
      const res = await fetch("/api/public-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          interviewer: selected.interviewer,
          slotStart: selected.start,
          slotEnd: selected.end,
          inviteEmail: inviteEmail.trim(),
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error || "Booking failed. Please try another slot.");
        return;
      }

      setSuccess({
        interviewer: payload?.event?.interviewer || selected.interviewerName,
        meetLink: payload?.event?.meetLink || "",
      });

      trackEvent(
        "Schedule",
        {
          source: "hiring_call_booking",
          interviewer: payload?.event?.interviewer || selected.interviewerName,
          stage: data?.candidate?.stage || "",
        },
        { dedupeKey: `schedule:${token}:${selected.start}` },
      );
    } catch {
      setError("Booking failed. Please try again.");
    } finally {
      setBooking(false);
    }
  }

  if (loading) {
    return (
      <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
        <p className="text-sm text-slate-600">Loading available slots...</p>
      </section>
    );
  }

  if (error && !data) {
    return (
      <section className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        {error}
      </section>
    );
  }

  if (!data) {
    return null;
  }

  if (success) {
    return (
      <section className="rounded-xl border border-green-200 bg-green-50 p-5">
        <h2 className="text-lg font-semibold text-green-800">Call scheduled</h2>
        <p className="mt-2 text-sm text-green-700">
          Invite sent to <strong>{inviteEmail}</strong> for {success.interviewer}. Please check your inbox.
        </p>
        {success.meetLink ? (
          <a
            href={success.meetLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-block text-sm font-semibold text-green-800 underline"
          >
            Open Google Meet Link
          </a>
        ) : null}
      </section>
    );
  }

  const totalSlots = data.interviewers.reduce((sum, interviewer) => sum + interviewer.slots.length, 0);

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
        <h1 className="text-xl font-semibold text-[#0f172a]">Schedule Your Call</h1>
        <p className="mt-1 text-sm text-slate-600">
          Candidate: {data.candidate.firstName} {data.candidate.lastName}
        </p>
        <p className="text-sm text-slate-600">Role: {data.candidate.roleTitle}</p>
        <p className="mt-2 text-xs text-slate-500">Select a slot first. Then confirm the email for invite delivery.</p>
      </section>

      {data.interviewers.map((interviewer) => (
        <section key={interviewer.key} className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 className="text-base font-semibold text-[#0f172a] sm:text-lg">Schedule Call with {interviewer.name}</h2>
            <span className="text-xs text-slate-500">{interviewer.role}</span>
          </div>
          <p className="mt-1 text-sm text-slate-600">Pick a slot. Invite will be sent from Monica calendar automatically.</p>

          {interviewer.slots.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No slots available in the next {windowDays} days.</p>
          ) : (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {interviewer.slots.map((slot) => {
                const isSelected =
                  selected?.interviewer === slot.interviewerSlug && selected?.start === slot.start && selected?.end === slot.end;
                return (
                  <button
                    key={`${interviewer.key}-${slot.interviewerSlug}-${slot.start}`}
                    type="button"
                    onClick={() =>
                      setSelected({
                        interviewer: slot.interviewerSlug,
                        interviewerName: slot.interviewerName,
                        start: slot.start,
                        end: slot.end,
                        label: slot.label,
                      })
                    }
                    className={`rounded-lg border px-4 py-3 text-left text-sm font-medium transition ${
                      isSelected
                        ? "border-[#004AAD] bg-[#004AAD] text-white"
                        : "border-[#c8d9f3] text-[#004AAD] hover:border-[#004AAD] hover:bg-[#f5f9ff]"
                    }`}
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ))}

      <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-700">
            Showing next <strong>{windowDays} days</strong> of available slots.
          </p>

          {data.canExpandMore ? (
            <button
              type="button"
              onClick={() => void onExpandSlots()}
              disabled={isExpanding}
              className="w-full rounded-md border border-[#004AAD] px-4 py-3 text-sm font-semibold text-[#004AAD] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {isExpanding ? "Loading more slots..." : "Show more slots (+3 days)"}
            </button>
          ) : null}
        </div>

        {!data.canExpandMore && totalSlots === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No additional slots available in the next 14 days.</p>
        ) : null}
      </section>

      <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Confirm Slot and Invite Email</h3>
        {selected ? (
          <>
            <p className="mt-2 text-sm text-slate-700">
              Selected: <strong>{selected.interviewerName}</strong> on <strong>{selected.label}</strong>
            </p>

            <label className="mt-3 block text-xs font-medium uppercase tracking-wide text-slate-600">Email for calendar invite</label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(event) => setInviteEmail(event.target.value)}
              placeholder="Enter your email"
              className="mt-1 h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm"
            />

            <button
              type="button"
              onClick={() => void onBookSlot()}
              disabled={booking}
              className="mt-3 w-full rounded-md bg-[#004AAD] px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {booking ? "Booking..." : "Confirm Booking"}
            </button>
          </>
        ) : (
          <p className="mt-2 text-sm text-slate-600">Please select one slot above to continue.</p>
        )}

        {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
      </section>
    </div>
  );
}
