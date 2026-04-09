import Link from "next/link";
import { notFound } from "next/navigation";

import { getBackgroundVerificationByToken, isBackgroundVerificationTokenExpired } from "@/lib/background-verification";
import { CONTACT_EMAIL } from "@/lib/constants";
import { formatDateTimeIST } from "@/lib/utils";

export const dynamic = "force-dynamic";

function errorMessage(code: string) {
  if (code === "consent_required") return "Please confirm consent before submitting.";
  if (code === "two_references_required") return "Please add both references.";
  if (code === "reference_name_required") return "Please enter both reference names.";
  if (code === "reference_email_invalid") return "Please enter valid reference emails.";
  if (code === "reference_phone_required") return "Please enter valid reference phone numbers.";
  if (code === "payslip_required") return "Please upload at least one payslip.";
  if (code === "invalid_payslip_type") return "Only PDF, JPG, JPEG, or PNG payslips are allowed.";
  if (code === "payslip_too_large") return "Each payslip must be under 20 MB.";
  if (code === "expired") return "This background verification link has expired.";
  if (code === "already_used") return "This background verification link was already used.";
  return "Unable to process background verification at this time.";
}

export default async function BackgroundVerificationPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const query = await searchParams;

  const record = await getBackgroundVerificationByToken(token);
  if (!record) {
    notFound();
  }

  const done = query.done === "1";
  const error = typeof query.error === "string" ? query.error : "";
  const alreadySubmitted = Boolean(record.submittedAt);
  const expired = isBackgroundVerificationTokenExpired(record.tokenExpiresAt);

  return (
    <main className="min-h-screen bg-[#f4f8ff] px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-4">
        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <h1 className="text-xl font-semibold text-[#0f172a]">Background Verification</h1>
          <p className="mt-1 text-sm text-slate-600">
            Candidate: {record.candidate.firstName} {record.candidate.lastName} ({record.candidate.email})
          </p>
          <p className="text-xs text-slate-500">Role: {record.candidate.role?.title ?? "Unassigned"}</p>
          <p className="text-xs text-slate-500">Link expires: {formatDateTimeIST(record.tokenExpiresAt)}</p>

          {done ? (
            <div className="mt-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
              Background verification submitted successfully. Thank you.
            </div>
          ) : null}

          {error ? (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{errorMessage(error)}</div>
          ) : null}

          {alreadySubmitted ? (
            <div className="mt-4 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-700">
              This background verification form has already been submitted.
            </div>
          ) : null}

          {expired && !alreadySubmitted ? (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              This link has expired. Please request a fresh verification link from the hiring team.
            </div>
          ) : null}
        </section>

        {!alreadySubmitted && !expired ? (
          <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Submit reference details and payslips</h2>
            <p className="mt-1 text-xs text-slate-600">
              Upload your recent payslips and share 2 professional references to complete this step.
            </p>
            <div className="mt-3 rounded-lg border border-[#d7e5f8] bg-[#f8fbff] p-4 text-xs leading-5 text-slate-600">
              <p>We will contact these references directly as part of your background verification.</p>
              <p className="mt-2">References should be people who can speak to your work, reliability, communication, and overall role fit.</p>
              <p className="mt-2">Their responses stay confidential and are reviewed only by the hiring team.</p>
            </div>

            <form action="/api/background-verification/submit" method="post" encType="multipart/form-data" className="mt-4 space-y-4">
              <input type="hidden" name="token" value={token} />

              {[1, 2].map((slot) => (
                <div key={slot} className="rounded-lg border border-[#d7e5f8] bg-[#f8fbff] p-4">
                  <h3 className="text-sm font-semibold text-[#0f172a]">Reference {slot}</h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input
                      name={`reference${slot}Name`}
                      required
                      placeholder="Full name"
                      className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm"
                    />
                    <input
                      name={`reference${slot}Email`}
                      type="email"
                      required
                      placeholder="Email"
                      className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm"
                    />
                    <input
                      name={`reference${slot}Phone`}
                      required
                      placeholder="Phone number"
                      className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm"
                    />
                    <input
                      name={`reference${slot}Relationship`}
                      required
                      placeholder="Relationship / company"
                      className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm"
                    />
                  </div>
                </div>
              ))}

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Previous Payslips</label>
                <p className="mb-2 text-xs text-slate-500">Upload clear copies of your recent payslips in PDF, JPG, JPEG, or PNG format.</p>
                <input
                  name="payslips"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  multiple
                  required
                  className="block w-full text-sm text-slate-700"
                />
              </div>

              <label className="flex items-start gap-3 text-sm text-slate-700">
                <input type="checkbox" name="accepted" value="1" className="mt-0.5 h-5 w-5 shrink-0" required />
                I confirm these references and documents are valid, and I understand the hiring team will review them only for this hiring process.
              </label>

              <button className="w-full rounded-md bg-[#004AAD] px-5 py-3 text-sm font-semibold text-white sm:w-auto" type="submit">
                Submit Background Verification
              </button>
            </form>
          </section>
        ) : null}

        <div className="text-center text-xs text-slate-500">
          Need help? Contact{" "}
          <Link href={`mailto:${CONTACT_EMAIL}`} className="text-[#004AAD] underline">
            {CONTACT_EMAIL}
          </Link>
        </div>
      </div>
    </main>
  );
}
