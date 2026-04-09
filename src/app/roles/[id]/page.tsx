import Link from "next/link";
import { notFound } from "next/navigation";

import { TopNav } from "@/components/shared/top-nav";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toIndianLakhLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function RoleEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAdmin();
  const { id } = await params;
  const query = await searchParams;

  const [role, auditTemplates] = await Promise.all([
    prisma.role.findUnique({ where: { id } }),
    prisma.emailTemplate.findMany({
      where: {
        templateKey: {
          startsWith: "audit_assignment_",
        },
      },
      orderBy: { templateKey: "asc" },
      select: {
        templateKey: true,
        name: true,
      },
    }),
  ]);
  if (!role) {
    notFound();
  }
  const auditAssignmentOptions = [
    { value: "", label: "Use generic fallback" },
    ...auditTemplates
      .filter((template) => template.templateKey !== "audit_assignment_invite")
      .map((template) => ({
        value: template.templateKey,
        label: template.name,
      })),
  ];

  return (
    <main className="min-h-screen md:pl-64">
      <TopNav user={user} />

      <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 lg:px-8">
        {query.saved === "1" && !query.error ? (
          <div className="mb-3 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">Role updated.</div>
        ) : null}

        {query.error === "invalid" ? (
          <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            Fill all required fields before saving.
          </div>
        ) : null}

        <div className="rounded-xl border border-[#d7e5f8] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-xl font-semibold text-[#0f172a]">Edit Role</h1>
              <p className="mt-1 text-sm text-slate-600">
                {role.title} | {toIndianLakhLabel(role.salaryMin)} - {toIndianLakhLabel(role.salaryMax)}
              </p>
            </div>
            <Link href="/roles" className="rounded border border-[#c8d9f3] px-3 py-1.5 text-xs font-medium text-[#004AAD]">
              Back to Roles
            </Link>
          </div>

          <form action="/api/roles" method="post" className="mt-4 space-y-4 text-sm">
            <input type="hidden" name="id" value={role.id} />
            <input type="hidden" name="redirectTo" value={`/roles/${role.id}?saved=1`} />

            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Role Title *" name="title" value={role.title} required />
              <Field label="Location *" name="location" value={role.location} required />
              <SelectField
                label="Platform"
                name="platform"
                value={role.platform ?? ""}
                blankLabel="None"
                options={[
                  { value: "meta", label: "Meta" },
                  { value: "google", label: "Google" },
                  { value: "both", label: "Both" },
                  { value: "amazon", label: "Amazon" },
                  { value: "quick_commerce", label: "Quick Commerce" },
                ]}
              />
              <SelectField
                label="Level"
                name="level"
                value={role.level}
                options={[
                  { value: "junior", label: "Junior" },
                  { value: "senior", label: "Senior" },
                ]}
              />
              <Field label="Salary Min (hundreds)" name="salaryMin" type="number" value={String(role.salaryMin)} required />
              <Field label="Salary Max (hundreds)" name="salaryMax" type="number" value={String(role.salaryMax)} required />
              <Field label="Headcount" name="headcount" type="number" value={String(role.headcount)} required />
              <Field label="Filled Count" name="filledCount" type="number" value={String(role.filledCount)} required />
              <SelectField
                label="Status"
                name="status"
                value={role.status}
                options={[
                  { value: "open", label: "Open" },
                  { value: "paused", label: "Paused" },
                  { value: "closed", label: "Closed" },
                ]}
              />
              <Field label="Role Interview Link" name="interviewLink" value={role.interviewLink ?? ""} type="url" />
              <SelectField
                label="Audit Assignment Template"
                name="auditAssignmentTemplateKey"
                value={role.auditAssignmentTemplateKey ?? ""}
                options={auditAssignmentOptions}
              />
            </div>

            <div className="grid gap-2">
              <TextAreaField label="Card Description *" name="description" value={role.description} rows={3} required />
              <TextAreaField label="Card Requirements *" name="requirements" value={role.requirements} rows={3} required />
            </div>

            <div className="rounded-md border border-[#e7eefb] bg-[#f8fbff] p-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-[#004AAD]">Role Page Content</h2>
              <p className="mt-1 text-xs text-slate-600">
                Plain text editor. Add paragraphs and bullet lines using `-` prefix. Empty sections stay hidden on public page.
              </p>

              <div className="mt-3 grid gap-2">
                <TextAreaField label="Role Overview" name="pageIntro" value={role.pageIntro ?? ""} rows={4} />
                <TextAreaField label="KRA and Responsibilities" name="kraText" value={role.kraText ?? ""} rows={6} />
                <TextAreaField label="Requirements Section" name="requirementsText" value={role.requirementsText ?? ""} rows={4} />
                <TextAreaField label="Why Hiring HQ" name="whyJoinText" value={role.whyJoinText ?? ""} rows={4} />
                <TextAreaField label="Growth Path" name="growthPathText" value={role.growthPathText ?? ""} rows={4} />
                <TextAreaField label="Compensation" name="compensationText" value={role.compensationText ?? ""} rows={3} />
                <TextAreaField label="Work Mode" name="workModeText" value={role.workModeText ?? ""} rows={3} />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Link href="/roles" className="rounded border border-[#c8d9f3] px-3 py-2 text-xs font-medium text-[#004AAD]">
                Cancel
              </Link>
              <button className="rounded bg-[#004AAD] px-4 py-2 text-xs font-semibold text-white" type="submit">
                Save Role
              </button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}

function Field({
  label,
  name,
  value,
  required = false,
  type = "text",
}: {
  label: string;
  name: string;
  value?: string;
  required?: boolean;
  type?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">{label}</label>
      <input
        name={name}
        type={type}
        defaultValue={value}
        required={required}
        className="h-9 w-full rounded border border-[#c8d9f3] px-2 text-sm"
      />
    </div>
  );
}

function TextAreaField({
  label,
  name,
  value,
  required = false,
  rows = 4,
}: {
  label: string;
  name: string;
  value?: string;
  required?: boolean;
  rows?: number;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">{label}</label>
      <textarea
        name={name}
        defaultValue={value}
        required={required}
        rows={rows}
        className="w-full rounded border border-[#c8d9f3] px-2 py-2 text-sm"
      />
    </div>
  );
}

function SelectField({
  label,
  name,
  value,
  blankLabel,
  options,
}: {
  label: string;
  name: string;
  value?: string;
  blankLabel?: string;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">{label}</label>
      <select
        name={name}
        defaultValue={value ?? (blankLabel ? "" : options[0]?.value)}
        className="h-9 w-full rounded border border-[#c8d9f3] px-2 text-sm"
      >
        {blankLabel ? <option value="">{blankLabel}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
