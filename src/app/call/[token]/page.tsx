import Link from "next/link";

import { PublicCallScheduler } from "@/components/hiring/public-call-scheduler";
import { HiringFaq } from "@/components/public/hiring-faq";
import { HiringProcessSteps } from "@/components/public/hiring-process-steps";
import { verifyCallScheduleToken } from "@/lib/call-schedule-link";
import { CONTACT_EMAIL } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function CandidateCallPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const validToken = await verifyCallScheduleToken(token);

  return (
    <main className="min-h-screen bg-[#f4f8ff] px-4 py-8">
      <div className="mx-auto max-w-5xl space-y-4">
        {!validToken ? (
          <section className="rounded-xl border border-red-200 bg-red-50 p-5">
            <h1 className="text-xl font-semibold text-red-700">Invalid or expired link</h1>
            <p className="mt-2 text-sm text-red-700">
              This call scheduling link is not valid anymore. Please contact the hiring team for a fresh link.
            </p>
            <p className="mt-3 text-sm">
              <Link href={`mailto:${CONTACT_EMAIL}`} className="text-[#004AAD] underline">
                {CONTACT_EMAIL}
              </Link>
            </p>
          </section>
        ) : (
          <>
            <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
              <p className="text-sm text-slate-600">
                We show available slots for the next 3 days first. Use <strong>Show more slots</strong> to expand availability up to 14 days.
              </p>
            </section>
            <PublicCallScheduler token={token} />
          </>
        )}

        <HiringProcessSteps />
        <HiringFaq />
      </div>
    </main>
  );
}
