import Link from "next/link";
import { notFound } from "next/navigation";

import { getAuditSubmissionByToken, isAuditTokenExpired } from "@/lib/audit-submission";
import { CONTACT_EMAIL } from "@/lib/constants";
import { formatDateTimeIST } from "@/lib/utils";

export const dynamic = "force-dynamic";

function errorMessage(code: string) {
  if (code === "file_required") return "Please upload at least one file.";
  if (code === "invalid_file_type") return "Only PDF, JPG, PNG, DOC, DOCX, XLS, XLSX, PPTX, or ZIP files are allowed.";
  if (code === "file_too_large") return "Each file must be under 20 MB.";
  if (code === "token_expired") return "This submission link has expired.";
  if (code === "already_submitted") return "This audit has already been submitted.";
  if (code === "invalid_stage") return "This submission link is no longer active.";
  return "Unable to process your submission at this time.";
}

export default async function AuditSubmissionPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const query = await searchParams;

  const record = await getAuditSubmissionByToken(token);
  if (!record) {
    notFound();
  }

  const done = query.done === "1";
  const error = typeof query.error === "string" ? query.error : "";
  const alreadySubmitted = Boolean(record.submittedAt);
  const expired = isAuditTokenExpired(record.tokenExpiresAt);

  return (
    <main className="min-h-screen bg-[#f4f8ff] px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-4">
        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <h1 className="text-xl font-semibold text-[#0f172a]">Audit Submission</h1>
          <p className="mt-1 text-sm text-slate-600">
            Hi {record.candidate.firstName}, please upload your audit work below.
          </p>
          {record.candidate.auditBrand ? (
            <p className="mt-1 text-sm text-slate-600">
              Brand: <span className="font-medium">{record.candidate.auditBrand}</span>
              {record.candidate.auditBrandUrl ? (
                <>
                  {" "}
                  (
                  <Link
                    href={record.candidate.auditBrandUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#004AAD] underline"
                  >
                    {record.candidate.auditBrandUrl}
                  </Link>
                  )
                </>
              ) : null}
            </p>
          ) : null}
          {record.candidate.auditDeadline ? (
            <p className="text-xs text-slate-500">
              Deadline: {formatDateTimeIST(record.candidate.auditDeadline)}
            </p>
          ) : null}
          <p className="text-xs text-slate-500">
            Link expires: {formatDateTimeIST(record.tokenExpiresAt)}
          </p>

          {done ? (
            <div className="mt-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
              Your audit has been submitted successfully. Thank you! Our team will review it shortly.
            </div>
          ) : null}

          {error ? (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMessage(error)}
            </div>
          ) : null}

          {alreadySubmitted && !done ? (
            <div className="mt-4 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-700">
              This audit has already been submitted. If you need to make changes, please contact the team.
            </div>
          ) : null}

          {expired && !alreadySubmitted ? (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              This link has expired. Please contact the Hiring HQ team for a fresh link.
            </div>
          ) : null}
        </section>

        {!alreadySubmitted && !expired ? (
          <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">
              Upload your audit files
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Upload screenshots, documents, or any other files from your audit.
              Accepted formats: PDF, JPG, PNG, DOC, DOCX, XLS, XLSX, PPTX, ZIP. Max 20 MB per file.
            </p>

            <form
              action="/api/audit/submit"
              method="POST"
              encType="multipart/form-data"
              className="mt-4 space-y-4"
            >
              <input type="hidden" name="token" value={token} />

              <div>
                <label htmlFor="files" className="block text-sm font-medium text-slate-700">
                  Files <span className="text-red-500">*</span>
                </label>
                <input
                  type="file"
                  id="files"
                  name="files"
                  multiple
                  required
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.pptx,.zip"
                  className="mt-1 block w-full text-base text-slate-600 sm:text-sm file:mr-4 file:rounded-md file:border-0 file:bg-[#004AAD] file:px-4 file:py-3 file:text-sm file:font-semibold file:text-white hover:file:bg-[#003b8a]"
                />
              </div>

              <div>
                <label htmlFor="notes" className="block text-sm font-medium text-slate-700">
                  Notes <span className="text-xs text-slate-400">(optional)</span>
                </label>
                <textarea
                  id="notes"
                  name="notes"
                  rows={3}
                  placeholder="Any additional context about your audit submission..."
                  className="mt-1 block w-full rounded-md border border-[#c8d9f3] px-3 py-3 text-base text-slate-700 placeholder:text-slate-400 sm:text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-md bg-[#004AAD] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#003b8a] sm:w-auto"
              >
                Submit Audit
              </button>
            </form>
          </section>
        ) : null}

        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Help</h2>
          <p className="mt-2 text-sm text-slate-700">
            Having trouble? Email{" "}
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
