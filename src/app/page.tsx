import Link from "next/link";
import { RoleStatus } from "@prisma/client";

import { CareersFooter } from "@/components/public/careers-footer";
import { CareersNav } from "@/components/public/careers-nav";
import { FounderNote } from "@/components/public/founder-note";
import { HiringFaq } from "@/components/public/hiring-faq";
import { HiringProcessSteps } from "@/components/public/hiring-process-steps";
import { TheCulture } from "@/components/public/the-culture";

import { BRAND } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { toIndianLakhLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CareersPage() {
  const roles = await prisma.role.findMany({
    where: { status: RoleStatus.open },
    orderBy: [{ level: "desc" }, { createdAt: "desc" }],
  });

  return (
    <>
    <CareersNav />
    <main className="min-h-screen pb-16">
      <section className="border-b border-[#d7e5f8] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <h1 className="max-w-4xl text-2xl font-semibold leading-tight text-[#0f172a] sm:text-4xl lg:text-5xl">
            Build winning performance systems with one of India&apos;s fastest growing D2C agencies.
          </h1>
          <p className="mt-4 max-w-3xl text-sm text-slate-600 sm:text-base lg:text-lg">
            We are hiring 8 media buyers across Meta and Google. You will work inside pod structures, own outcomes, and grow with
            strong operating standards.
          </p>

          <div className="mt-8 grid gap-3 grid-cols-1 sm:grid-cols-3">
            <div className="rounded-xl border border-[#d7e5f8] bg-[#f8fbff] p-5">
              <p className="text-xs uppercase tracking-wide text-slate-500">Team</p>
              <p className="mt-2 text-2xl font-semibold text-[#004AAD]">25+ members</p>
            </div>
            <div className="rounded-xl border border-[#d7e5f8] bg-[#f8fbff] p-5">
              <p className="text-xs uppercase tracking-wide text-slate-500">Ad Spend Managed</p>
              <p className="mt-2 text-2xl font-semibold text-[#004AAD]">150+ crores yearly</p>
            </div>
            <div className="rounded-xl border border-[#d7e5f8] bg-[#f8fbff] p-5">
              <p className="text-xs uppercase tracking-wide text-slate-500">Avg Client Retention</p>
              <p className="mt-2 text-2xl font-semibold text-[#004AAD]">30 months</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-semibold text-[#0f172a]">Open Roles</h2>

        {roles.length === 0 ? (
          <div className="mt-5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
            No open roles are available right now.
          </div>
        ) : null}

        <div className="mt-5 grid gap-4 grid-cols-1 md:grid-cols-2">
          {roles.map((role) => (
            <article key={role.id} className="flex h-full flex-col rounded-xl border border-[#d7e5f8] bg-white p-5 shadow-sm">
              <h3 className="text-lg font-semibold text-[#0f172a]">{role.title}</h3>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {role.platform ? <span className="rounded-full bg-[#E6EFF9] px-2 py-1 font-semibold text-[#004AAD]">{role.platform}</span> : null}
                <span className="rounded-full bg-[#E6EFF9] px-2 py-1 font-semibold text-[#004AAD]">{role.level}</span>
                <span className="rounded-full bg-slate-100 px-2 py-1 font-semibold text-slate-700">{role.location}</span>
              </div>
              <p className="mt-3 text-sm text-slate-700">
                Salary range: <strong>{toIndianLakhLabel(role.salaryMin)} - {toIndianLakhLabel(role.salaryMax)}</strong>
              </p>
              <p className="mt-3 text-sm text-slate-600">{role.description}</p>
              <p className="mt-3 text-sm text-slate-600">
                <strong>Requirements:</strong> {role.requirements}
              </p>

              <div className="mt-5 flex justify-end">
                <Link
                  href={`/apply/${role.id}`}
                  className="inline-flex h-11 items-center justify-center rounded-md px-5 text-sm font-semibold !text-white hover:!text-white visited:!text-white"
                  style={{ background: BRAND.primary, color: "#ffffff" }}
                >
                  Apply
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="mx-auto mt-8 max-w-7xl space-y-4 px-4 sm:px-6 lg:px-8">
        <HiringProcessSteps />
        <HiringFaq />
      </section>

      <section className="mx-auto mt-8 max-w-7xl space-y-4 px-4 sm:px-6 lg:px-8">
        <TheCulture />
        <FounderNote />
      </section>
    </main>
    <CareersFooter />
    </>
  );
}
