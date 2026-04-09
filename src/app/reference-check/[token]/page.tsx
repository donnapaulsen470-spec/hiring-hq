import Link from "next/link";
import { notFound } from "next/navigation";

import { getBackgroundReferenceByToken, isBackgroundVerificationTokenExpired } from "@/lib/background-verification";
import { CONTACT_EMAIL } from "@/lib/constants";
import { formatDateTimeIST } from "@/lib/utils";

export const dynamic = "force-dynamic";

function errorMessage(code: string) {
  if (code === "respondent_name_required") return "Please enter your full name.";
  if (code === "role_company_required") return "Please enter your current role and company.";
  if (code === "working_relationship_required") return "Please describe your working relationship with the candidate.";
  if (code === "worked_together_duration_required") return "Please tell us how long you worked with the candidate.";
  if (code === "direct_manager_required") return "Please tell us whether you directly managed the candidate.";
  if (code === "rating_required") return "Please complete all rating fields before submitting.";
  if (code === "strengths_required") return "Please share the candidate's strongest qualities.";
  if (code === "improvement_areas_required") return "Please share where the candidate needed support or improvement.";
  if (code === "rehire_decision_required") return "Please tell us whether you would rehire or recommend the candidate.";
  if (code === "rehire_details_required") return "Please explain your rehire or recommendation answer.";
  if (code === "expired") return "This reference check link has expired.";
  if (code === "already_used") return "This reference check link was already used.";
  return "Unable to process this reference check right now.";
}

