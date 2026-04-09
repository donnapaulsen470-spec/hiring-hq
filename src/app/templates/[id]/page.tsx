import Link from "next/link";
import { notFound } from "next/navigation";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { TopNav } from "@/components/shared/top-nav";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { templateHtmlToText } from "@/lib/template-format";

export const dynamic = "force-dynamic";

function renderPreview(html: string) {
  const samples: Record<string, string> = {
    firstName: "Aarav",
    roleTitle: "Senior Media Buyer - Meta Ads",
    interviewLink: "https://example.com/interview",
    auditBrand: "D2C Sample Brand",
    auditDeadline: "2026-03-01",
    fullName: "Aarav Kumar",
    designation: "Senior Media Buyer - Meta Ads",
    initialCtcInr: "INR 12,00,000 per annum",
    dateOfJoining: "2026-03-15",
    workLocationModeLabel: "Hybrid",
  };

  return html.replace(/{{\s*([\w]+)\s*}}/g, (_match, key: string) => samples[key] ?? `{{${key}}}`);
}

export default async function TemplateDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAdmin();
  const { id } = await params;
  const query = await searchParams;

  const template = await prisma.emailTemplate.findUnique({ where: { id } });
  if (!template) {
    notFound();
  }

  const variables = Array.isArray(template.variables) ? (template.variables as string[]) : [];
  const bodyText = templateHtmlToText(template.bodyHtml);
  const preview = renderPreview(template.bodyHtml);
  const sanitizedPreview = sanitizeHtml(preview);

  return (
    <main className="min-h-screen md:pl-64">
      <TopNav user={user} />
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-[#0f172a]">Edit Template</h1>
            <p className="text-sm text-slate-600">{template.templateKey}</p>
          </div>
          <Link href="/templates" className="rounded border border-[#c8d9f3] px-3 py-2 text-xs text-[#004AAD]">
            Back to templates
          </Link>
        </div>

        {query.saved === "1" ? (
          <div className="mb-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">Template saved.</div>
        ) : null}

        {query.reset === "1" ? (
          <div className="mb-4 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-700">Template reset to default.</div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
            <h2 className="text-sm font-semibold text-[#0f172a]">Template Editor</h2>
            <p className="mt-1 text-xs text-slate-500">Click variables to insert while editing.</p>

            <div className="mt-3 flex flex-wrap gap-2">
              {variables.map((variable) => (
                <span key={variable} className="rounded-full bg-[#E6EFF9] px-2 py-1 text-xs text-[#004AAD]">
                  {`{{${variable}}}`}
                </span>
              ))}
            </div>

            <form action={`/api/templates/${template.id}`} method="post" className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Subject</label>
                <input
                  name="subject"
                  defaultValue={template.subject}
                  className="h-10 w-full rounded-md border border-[#c8d9f3] px-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Body Text</label>
                <p className="mb-2 text-xs text-slate-500">Use plain text. We convert line breaks to clean email HTML.</p>
                <textarea
                  name="bodyText"
                  defaultValue={bodyText}
                  rows={14}
                  className="w-full rounded-md border border-[#c8d9f3] px-3 py-2 text-sm"
                />
              </div>

              <button className="rounded-md bg-[#004AAD] px-4 py-2 text-xs font-semibold text-white" type="submit">
                Save Template
              </button>
            </form>

            <form action={`/api/templates/${template.id}/reset`} method="post" className="mt-3">
              <button className="rounded-md border border-[#c8d9f3] px-4 py-2 text-xs font-semibold text-[#004AAD]" type="submit">
                Reset to Default
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
            <h2 className="text-sm font-semibold text-[#0f172a]">Preview</h2>
            <p className="mt-1 text-xs text-slate-500">Sample rendering with test variable values.</p>

            <div className="mt-4 rounded-md border border-[#eef3fb] bg-[#f9fbff] p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500">Subject</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{template.subject}</p>

              <p className="mt-4 text-xs uppercase tracking-wide text-slate-500">Body</p>
              <div className="prose prose-sm mt-2 max-w-none text-slate-700" dangerouslySetInnerHTML={{ __html: sanitizedPreview }} />
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
