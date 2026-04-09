import Link from "next/link";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateIST } from "@/lib/utils";
import { TopNav } from "@/components/shared/top-nav";

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  const user = await requireAdmin();

  const templates = await prisma.emailTemplate.findMany({
    orderBy: { templateKey: "asc" },
  });

  return (
    <main className="min-h-screen md:pl-64">
      <TopNav user={user} />
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <h1 className="text-xl font-semibold text-[#0f172a]">Email Templates</h1>
          <p className="mt-1 text-sm text-slate-600">Edit subject and body for all hiring communications.</p>

          <div className="mt-4 overflow-hidden rounded-lg border border-[#e8f0fb]">
            <table className="min-w-full divide-y divide-[#e8f0fb] text-sm">
              <thead className="bg-[#f8fbff] text-left text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Template Key</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef3fb]">
                {templates.map((template) => (
                  <tr key={template.id}>
                    <td className="px-4 py-3 font-mono text-xs">{template.templateKey}</td>
                    <td className="px-4 py-3">{template.name}</td>
                    <td className="px-4 py-3 text-slate-600">{template.description}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDateIST(template.updatedAt)}</td>
                    <td className="px-4 py-3">
                      <Link href={`/templates/${template.id}`} className="rounded border border-[#c8d9f3] px-2 py-1 text-xs text-[#004AAD]">
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}
