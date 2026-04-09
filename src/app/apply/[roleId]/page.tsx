import Link from "next/link";

import { MetaTrackOnLoad } from "@/components/analytics/meta-track-on-load";
import { ApplicationForm } from "@/components/hiring/application-form";
import { HiringFaq } from "@/components/public/hiring-faq";
import { HiringProcessSteps } from "@/components/public/hiring-process-steps";
import { RoleDetailsSections } from "@/components/hiring/role-details-sections";
import { CONTACT_EMAIL } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { getSettingsMap } from "@/lib/settings";
import { toIndianLakhLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

function messageForError(error: string) {
  if (error === "invalid") {
    return "Please fill all required fields with valid details.";
  }
  if (error === "resume_missing") {
    return "Please upload your resume to continue.";
  }
  if (error === "resume_type") {
    return "Resume must be in PDF format.";
  }
  if (error === "resume_too_large") {
    return "Resume file is too large. Please upload a PDF under 20 MB.";
  }
  return "Submission failed. Please try again.";
}

export default async function RoleApplyPage({
  params,
  searchParams,
}: {
  params: Promise<{ roleId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { roleId } = await params;
  const query = await searchParams;

  const [role, settings] = await Promise.all([
    prisma.role.findFirst({
      where: {
        id: roleId,
        status: "open",
      },
    }),
    getSettingsMap(),
  ]);

  if (!role) {
    return (
      <main className="min-h-screen px-4 py-12">
        <div className="mx-auto max-w-2xl rounded-2xl border border-[#d7e5f8] bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-semibold text-[#0f172a]">Role unavailable</h1>
          <p className="mt-3 text-sm text-slate-600">This role is no longer open. Please check currently open roles.</p>
          <div className="mt-6">
            <Link href="/" className="inline-flex h-10 items-center justify-center rounded-md bg-[#004AAD] px-4 text-sm font-semibold text-white">
              Back to Open Roles
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const error = typeof query.error === "string" ? query.error : "";
  const aboutTitle = settings.careers_about_title?.trim() || "About SampleCo";
  const aboutText =
    settings.careers_about_text?.trim() ||
    "SampleCo is a fictional company preset included with Hiring HQ so you can explore a realistic careers site, role detail page, and application flow before replacing the content with your own.";

  return (
    <main className="min-h-screen pb-16">
      <MetaTrackOnLoad
        eventName="ViewContent"
        dedupeKey={`view-content:${role.id}`}
        params={{
          content_type: "job_role",
          content_name: role.title,
          platform: role.platform,
          level: role.level,
        }}
      />

      <section className="border-b border-[#d7e5f8] bg-white/90">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="inline-flex rounded-full bg-[#E6EFF9] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#004AAD]">
            Apply for Role
          </p>
          <h1 className="mt-4 text-2xl font-semibold text-[#0f172a] sm:text-3xl lg:text-4xl">{role.title}</h1>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            {role.platform ? <span className="rounded-full bg-[#E6EFF9] px-2 py-1 font-semibold text-[#004AAD]">{role.platform}</span> : null}
            <span className="rounded-full bg-[#E6EFF9] px-2 py-1 font-semibold text-[#004AAD]">{role.level}</span>
            <span className="rounded-full bg-slate-100 px-2 py-1 font-semibold text-slate-700">{role.location}</span>
          </div>
          <p className="mt-3 text-sm text-slate-700">
            Salary range: <strong>{toIndianLakhLabel(role.salaryMin)} - {toIndianLakhLabel(role.salaryMax)}</strong>
          </p>
          <div className="mt-4">
            <Link href="/" className="text-sm font-medium text-[#004AAD] underline">
              View all roles
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-8 max-w-7xl px-4 sm:px-6 lg:px-8">
        <RoleDetailsSections aboutTitle={aboutTitle} aboutText={aboutText} role={role} />
      </section>

      <section id="apply" className="mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#d7e5f8] bg-white p-4 shadow-sm sm:p-6 lg:p-8">
          <h2 className="text-2xl font-semibold text-[#0f172a]">Application Form</h2>
          <p className="mt-2 text-sm text-slate-600">Complete all required fields. Application to offer timeline is 14 days.</p>

          {error ? (
            <div className="mt-5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{messageForError(error)}</div>
          ) : null}

          <ApplicationForm roleId={role.id} />
        </div>
      </section>
      <section className="mx-auto mt-6 max-w-7xl space-y-4 px-4 sm:px-6 lg:px-8">
        <HiringProcessSteps />
        <HiringFaq />
      </section>

      <footer className="mx-auto mt-10 max-w-7xl px-4 text-sm text-slate-600 sm:px-6 lg:px-8">
        Questions? Email{" "}
        <Link href={`mailto:${CONTACT_EMAIL}`} className="text-[#004AAD] underline">
          {CONTACT_EMAIL}
        </Link>
      </footer>
    </main>
  );
}
