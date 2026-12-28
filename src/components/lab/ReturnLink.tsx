import Link from "next/link";
import type { ReactNode } from "react";

/** The green terminal button the two dark pages lead back with. */
export function ReturnLink({ children }: { children: ReactNode }) {
  return (
    <Link
      href="/lab/"
      className="absolute top-8 left-8 z-50 inline-flex min-h-11 items-center rounded-md border border-green-500 bg-black/50 px-4 text-sm tracking-widest text-green-500 hover:bg-green-500 hover:text-black"
    >
      {"<"} {children}
    </Link>
  );
}
