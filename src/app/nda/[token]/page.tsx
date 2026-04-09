import Link from "next/link";
import { notFound } from "next/navigation";

import { HiringFaq } from "@/components/public/hiring-faq";
import { HiringProcessSteps } from "@/components/public/hiring-process-steps";
import { CONTACT_EMAIL } from "@/lib/constants";
import { getNdaByToken, isNdaTokenExpired } from "@/lib/nda";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { formatDateTimeIST } from "@/lib/utils";

export const dynamic = "force-dynamic";

function errorMessage(code: string) {
  if (code === "accept_required") return "Please confirm acceptance before submitting.";
  if (code === "name_required") return "Please enter your full name.";
  if (code === "audit_email_required") return "Please enter an email for audit access.";
  if (code === "audit_email_invalid") return "Please enter a valid audit access email.";
  if (code === "expired") return "This NDA link has expired.";
  if (code === "already_used") return "This NDA link was already used.";
  return "Unable to process NDA at this time.";
}

export default async function NdaTokenPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const query = await searchParams;

  const record = await getNdaByToken(token);
  if (!record) {
    notFound();
  }

  const done = query.done === "1";
  const error = typeof query.error === "string" ? query.error : "";
  const alreadySigned = Boolean(record.acceptedAt);
  const expired = isNdaTokenExpired(record.tokenExpiresAt);
  const sanitizedHtml = sanitizeHtml(record.renderedHtml);

  return (
    <main className="min-h-screen bg-[#f4f8ff] px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-4">
        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <h1 className="text-xl font-semibold text-[#0f172a]">NDA Acceptance</h1>
          <p className="mt-1 text-sm text-slate-600">
            Candidate: {record.candidate.firstName} {record.candidate.lastName} ({record.candidate.email})
          </p>
          <p className="text-xs text-slate-500">Role: {record.candidate.role?.title ?? "Unassigned"}</p>
          <p className="text-xs text-slate-500">Link expires: {formatDateTimeIST(record.tokenExpiresAt)}</p>

          {done ? (
            <div className="mt-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
              NDA accepted successfully. Thank you.
            </div>
          ) : null}

          {error ? (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{errorMessage(error)}</div>
          ) : null}

          {alreadySigned ? (
            <div className="mt-4 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-700">
              This NDA has already been accepted.
            </div>
          ) : null}

          {expired && !alreadySigned ? (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              This link has expired. Please request a fresh NDA link from the Hiring HQ team.
            </div>
          ) : null}
        </section>

        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <div className="prose prose-sm max-w-none text-slate-700" dangerouslySetInnerHTML={{ __html: sanitizedHtml }} />
        </section>

        {!alreadySigned && !expired ? (
          <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Accept NDA</h2>
            <p className="mt-1 text-xs text-slate-600">Full name and audit access email are mandatory.</p>

            <form action="/api/nda/accept" method="post" className="mt-3 space-y-3">
              <input type="hidden" name="token" value={token} />

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Full Name</label>
                <input
                  name="acceptedName"
                  required
                  placeholder="Type your full name"
                  className="h-10 w-full rounded-md border border-[#c8d9f3] px-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Email for Audit Access</label>
                <input
                  name="auditAccessEmail"
                  type="email"
                  required
                  defaultValue={record.candidate.email}
                  placeholder="Type the email to receive audit access"
                  className="h-10 w-full rounded-md border border-[#c8d9f3] px-3 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" name="accepted" value="1" className="h-4 w-4" required />
                I have read and accept this NDA.
              </label>

              <button className="rounded-md bg-[#004AAD] px-4 py-2 text-sm font-semibold text-white" type="submit">
                Accept NDA
              </button>
            </form>
          </section>
        ) : null}
        <HiringProcessSteps />
        <HiringFaq />

        <div className="text-center text-xs text-slate-500">
          Issues with this link? Contact{" "}
          <Link href={`mailto:${CONTACT_EMAIL}`} className="text-[#004AAD] underline">
            {CONTACT_EMAIL}
          </Link>
        </div>
      </div>
    </main>
  );
}
