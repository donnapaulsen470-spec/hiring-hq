import Image from "next/image";
import Link from "next/link";

import { SessionUser } from "@/lib/auth";
import { getPendingManualCount } from "@/lib/email-queue";

type NavItem = {
  href: string;
  label: string;
  adminOnly?: boolean;
  showPending?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/pipeline", label: "Pipeline" },
  { href: "/outcomes", label: "Outcomes" },
  { href: "/analytics", label: "Analytics" },
  { href: "/hiring-process", label: "Hiring Process" },
  { href: "/email-queue", label: "Email Queue", adminOnly: true, showPending: true },
  { href: "/templates", label: "Templates" },
  { href: "/roles", label: "Roles" },
  { href: "/documents", label: "Candidate Documents" },
  { href: "/settings", label: "Settings" },
];

export function getVisibleNavItems(role: SessionUser["role"]) {
  return NAV_ITEMS.filter((item) => !item.adminOnly || role === "admin");
}

export async function TopNav({ user, pendingManualCount }: { user: SessionUser; pendingManualCount?: number }) {
  const resolvedPendingManualCount =
    user.role === "admin" ? pendingManualCount ?? await getPendingManualCount() : 0;
  const navItems = getVisibleNavItems(user.role);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-[#d7e5f8] bg-[linear-gradient(180deg,#ffffff_0%,#f2f7ff_55%,#eef5ff_100%)] md:flex md:flex-col">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(500px_160px_at_20%_0%,rgba(0,74,173,0.13),transparent_70%)]" />

        <div className="relative flex h-full flex-col px-4 py-5">
          <Link href="/pipeline" className="inline-flex flex-col items-start rounded-lg border border-[#d7e5f8] bg-white/80 px-3 py-3 backdrop-blur">
            <Image src="/logo.jpg" alt="Hiring HQ" width={220} height={66} className="h-10 w-auto" />
            <span className="mt-1 text-xl font-extrabold leading-none tracking-[0.08em] text-[#004AAD]">HIRING HQ</span>
          </Link>

          <nav className="mt-5 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center justify-between rounded-lg border border-transparent px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-[#c8d9f3] hover:bg-white hover:text-[#004AAD]"
              >
                <span>{item.label}</span>
                {item.showPending && resolvedPendingManualCount > 0 ? (
                  <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">{resolvedPendingManualCount}</span>
                ) : null}
              </Link>
            ))}
          </nav>

          <div className="mt-auto rounded-xl border border-[#d7e5f8] bg-white/90 p-3 text-xs backdrop-blur">
            <p className="font-semibold text-slate-800">{user.name}</p>
            <p className="text-slate-500 capitalize">{user.role}</p>
            <form action="/api/auth/logout" method="post" className="mt-2">
              <button
                className="w-full rounded-md border border-[#c8d9f3] px-3 py-1.5 text-xs font-semibold text-[#004AAD] transition hover:bg-[#f5f9ff]"
                type="submit"
              >
                Logout
              </button>
            </form>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-[#d7e5f8] bg-white/95 backdrop-blur md:hidden">
        <div className="px-4 py-3">
          <div className="flex items-start justify-between gap-2">
            <Link href="/pipeline" className="inline-flex flex-col items-start">
              <Image src="/logo.jpg" alt="Hiring HQ" width={170} height={50} className="h-8 w-auto" />
              <span className="mt-0.5 text-sm font-extrabold tracking-[0.08em] text-[#004AAD]">HIRING HQ</span>
            </Link>
            <form action="/api/auth/logout" method="post">
              <button className="rounded-md border border-[#c8d9f3] px-2 py-1 text-[11px] font-semibold text-[#004AAD]" type="submit">
                Logout
              </button>
            </form>
          </div>
          <nav className="mt-2 flex flex-wrap gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex items-center gap-1 rounded-md border border-[#d7e5f8] bg-[#f8fbff] px-2 py-1 text-[11px] font-semibold text-[#004AAD]"
              >
                {item.label}
                {item.showPending && resolvedPendingManualCount > 0 ? (
                  <span className="rounded-full bg-red-600 px-1 py-0.5 text-[9px] font-semibold text-white">{resolvedPendingManualCount}</span>
                ) : null}
              </Link>
            ))}
          </nav>
        </div>
      </header>
    </>
  );
}
