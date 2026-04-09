"use client";

import { useEffect, useState } from "react";

type Slot = { start: string; end: string; label: string };

interface Props {
  candidateId: string;
  candidateName: string;
  interviewerKey: string; // zia, bhanu, krishna
  title?: string;
}

export function CallScheduler({ candidateId, candidateName, interviewerKey, title }: Props) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [interviewerInfo, setInterviewerInfo] = useState<{ name: string; role: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; meetLink?: string; interviewer?: string; error?: string } | null>(null);

  useEffect(() => {
    fetch(`/api/calendar?interviewer=${interviewerKey}`)
      .then((r) => r.json())
      .then((data) => {
        setSlots(data.slots || []);
        setInterviewerInfo(data.interviewer || null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [interviewerKey]);

  async function bookSlot(slot: Slot) {
    setBooking(slot.start);
    setResult(null);
    try {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId,
          slotStart: slot.start,
          slotEnd: slot.end,
          interviewer: interviewerKey,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setResult({ ok: true, meetLink: data.event?.meetLink, interviewer: data.event?.interviewer });
      } else {
        setResult({ ok: false, error: data.error || "Booking failed" });
      }
    } catch {
      setResult({ ok: false, error: "Network error" });
    } finally {
      setBooking(null);
    }
  }

  const displayName = interviewerInfo?.name || interviewerKey;
  const displayRole = interviewerInfo?.role || "";
  const heading = title || `Schedule Call with ${displayName}`;

  if (result?.ok) {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-5">
        <h3 className="text-sm font-semibold text-green-800">Call Booked</h3>
        <p className="mt-2 text-sm text-green-700">
          Call with {result.interviewer || displayName} scheduled for {candidateName}. Calendar invite + Google Meet link sent.
        </p>
        {result.meetLink ? (
          <a href={result.meetLink} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-green-800 underline">
            Meet Link
          </a>
        ) : null}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#d7e5f8] bg-white p-5">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-[#0f172a]">{heading}</h3>
        {displayRole ? <span className="text-[10px] text-slate-400">{displayRole}</span> : null}
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Pick a slot on {displayName}&apos;s calendar. Google Meet invite sent automatically.
      </p>

      {loading ? (
        <p className="mt-3 text-xs text-slate-500">Loading availability...</p>
      ) : slots.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">No available slots in the next 7 days.</p>
      ) : (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {slots.map((slot) => (
            <button
              key={slot.start}
              onClick={() => bookSlot(slot)}
              disabled={booking !== null}
              className="rounded-lg border border-[#c8d9f3] px-3 py-2.5 text-left text-xs font-medium text-[#004AAD] transition hover:bg-[#f5f9ff] hover:border-[#004AAD] disabled:opacity-50"
            >
              {booking === slot.start ? "Booking..." : slot.label}
            </button>
          ))}
        </div>
      )}

      {result?.error ? (
        <p className="mt-2 text-xs text-red-600">{result.error}</p>
      ) : null}
    </div>
  );
}
