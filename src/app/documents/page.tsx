import Link from "next/link";

import { buildCandidateDocumentsWhere } from "@/app/documents/document-filters";
import { DocumentSearch } from "@/app/documents/document-search";
import { TopNav } from "@/components/shared/top-nav";
import { requireSession } from "@/lib/auth";
import { STAGE_LABELS } from "@/lib/constants";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

function ndaStatus(item: { acceptedAt: Date | null; tokenExpiresAt: Date } | null) {
  if (!item) return "Not started";
  if (item.acceptedAt) return "Signed";
  if (item.tokenExpiresAt.getTime() < Date.now()) return "Expired";
  return "Pending";
}

function ndaBadgeClass(status: string) {
  switch (status) {
    case "Signed":
      return "bg-green-50 text-green-700";
    case "Pending":
      return "bg-amber-50 text-amber-700";
    case "Expired":
      return "bg-red-50 text-red-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

function referenceSummary(
  references: Array<{ slot: number; respondedAt: Date | null; respondentName: string | null }>,
) {
  if (references.length === 0) return { label: "None assigned", badgeClass: "bg-slate-100 text-slate-600" };
  const submitted = references.filter((r) => r.respondedAt).length;
  const total = references.length;
  if (submitted === total) return { label: `${submitted}/${total} submitted`, badgeClass: "bg-green-50 text-green-700" };
  if (submitted > 0) return { label: `${submitted}/${total} submitted`, badgeClass: "bg-amber-50 text-amber-700" };
  return { label: `0/${total} pending`, badgeClass: "bg-slate-100 text-slate-600" };
}

export default async function CandidateDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireSession();
  const params = await searchParams;

  const search = typeof params.search === "string" ? params.search : undefined;
  const ndaFilter = typeof params.nda === "string" ? params.nda : undefined;
  const page = Math.max(1, parseInt(typeof params.page === "string" ? params.page : "1", 10) || 1);

  const where = buildCandidateDocumentsWhere({ search, ndaStatus: ndaFilter });

  const [rows, totalCount] = await Promise.all([
    prisma.candidate.findMany({
      where,
      include: {
        role: { select: { title: true } },
        ndaRecord: {
          select: { acceptedAt: true, tokenExpiresAt: true, signedPdfPath: true },
        },
        backgroundVerification: {
          include: {
            payslips: {
              select: { id: true, originalName: true },
              orderBy: { uploadedAt: "asc" },
            },
            references: {
              select: { slot: true, respondedAt: true, respondentName: true, comments: true },
              orderBy: { slot: "asc" },
            },
          },
        },
        auditSubmission: {
          select: {
            submittedAt: true,
            files: {
              select: {
                id: true,
                originalName: true,
              },
              orderBy: { uploadedAt: "asc" },
            },
          },
        },
      },
      orderBy: [{ updatedAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.candidate.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  function paginationHref(targetPage: number) {
    const p = new URLSearchParams();
    if (search) p.set("search", search);
    if (ndaFilter) p.set("nda", ndaFilter);
    if (targetPage > 1) p.set("page", String(targetPage));
    const qs = p.toString();
    return qs ? `/documents?${qs}` : "/documents";
  }

  return (
    <main className="min-h-screen md:pl-64">
      <TopNav user={user} />

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <h1 className="text-xl font-semibold text-[#0f172a]">Candidate Documents</h1>
          <p className="mt-1 text-sm text-slate-600">Track NDA, payslips, and reference check status in one place.</p>

          <DocumentSearch />

          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-[#e8f0fb] text-sm">
              <thead className="bg-[#f8fbff] text-left text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-2">Candidate</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Stage</th>
                  <th className="px-3 py-2">NDA</th>
                  <th className="px-3 py-2">Audit Files</th>
                  <th className="px-3 py-2">Payslips</th>
                  <th className="px-3 py-2">References</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef3fb]">
                {rows.map((row) => {
                  const nda = ndaStatus(row.ndaRecord);
                  const refs = row.backgroundVerification?.references ?? [];
                  const refInfo = referenceSummary(refs);
                  const payslips = row.backgroundVerification?.payslips ?? [];
                  const payslipsVerified = row.backgroundVerification?.payslipsVerifiedAt != null;

                  return (
                    <tr key={row.id}>
                      <td className="px-3 py-2">
                        <p className="font-medium text-slate-900">
                          {row.firstName} {row.lastName}
                        </p>
                        <p className="text-xs text-slate-600">{row.email}</p>
                      </td>
                      <td className="px-3 py-2 text-slate-700">{row.role?.title ?? "Unassigned"}</td>
                      <td className="px-3 py-2 text-slate-700">{STAGE_LABELS[row.stage] ?? row.stage}</td>
                      <td className="px-3 py-2">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${ndaBadgeClass(nda)}`}>
                          {nda}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-700">
                        {payslips.length > 0 ? (
                          <div className="space-y-1">
                            <div className="flex flex-wrap gap-1">
                              {payslips.map((payslip) => (
                                <a
                                  key={payslip.id}
                                  href={`/api/background-verification/payslips/${payslip.id}`}
                                  className="text-xs text-[#004AAD] underline"
                                >
                                  {payslip.originalName}
                                </a>
                              ))}
                            </div>
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                                payslipsVerified ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {payslipsVerified ? "Verified" : "Needs review"}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Pending</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${refInfo.badgeClass}`}>
                          {refInfo.label}
                        </span>
                        {refs.filter((r) => r.respondedAt).length > 0 && (
                          <div className="mt-1 space-y-0.5">
                            {refs
                              .filter((r) => r.respondedAt)
                              .map((r) => (
                                <p key={r.slot} className="text-xs text-slate-500">
                                  #{r.slot}: {r.respondentName ?? "Submitted"}
                                  {r.comments ? " — has comments" : ""}
                                </p>
                              ))}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap gap-2 text-xs">
                          {row.ndaRecord?.signedPdfPath ? (
                            <a
                              href={`/api/candidates/${row.id}/nda`}
                              className="rounded border border-[#c8d9f3] px-2 py-1 text-[#004AAD]"
                            >
                              Signed NDA
                            </a>
                          ) : null}
                          <Link
                            href={`/pipeline/${row.id}`}
                            className="rounded border border-[#c8d9f3] px-2 py-1 text-[#004AAD]"
                          >
                            View Candidate
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {rows.length === 0 ? (
              <div className="py-8 text-center">
                {search || ndaFilter ? (
                  <>
                    <p className="text-sm text-slate-500">No candidates match your filters.</p>
                    <Link href="/documents" className="mt-2 inline-block text-sm text-[#004AAD] underline">
                      Clear filters
                    </Link>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-slate-700">No candidate documents yet</p>
                    <p className="mt-1 text-sm text-slate-500">
                      Documents appear here once a candidate signs an NDA, uploads payslips, or a reference responds.
                      <br />
                      Send an NDA or background verification request from the{" "}
                      <Link href="/pipeline" className="text-[#004AAD] underline">
                        candidate pipeline
                      </Link>
                      .
                    </p>
                  </>
                )}
              </div>
            ) : null}
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between border-t border-[#e8f0fb] pt-3">
              <p className="text-xs text-slate-500">
                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, totalCount)} of {totalCount}
              </p>
              <div className="flex gap-2">
                {page > 1 && (
                  <Link
                    href={paginationHref(page - 1)}
                    className="rounded border border-[#c8d9f3] px-3 py-1 text-xs text-[#004AAD]"
                  >
                    Previous
                  </Link>
                )}
                {page < totalPages && (
                  <Link
                    href={paginationHref(page + 1)}
                    className="rounded border border-[#c8d9f3] px-3 py-1 text-xs text-[#004AAD]"
                  >
                    Next
                  </Link>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
