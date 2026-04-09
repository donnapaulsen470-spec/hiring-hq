import Image from "next/image";

export function CareersNav() {
  return (
    <nav className="sticky top-0 z-30 border-b border-[#d7e5f8] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center px-4 py-4 sm:px-6 lg:px-8">
        <Image
          src="/logo.jpg"
          alt="Hiring HQ"
          width={120}
          height={40}
          className="h-8 w-auto sm:h-10"
        />
      </div>
    </nav>
  );
}
