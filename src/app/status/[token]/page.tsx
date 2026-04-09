import Link from "next/link";
import { notFound } from "next/navigation";

import { CONTACT_EMAIL } from "@/lib/constants";
import { buildCandidatePublicStatus, getPublicStatusRecordByToken } from "@/lib/public-status";
import { formatDateTimeIST } from "@/lib/utils";

export const dynamic = "force-dynamic";

function nextStepCtaClass(href: string | null) {
  return href
    ? "inline-flex items-center justify-center rounded-md bg-[#004AAD] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#003b8a]"
    : "inline-flex cursor-not-allowed items-center justify-center rounded-md border border-[#c8d9f3] bg-white px-5 py-3 text-sm font-semibold text-slate-500";
}

export default async function CandidateStatusPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const record = await getPublicStatusRecordByToken(token);

  if (!record) {
    notFound();
  }

  if (record.state.state === "revoked") {
    return (
      <main className="min-h-screen bg-[#f4f8ff] px-4 py-8">
        <div className="mx-auto max-w-4xl space-y-4">
          <section className="rounded-xl border border-red-200 bg-white p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-red-700">Public status link</p>
            <h1 className="mt-2 text-2xl font-semibold text-[#0f172a]">This link is no longer active</h1>
            <p className="mt-3 text-sm text-slate-700">
              We have issued a newer status link. Please check your latest email or contact the Hiring HQ team for help.
            </p>
          </section>

          <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Help</h2>
            <p className="mt-2 text-sm text-slate-700">
              Email{" "}
              <Link href={`mailto:${CONTACT_EMAIL}`} className="text-[#004AAD] underline">
                {CONTACT_EMAIL}
              </Link>{" "}
              if you need the latest link.
            </p>
          </section>
        </div>
      </main>
    );
  }

  const status = buildCandidatePublicStatus({ candidate: record.candidate });
  const nextStep = status.nextStep;

  return (
    <main className="min-h-screen bg-[#f4f8ff] px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-4">
        <section className="rounded-xl border border-[#d7e5f8] bg-white p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#004AAD]">Public status</p>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
            <div>
              <h1 className="text-xl font-semibold text-[#0f172a] sm:text-2xl">{status.candidate.fullName}</h1>
              <p className="mt-1 text-sm text-slate-600">{status.candidate.roleTitle ?? "Unassigned role"}</p>
              <p className="text-xs text-slate-500">
                Stage updated on {formatDateTimeIST(status.candidate.stageUpdatedAt)}
              </p>
            </div>
            <div className="rounded-lg border border-[#d7e5f8] bg-[#f8fbff] px-4 py-3 sm:text-right">
              <p className="text-xs uppercase tracking-wide text-slate-500">Current stage</p>
              <p className="mt-1 text-lg font-semibold text-[#0f172a]">{status.candidate.stageLabel}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-[#eef3fb] bg-[#f8fbff] p-3">
              <p className="text-xs uppercase tracking-wide text-slate-500">Latest email</p>
              <p className="mt-1 text-sm font-semibold text-[#0f172a]">
                {status.latestEmail?.subject ?? "No email sent yet"}
              </p>
              {status.latestEmail ? (
                <p className="mt-1 text-xs text-slate-500">{formatDateTimeIST(status.latestEmail.sentAt)}</p>
              ) : null}
            </div>
            <div className="rounded-lg border border-[#eef3fb] bg-[#f8fbff] p-3">
              <p className="text-xs uppercase tracking-wide text-slate-500">NDA</p>
              <p className="mt-1 text-sm font-semibold text-[#0f172a] capitalize">{status.nda.state.replace(/_/g, " ")}</p>
              <p className="mt-1 text-xs text-slate-500">{status.nda.signedAt ? formatDateTimeIST(status.nda.signedAt) : "Not signed yet"}</p>
            </div>
            <div className="rounded-lg border border-[#eef3fb] bg-[#f8fbff] p-3">
              <p className="text-xs uppercase tracking-wide text-slate-500">Audit</p>
              <p className="mt-1 text-sm font-semibold text-[#0f172a] capitalize">{status.audit.state.replace(/_/g, " ")}</p>
              <p className="mt-1 text-xs text-slate-500">
                {status.audit.submittedAt
                  ? formatDateTimeIST(status.audit.submittedAt)
                  : status.audit.state === "pending"
                    ? `${status.audit.files.length} file${status.audit.files.length === 1 ? "" : "s"} uploaded`
                    : "Not started yet"}
              </p>
            </div>
            <div className="rounded-lg border border-[#eef3fb] bg-[#f8fbff] p-3">
              <p className="text-xs uppercase tracking-wide text-slate-500">Background verification</p>
              <p className="mt-1 text-sm font-semibold text-[#0f172a] capitalize">{status.backgroundVerification.state.replace(/_/g, " ")}</p>
              <p className="mt-1 text-xs text-slate-500">
                {status.backgroundVerification.completedAt
                  ? formatDateTimeIST(status.backgroundVerification.completedAt)
                  : status.backgroundVerification.state === "submitted"
                    ? "Submitted. Our team is reviewing it."
                    : status.backgroundVerification.state === "pending"
                      ? "Waiting on candidate"
                      : "Not requested yet"}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Track your progress</h2>
              <p className="mt-1 text-sm text-slate-600">Track what has already happened and where the process stands now.</p>
            </div>
            <span className="rounded-full bg-[#E6EFF9] px-3 py-1 text-xs font-semibold text-[#004AAD]">
              {status.history.length} update{status.history.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {status.history.map((item, index) => {
              const isCurrent = index === status.history.length - 1;

              return (
                <div key={`${item.stage}-${item.occurredAt.toISOString()}`} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className={`mt-1 h-3 w-3 rounded-full ${isCurrent ? "bg-[#004AAD]" : "bg-[#c8d9f3]"}`} />
                    {index < status.history.length - 1 ? <span className="mt-1 h-full w-px bg-[#dbe7f7]" /> : null}
                  </div>
                  <div className={`flex-1 rounded-lg border p-3 ${isCurrent ? "border-[#c8d9f3] bg-[#f8fbff]" : "border-[#eef3fb] bg-white"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#0f172a]">{item.label}</p>
                      <p className="text-xs text-slate-500">{formatDateTimeIST(item.occurredAt)}</p>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {isCurrent ? "Current stage" : "Already happened"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Next step</h2>
          {nextStep ? (
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-lg font-semibold text-[#0f172a]">{nextStep.label}</p>
                <p className="mt-1 text-sm text-slate-600">{nextStep.note}</p>
                {status.blockers.length > 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    Blockers: {status.blockers.join(" • ")}
                  </p>
                ) : null}
              </div>
              <div className="sm:pt-1">
                {nextStep.href ? (
                  <a href={nextStep.href} className={nextStepCtaClass(nextStep.href)}>
                    {nextStep.label}
                  </a>
                ) : (
                  <span className={nextStepCtaClass(null)}>{nextStep.label}</span>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-3 rounded-lg border border-[#eef3fb] bg-[#f8fbff] p-4">
              <p className="text-sm font-semibold text-[#0f172a]">No action needed right now</p>
              <p className="mt-1 text-sm text-slate-600">
                We will update this page and your email if anything else is needed from you.
              </p>
            </div>
          )}
        </section>

        {status.audit.state !== "not_requested" ? (
          <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Audit submission</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {status.audit.state === "submitted"
                    ? "Your audit has been submitted. Our team is reviewing it."
                    : "Upload your audit work using the link below."}
                </p>
              </div>
              <span className="rounded-full bg-[#E6EFF9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#004AAD]">
                {status.audit.state === "submitted" ? "Submitted" : "Pending"}
              </span>
            </div>

            {status.audit.files.length > 0 ? (
              <div className="mt-3">
                <p className="text-xs text-slate-500">
                  {status.audit.files.length} file{status.audit.files.length === 1 ? "" : "s"} uploaded
                </p>
                <ul className="mt-2 space-y-1">
                  {status.audit.files.map((file) => (
                    <li key={file.id} className="flex items-start gap-2 text-sm text-slate-700">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#004AAD]" />
                      <span className="min-w-0 break-words">{file.originalName}</span>
                      <span className="shrink-0 text-xs text-slate-400">{formatDateTimeIST(file.uploadedAt)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {status.audit.state === "pending" && status.audit.link ? (
              <div className="mt-4">
                <a
                  href={status.audit.link}
                  className="inline-flex items-center justify-center rounded-md bg-[#004AAD] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#003b8a]"
                >
                  Submit Audit
                </a>
              </div>
            ) : null}
          </section>
        ) : null}

        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">History</h2>
              <p className="mt-1 text-sm text-slate-600">What happened so far, without internal notes or reviewer comments.</p>
            </div>
            <span className="rounded-full bg-[#E6EFF9] px-3 py-1 text-xs font-semibold text-[#004AAD]">Candidate-safe</span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {status.blockers.length > 0 ? (
              <div className="rounded-lg border border-[#eef3fb] bg-[#f8fbff] p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">What is blocking movement</p>
                <ul className="mt-2 space-y-2 text-sm text-slate-700">
                  {status.blockers.map((blocker) => (
                    <li key={blocker} className="flex gap-2">
                      <span className="mt-1 h-2 w-2 rounded-full bg-[#004AAD]" />
                      <span>{blocker}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="rounded-lg border border-[#eef3fb] bg-[#f8fbff] p-4 text-sm text-slate-700">
                No active blocker at the moment.
              </div>
            )}

            <div className="rounded-lg border border-[#eef3fb] bg-white p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500">Current details</p>
              <div className="mt-2 space-y-2 text-sm text-slate-700">
                <p>
                  Location: <span className="font-medium text-[#0f172a]">{status.candidate.currentLocation || "-"}</span>
                </p>
                <p>
                  Company: <span className="font-medium text-[#0f172a]">{status.candidate.currentCompany || "-"}</span>
                </p>
                <p>
                  LOI state: <span className="font-medium text-[#0f172a] capitalize">{status.loi.state.replace(/_/g, " ")}</span>
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Help</h2>
          <p className="mt-2 text-sm text-slate-700">
            If the link looks wrong or you cannot continue, email{" "}
            <Link href={`mailto:${CONTACT_EMAIL}`} className="text-[#004AAD] underline">
              {CONTACT_EMAIL}
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
