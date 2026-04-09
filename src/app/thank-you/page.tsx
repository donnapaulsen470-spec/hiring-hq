import Link from "next/link";
import { cookies } from "next/headers";

import { MetaTrackOnLoad } from "@/components/analytics/meta-track-on-load";
import { HiringFaq } from "@/components/public/hiring-faq";
import { HiringProcessSteps } from "@/components/public/hiring-process-steps";
import { BRAND } from "@/lib/constants";
import {
  PUBLIC_STATUS_TOKEN_COOKIE,
  getPublicStatusLinkFromToken,
} from "@/lib/public-status";

export default async function ThankYouPage() {
  const cookieStore = await cookies();
  const statusToken = cookieStore.get(PUBLIC_STATUS_TOKEN_COOKIE)?.value?.trim() ?? "";
  const statusLink = statusToken ? getPublicStatusLinkFromToken(statusToken) : "";

  return (
    <main className="min-h-screen bg-[#f4f8ff] px-4 py-8">
      <MetaTrackOnLoad eventName="Lead" dedupeKey="lead:thank-you" params={{ source: "hiring_application" }} />

      <div className="mx-auto max-w-5xl space-y-4">
        <div className="rounded-2xl border border-[#d7e5f8] bg-white p-5 text-center shadow-sm sm:p-8">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Hiring HQ Hiring HQ</p>
          <h1 className="mt-3 text-2xl font-semibold text-[#0f172a] sm:text-3xl">Thank you for applying.</h1>
          <p className="mt-4 text-sm text-slate-600">
            We have received your application. Monica will review your profile and the team will update you on the next step.
          </p>
          <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/"
              className="inline-flex h-11 w-full items-center justify-center rounded-md px-5 text-sm font-semibold !text-white sm:w-auto"
              style={{ background: BRAND.primary, color: "#ffffff" }}
            >
              Back to Careers
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-[#d7e5f8] bg-white p-5 shadow-sm sm:p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Public status</p>
          <h2 className="mt-2 text-xl font-semibold text-[#0f172a]">Track your application status</h2>
          <p className="mt-2 text-sm text-slate-600">
            Use this link to see your current stage, next step, and any blocker that is still pending.
          </p>
          {statusLink ? (
            <div className="mt-4">
              <Link
                href={`/status/${statusToken}`}
                className="inline-flex h-11 w-full items-center justify-center rounded-md px-5 text-sm font-semibold !text-white sm:w-auto"
                style={{ background: BRAND.primary, color: "#ffffff" }}
              >
                Open status page
              </Link>
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">We will also send your status link by email.</p>
          )}
        </div>

        <HiringProcessSteps />
        <HiringFaq />
      </div>
    </main>
  );
}