export default async function ReferenceCheckPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const query = await searchParams;

  const record = await getBackgroundReferenceByToken(token);
  if (!record) {
    notFound();
  }

  const done = query.done === "1";
  const error = typeof query.error === "string" ? query.error : "";
  const alreadySubmitted = Boolean(record.respondedAt);
  const expired = isBackgroundVerificationTokenExpired(record.tokenExpiresAt);

  return (
    <main className="min-h-screen bg-[#f4f8ff] px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-4">
        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <h1 className="text-xl font-semibold text-[#0f172a]">Reference Check</h1>
          <p className="mt-1 text-sm text-slate-600">
            Candidate: {record.verification.candidate.firstName} {record.verification.candidate.lastName}
          </p>
          <p className="text-xs text-slate-500">Role: {record.verification.candidate.role?.title ?? "Unassigned"}</p>
          <p className="text-xs text-slate-500">Link expires: {formatDateTimeIST(record.tokenExpiresAt)}</p>

          {done ? (
            <div className="mt-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
              Thank you. Your reference comments have been submitted.
            </div>
          ) : null}

          {error ? (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{errorMessage(error)}</div>
          ) : null}

          {alreadySubmitted ? (
            <div className="mt-4 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-700">
              This reference form has already been submitted.
            </div>
          ) : null}

          {expired && !alreadySubmitted ? (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              This link has expired. Please ask the hiring team for a fresh reference check request if needed.
            </div>
          ) : null}
        </section>

        {!alreadySubmitted && !expired ? (
          <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Confidential reference questionnaire</h2>
            <p className="mt-1 text-xs text-slate-600">
              This should take around 5 to 7 minutes. Your response stays confidential and will only be reviewed internally by the hiring team.
            </p>

            <form action="/api/reference-check/submit" method="post" className="mt-4 space-y-4">
              <input type="hidden" name="token" value={token} />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Your Name</label>
                  <input
                    name="respondentName"
                    required
                    placeholder="Type your full name"
                    className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Current Role / Company</label>
                  <input
                    name="respondentRoleCompany"
                    required
                    placeholder="Example: Senior Growth Lead, ABC Brand"
                    className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Working Relationship</label>
                  <input
                    name="workingRelationship"
                    required
                    placeholder="Example: Reported to me, peer, cross-functional partner"
                    className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Worked Together For</label>
                  <input
                    name="workedTogetherDuration"
                    required
                    placeholder="Example: 18 months"
                    className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm"
                  />
                </div>
              </div>

              <fieldset>
                <legend className="mb-2 block text-xs font-medium uppercase tracking-wide text-slate-600">Did this person directly report to you?</legend>
                <div className="flex flex-wrap gap-3 text-sm text-slate-700">
                  <label className="inline-flex items-center gap-2 rounded-md border border-[#c8d9f3] px-4 py-3">
                    <input type="radio" name="directlyManagedCandidate" value="yes" required />
                    Yes
                  </label>
                  <label className="inline-flex items-center gap-2 rounded-md border border-[#c8d9f3] px-4 py-3">
                    <input type="radio" name="directlyManagedCandidate" value="no" required />
                    No
                  </label>
                </div>
              </fieldset>

              <div className="rounded-lg border border-[#d7e5f8] bg-[#f8fbff] p-4">
                <h3 className="text-sm font-semibold text-[#0f172a]">Ratings</h3>
                <p className="mt-1 text-xs text-slate-500">Rate each area from 1 to 5, where 5 is strongest.</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <RatingField name="reliabilityRating" label="Reliability" />
                  <RatingField name="ownershipRating" label="Ownership" />
                  <RatingField name="communicationRating" label="Communication" />
                  <RatingField name="professionalismRating" label="Professionalism" />
                  <RatingField name="roleFitRating" label="Role Fit" />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Strongest Qualities</label>
                <textarea
                  name="strengths"
                  required
                  minLength={20}
                  rows={4}
                  placeholder="What were this candidate's strongest qualities in the role?"
                  className="w-full rounded-md border border-[#c8d9f3] px-3 py-3 text-base sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Improvement Areas</label>
                <textarea
                  name="improvementAreas"
                  required
                  minLength={20}
                  rows={4}
                  placeholder="Where did this candidate need support, guidance, or improvement?"
                  className="w-full rounded-md border border-[#c8d9f3] px-3 py-3 text-base sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Concerns Or Red Flags</label>
                <textarea
                  name="concerns"
                  rows={3}
                  placeholder="Anything we should know before hiring this candidate. If none, you can leave this blank."
                  className="w-full rounded-md border border-[#c8d9f3] px-3 py-3 text-base sm:text-sm"
                />
              </div>

              <fieldset>
                <legend className="mb-2 block text-xs font-medium uppercase tracking-wide text-slate-600">Would you rehire or recommend this candidate?</legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-sm text-slate-700">
                  <label className="inline-flex items-center gap-2 rounded-md border border-[#c8d9f3] px-4 py-3">
                    <input type="radio" name="rehireDecision" value="yes" required />
                    Yes
                  </label>
                  <label className="inline-flex items-center gap-2 rounded-md border border-[#c8d9f3] px-4 py-3">
                    <input type="radio" name="rehireDecision" value="with_reservations" required />
                    Yes, with reservations
                  </label>
                  <label className="inline-flex items-center gap-2 rounded-md border border-[#c8d9f3] px-4 py-3">
                    <input type="radio" name="rehireDecision" value="no" required />
                    No
                  </label>
                </div>
              </fieldset>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Would you rehire or recommend them? Please explain.</label>
                <textarea
                  name="rehireDetails"
                  required
                  minLength={10}
                  rows={4}
                  placeholder="Share the reason behind your answer."
                  className="w-full rounded-md border border-[#c8d9f3] px-3 py-3 text-base sm:text-sm"
                />
              </div>

              <button className="w-full rounded-md bg-[#004AAD] px-5 py-3 text-sm font-semibold text-white sm:w-auto" type="submit">
                Submit Reference Check
              </button>
            </form>
          </section>
        ) : null}

        <div className="text-center text-xs text-slate-500">
          Questions? Contact{" "}
          <Link href={`mailto:${CONTACT_EMAIL}`} className="text-[#004AAD] underline">
            {CONTACT_EMAIL}
          </Link>
        </div>
      </div>
    </main>
  );
}

function RatingField({
  name,
  label,
}: {
  name: string;
  label: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 block text-xs font-medium uppercase tracking-wide text-slate-600">
        {label}
      </legend>
      <div className="flex flex-wrap gap-2">
        {[1, 2, 3, 4, 5].map((rating) => (
          <label
            key={`${name}-${rating}`}
            className="inline-flex items-center gap-2 rounded-md border border-[#c8d9f3] px-4 py-3 text-sm text-slate-700"
          >
            <input type="radio" name={name} value={String(rating)} required />
            {rating}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
