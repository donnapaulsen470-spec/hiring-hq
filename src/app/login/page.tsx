import { redirect } from "next/navigation";

import { getSessionUser } from "@/lib/auth";
import { BRAND } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSessionUser();
  if (session) {
    redirect("/pipeline");
  }

  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : "";
  const passwordSet = params.password_set === "1";

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#d7e5f8] bg-white p-8 shadow-sm">
        <div className="mb-6">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Hiring HQ</p>
          <h1 className="mt-2 text-2xl font-semibold" style={{ color: BRAND.primary }}>
            Hiring HQ
          </h1>
          <p className="mt-2 text-sm text-slate-600">Use your admin or reviewer credentials.</p>
        </div>

        {passwordSet ? (
          <div className="mb-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-700">
            Password set successfully. You can login now.
          </div>
        ) : null}

        {error ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            Invalid email or password.
          </div>
        ) : null}

        <form action="/api/auth/login" method="post" className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-800">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              className="h-10 w-full rounded-md border border-[#c8d9f3] px-3 text-sm outline-none focus:border-[#004AAD]"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-medium text-slate-800">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              className="h-10 w-full rounded-md border border-[#c8d9f3] px-3 text-sm outline-none focus:border-[#004AAD]"
            />
          </div>

          <button
            type="submit"
            className="h-10 w-full rounded-md text-sm font-semibold text-white"
            style={{ background: BRAND.primary }}
          >
            Login
          </button>
        </form>
      </div>
    </main>
  );
}
