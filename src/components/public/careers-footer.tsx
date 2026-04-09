import Image from "next/image";
import Link from "next/link";

import { CONTACT_EMAIL } from "@/lib/constants";

export function CareersFooter() {
  return (
    <footer className="border-t border-[#d7e5f8] bg-white/80">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <Image
                src="/logo.jpg"
                alt="Hiring HQ"
                width={32}
                height={32}
                className="rounded-md"
              />
              <span className="text-sm font-semibold text-[#0f172a]">Hiring HQ</span>
            </div>
            <p className="mt-3 max-w-xs text-sm text-slate-500">
              Performance marketing agency for D2C brands. Meta Ads, Google Ads, Amazon Ads, Quick
              Commerce.
            </p>
          </div>

          <div className="text-sm">
            <p className="font-semibold text-[#0f172a]">Get in touch</p>
            <Link
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-1 block text-[#004AAD] hover:underline"
            >
              {CONTACT_EMAIL}
            </Link>
            <p className="mt-3 text-slate-500">Hyderabad, India</p>
          </div>
        </div>

        <div className="mt-8 border-t border-[#e3edf9] pt-4 text-xs text-slate-400">
          © {new Date().getFullYear()} Hiring HQ. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
