import Link from "next/link";

import { BRAND } from "@/lib/constants";

export const dynamic = "force-dynamic";

function getErrorMessage(error: string) {
  if (error === "missing_token") return "This password setup link is invalid.";
  if (error === "invalid_or_expired") return "This password setup link is invalid or expired.";
  if (error === "password_too_short") return "Password must be at least 8 characters.";
  if (error === "mismatch") return "Passwords do not match.";
  return "Unable to set password. Please try again.";
}

export default async function SetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  const error = typeof params.error === "string" ? params.error : "";

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#d7e5f8] bg-white p-8 shadow-sm">
        <div className="mb-6">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Hiring HQ</p>
          <h1 className="mt-2 text-2xl font-semibold" style={{ color: BRAND.primary }}>
            Set Password
          </h1>
          <p className="mt-2 text-sm text-slate-600">Create your password for Hiring HQ.</p>
        </div>

        {error ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {getErrorMessage(error)}
          </div>
        ) : null}

        {!token ? (
          <Link
            href="/login"
            className="inline-flex h-10 w-full items-center justify-center rounded-md text-sm font-semibold text-white"
            style={{ background: BRAND.primary }}
          >
            Go to Login
          </Link>
        ) : (
          <form action="/api/auth/set-password" method="post" className="space-y-4">
            <input type="hidden" name="token" value={token} />

            <div>
              <label htmlFor="password" className="mb-1 block text-sm font-medium text-slate-800">
                New Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                minLength={8}
                required
                className="h-10 w-full rounded-md border border-[#c8d9f3] px-3 text-sm outline-none focus:border-[#004AAD]"
              />
            </div>

            <div>
              <label htmlFor="confirmPassword" className="mb-1 block text-sm font-medium text-slate-800">
                Confirm Password
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                minLength={8}
                required
                className="h-10 w-full rounded-md border border-[#c8d9f3] px-3 text-sm outline-none focus:border-[#004AAD]"
              />
            </div>

            <button
              type="submit"
              className="h-10 w-full rounded-md text-sm font-semibold text-white"
              style={{ background: BRAND.primary }}
            >
              Save Password
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
