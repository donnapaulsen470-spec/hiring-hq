import Link from "next/link";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettingsMap } from "@/lib/settings";
import { toIndianLakhLabel } from "@/lib/utils";
import { TopNav } from "@/components/shared/top-nav";

export const dynamic = "force-dynamic";

export default async function RolesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAdmin();
  const params = await searchParams;

  const [roles, settings, auditTemplates] = await Promise.all([
    prisma.role.findMany({
      orderBy: [{ platform: "asc" }, { level: "asc" }, { createdAt: "asc" }],
    }),
    getSettingsMap(),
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
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        {params.saved === "1" && !params.error ? (
          <div className="mb-3 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">Saved successfully.</div>
        ) : null}

        {params.error === "invalid" ? (
          <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            Fill all required fields before saving.
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-3">
          <section className="rounded-xl border border-[#d7e5f8] bg-white p-4 lg:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-semibold text-[#0f172a]">Role Management</h1>
                <p className="mt-1 text-sm text-slate-600">Compact role list. Open any role to edit full details.</p>
              </div>
            </div>

            <div className="mt-3 overflow-x-auto rounded-lg border border-[#e8f0fb]">
              <table className="min-w-full divide-y divide-[#e8f0fb] text-sm">
                <thead className="bg-[#f8fbff] text-left text-xs uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-2">Role</th>
                    <th className="whitespace-nowrap px-3 py-2">Platform / Level</th>
                    <th className="whitespace-nowrap px-3 py-2">Interview Link</th>
                    <th className="whitespace-nowrap px-3 py-2">Salary</th>
                    <th className="whitespace-nowrap px-3 py-2">Headcount</th>
                    <th className="whitespace-nowrap px-3 py-2">Status</th>
                    <th className="whitespace-nowrap px-3 py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef3fb]">
                  {roles.map((role) => (
                    <tr key={role.id}>
                      <td className="whitespace-nowrap px-3 py-2">
                        <p className="font-medium text-slate-900">{role.title}</p>
                        <p className="text-xs text-slate-500">{role.location}</p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs capitalize text-slate-700">
                        {role.platform ? `${role.platform} / ` : ""}{role.level}
                      </td>
                      <td className="max-w-[200px] truncate px-3 py-2 text-xs text-slate-700" title={role.interviewLink ?? undefined}>
                        {role.interviewLink ? (
                          <a href={role.interviewLink} target="_blank" rel="noopener noreferrer" className="text-[#004AAD] hover:underline">
                            {new URL(role.interviewLink).hostname + "/\u2026"}
                          </a>
                        ) : (
                          <span className="text-slate-400">Not set</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-700">
                        {toIndianLakhLabel(role.salaryMin)} - {toIndianLakhLabel(role.salaryMax)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-center text-xs text-slate-700">
                        {role.filledCount}/{role.headcount}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <span className="rounded-full bg-[#E6EFF9] px-2 py-0.5 text-[11px] font-semibold capitalize text-[#004AAD]">
                          {role.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Link href={`/roles/${role.id}`} className="rounded border border-[#c8d9f3] px-2 py-1 text-xs font-medium text-[#004AAD]">
                          Edit
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="space-y-4">
            <section className="rounded-xl border border-[#d7e5f8] bg-white p-4">
              <h2 className="text-sm font-semibold text-[#0f172a]">Shared Careers Content</h2>
              <p className="mt-1 text-xs text-slate-600">Common block shown on all role apply pages.</p>

              <form action="/api/settings" method="post" className="mt-3 space-y-2 text-sm">
                <Field
                  label="About Section Title"
                  name="careers_about_title"
                  value={settings.careers_about_title ?? "About SampleCo"}
                  required
                />
                <TextAreaField
                  label="About Section Text"
                  name="careers_about_text"
                  value={
                    settings.careers_about_text ??
                    "SampleCo is a fictional company preset included with Hiring HQ so you can explore a realistic careers site, role detail page, and application flow before replacing the content with your own."
                  }
                  rows={6}
                  required
                />
                <button className="w-full rounded bg-[#004AAD] px-3 py-2 text-xs font-semibold text-white" type="submit">
                  Save Shared Content
                </button>
              </form>
            </section>

            <section className="rounded-xl border border-[#d7e5f8] bg-white p-4">
              <h2 className="text-sm font-semibold text-[#0f172a]">Create Role</h2>
              <p className="mt-1 text-xs text-slate-600">Create role quickly, then open Edit for detailed page content.</p>

              <form action="/api/roles" method="post" className="mt-3 space-y-2 text-sm">
                <input type="hidden" name="filledCount" value="0" />
                <input type="hidden" name="status" value="open" />
                <input type="hidden" name="redirectTo" value="/roles?saved=1" />

                <Field name="title" label="Role Title *" required />

                <div className="grid gap-2 sm:grid-cols-2">
                  <SelectField
                    label="Platform"
                    name="platform"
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
                    options={[
                      { value: "junior", label: "Junior" },
                      { value: "senior", label: "Senior" },
                    ]}
                  />
                </div>

                <Field name="location" label="Location *" required />

                <div className="grid gap-2 sm:grid-cols-2">
                  <Field name="salaryMin" label="Salary Min (hundreds) *" type="number" required />
                  <Field name="salaryMax" label="Salary Max (hundreds) *" type="number" required />
                </div>

                <Field name="headcount" label="Headcount *" type="number" required />
                <Field name="interviewLink" label="Role Interview Link" type="url" />
                <SelectField label="Audit Assignment Template" name="auditAssignmentTemplateKey" options={auditAssignmentOptions} />
                <TextAreaField name="description" label="Card Description *" rows={3} required />
                <TextAreaField name="requirements" label="Card Requirements *" rows={3} required />

                <button className="w-full rounded bg-[#004AAD] px-3 py-2 text-xs font-semibold text-white" type="submit">
                  Create Role
                </button>
              </form>
            </section>
          </div>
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
