import { requireAdmin } from "@/lib/auth";
import { CONTACT_EMAIL } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { getSettingsMap } from "@/lib/settings";
import { formatDateIST } from "@/lib/utils";
import { TopNav } from "@/components/shared/top-nav";
import { InterviewerSettings } from "@/components/hiring/interviewer-settings";
import { InlineCollapse } from "@/components/hiring/inline-collapse";

export const dynamic = "force-dynamic";

function getUserErrorMessage(code: string) {
  if (code === "invalid_create") return "Fill valid name, email, and role to create a user.";
  if (code === "password_too_short") return "Password must be at least 8 characters.";
  if (code === "email_exists") return "A user with this email already exists.";
  if (code === "invite_failed") return "User was created, but invite email failed to send.";
  if (code === "invalid_role_update") return "Role update request is invalid.";
  if (code === "user_not_found") return "User record not found.";
  if (code === "last_admin") return "You must keep at least one admin account.";
  if (code === "invalid_password_reset") return "Password reset request is invalid.";
  if (code === "invalid_delete") return "Delete request is invalid.";
  if (code === "cannot_delete_self") return "You cannot delete your own account.";
  if (code === "delete_failed") return "Unable to delete this user right now.";
  if (code === "invalid_action") return "Unknown user action requested.";
  return "User action failed. Please try again.";
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAdmin();
  const params = await searchParams;

  const [settings, users, interviewers] = await Promise.all([
    getSettingsMap(),
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    }),
    prisma.interviewer.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const userError = typeof params.user_error === "string" ? params.user_error : "";

  return (
    <main className="min-h-screen md:pl-64">
      <TopNav user={user} />

      <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6 lg:px-8">
        {params.saved === "1" ? (
          <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">Settings saved.</div>
        ) : null}

        {params.user_created === "1" ? (
          <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
            User created and invite email sent.
          </div>
        ) : null}

        {params.user_role_updated === "1" ? (
          <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">User role updated.</div>
        ) : null}

        {params.user_password_reset === "1" ? (
          <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">Password reset saved.</div>
        ) : null}

        {params.user_deleted === "1" ? (
          <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">User deleted.</div>
        ) : null}

        {userError ? (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{getUserErrorMessage(userError)}</div>
        ) : null}

        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <h1 className="text-xl font-semibold text-[#0f172a]">App Settings</h1>
          <p className="mt-1 text-sm text-slate-600">Control introduction call booking, SLA timing, and email integration.</p>

          <form action="/api/settings" method="post" className="mt-4 space-y-6">
            <div>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Introduction Call Settings</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="HR Name (Introduction Call)" name="zia_name" value={settings.zia_name ?? "HR Team"} />
                <Field label="HR Google Calendar Booking Link" name="zia_calendar_link" value={settings.zia_calendar_link ?? ""} />
              </div>
            </div>

            <div>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Audit and SLA</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="NDA PDF Path" name="nda_pdf_path" value={settings.nda_pdf_path ?? ""} />
                <Field label="Default Audit Deadline (days)" name="default_audit_deadline_days" value={settings.default_audit_deadline_days ?? "5"} />
                <Field label="SLA Review Hours" name="sla_review_hours" value={settings.sla_review_hours ?? "24"} />
                <Field label="SLA Escalation Hours" name="sla_escalation_hours" value={settings.sla_escalation_hours ?? "48"} />
              </div>
            </div>

            <div>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Email</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Hiring Email Account" name="monica_email_account" value={settings.monica_email_account ?? CONTACT_EMAIL} />
                <Field label="Escalation Alert Email" name="bhanu_alert_email" value={settings.bhanu_alert_email ?? "ops@sampleco.local"} />
              </div>
              <div className="mt-3">
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Always CC Emails</label>
                <textarea
                  name="hiring_email_cc"
                  defaultValue={settings.hiring_email_cc ?? ""}
                  rows={3}
                  placeholder="hr@example.com, founder@example.com"
                  className="w-full rounded-md border border-[#c8d9f3] px-3 py-2 text-sm"
                />
                <p className="mt-1 text-xs text-slate-500">Comma-separated emails. Every outgoing hiring email will include these in CC.</p>
              </div>
            </div>


            <div>
              <button className="rounded-md bg-[#004AAD] px-4 py-2 text-sm font-semibold text-white" type="submit">
                Save Settings
              </button>
            </div>
          </form>
        </section>

        <InlineCollapse closedLabel="Interviewer Management" openLabel="Hide Interviewer Management" count={interviewers.length} defaultOpen={false}>
          <InterviewerSettings interviewers={interviewers} />
        </InlineCollapse>

        <InlineCollapse closedLabel="User Management" openLabel="Hide User Management" count={users.length} defaultOpen={false}>
        <section id="user-management" className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <h2 className="text-xl font-semibold text-[#0f172a]">User Management</h2>
          <p className="mt-1 text-sm text-slate-600">Create admin/reviewer users and manage role access for this hiring app.</p>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div className="space-y-3 lg:col-span-2">
              {users.map((member) => (
                <div key={member.id} className="rounded-lg border border-[#e8f0fb] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{member.name}</p>
                      <p className="text-xs text-slate-600">{member.email}</p>
                      <p className="text-xs text-slate-500">Created {formatDateIST(member.createdAt)}</p>
                    </div>
                    <span className="rounded-full bg-[#E6EFF9] px-2 py-1 text-xs font-semibold text-[#004AAD]">{member.role}</span>
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    <form action="/api/users" method="post" className="space-y-2">
                      <input type="hidden" name="action" value="update_role" />
                      <input type="hidden" name="userId" value={member.id} />
                      <label className="block text-xs font-medium uppercase tracking-wide text-slate-600">Role</label>
                      <select name="role" defaultValue={member.role} className="h-9 w-full rounded-md border border-[#c8d9f3] px-2 text-xs">
                        <option value="admin">Admin</option>
                        <option value="reviewer">Reviewer</option>
                      </select>
                      <button className="w-full rounded-md border border-[#c8d9f3] px-2 py-2 text-xs font-semibold text-[#004AAD]" type="submit">
                        Update Role
                      </button>
                    </form>

                    <form action="/api/users" method="post" className="space-y-2">
                      <input type="hidden" name="action" value="reset_password" />
                      <input type="hidden" name="userId" value={member.id} />
                      <label className="block text-xs font-medium uppercase tracking-wide text-slate-600">Reset Password</label>
                      <input
                        name="newPassword"
                        minLength={8}
                        required
                        placeholder="Min 8 characters"
                        className="h-9 w-full rounded-md border border-[#c8d9f3] px-2 text-xs"
                      />
                      <button className="w-full rounded-md border border-[#c8d9f3] px-2 py-2 text-xs font-semibold text-[#004AAD]" type="submit">
                        Save Password
                      </button>
                    </form>

                    <form action="/api/users" method="post" className="space-y-2">
                      <input type="hidden" name="action" value="delete" />
                      <input type="hidden" name="userId" value={member.id} />
                      <label className="block text-xs font-medium uppercase tracking-wide text-slate-600">Delete User</label>
                      <p className="h-9 rounded-md border border-[#f5d1d1] bg-[#fff7f7] px-2 py-2 text-xs text-red-700">Removes this login account.</p>
                      <button className="w-full rounded-md bg-red-600 px-2 py-2 text-xs font-semibold text-white" type="submit">
                        Delete
                      </button>
                    </form>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-[#e8f0fb] p-4">
              <h3 className="text-sm font-semibold text-slate-900">Create User</h3>
              <p className="mt-1 text-xs text-slate-600">Invite admin or reviewer with a set-password email link.</p>

              <form action="/api/users" method="post" className="mt-3 space-y-2">
                <input type="hidden" name="action" value="create" />
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Name</label>
                  <input name="name" required className="h-9 w-full rounded-md border border-[#c8d9f3] px-2 text-xs" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Email</label>
                  <input name="email" type="email" required className="h-9 w-full rounded-md border border-[#c8d9f3] px-2 text-xs" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">Role</label>
                  <select name="role" defaultValue="reviewer" className="h-9 w-full rounded-md border border-[#c8d9f3] px-2 text-xs">
                    <option value="reviewer">Reviewer</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <button className="w-full rounded-md bg-[#004AAD] px-3 py-2 text-xs font-semibold text-white" type="submit">
                  Create User
                </button>
              </form>
            </div>
          </div>
        </section>
        </InlineCollapse>
      </div>
    </main>
  );
}

function Field({ label, name, value }: { label: string; name: string; value: string }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-600">{label}</label>
      <input name={name} defaultValue={value} className="h-10 w-full rounded-md border border-[#c8d9f3] px-3 text-sm" />
    </div>
  );
}
