"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { title: "Instructor Dashboard", href: "/instructors" },
  { title: "Registry", href: "/instructors/registry" },
  { title: "Others", href: "/instructors/others" },
  { title: "Active", href: "/instructors/active" },
  { title: "Temporarily Unavailable", href: "/instructors/unavailable" },
  { title: "Transferred", href: "/instructors/transferred" },
  { title: "Retired", href: "/instructors/retired" },
  { title: "Qualifications", href: "/instructors/qualifications" },
  { title: "Specializations", href: "/instructors/specializations" },
  { title: "Appointments", href: "/instructors/appointments" },
  { title: "Reports", href: "/instructors/reports" },
  { title: "Audit Trail", href: "/instructors/audit", adminOnly: true },
] as const;

export function InstructorNav({ role }: { role: string }) {
  const pathname = usePathname();
  const items = ITEMS.filter((item) => !("adminOnly" in item && item.adminOnly) || role === "admin");

  return (
    <nav
      aria-label="Instructor pages"
      className="flex flex-wrap gap-1.5 rounded-2xl border border-highlight/30 bg-card/90 p-1.5 shadow-sm"
    >
      {items.map((item) => {
        const profile = /^\/instructors\/\d+/.test(pathname);
        const active =
          item.href === "/instructors"
            ? pathname === "/instructors"
            : item.href === "/instructors/registry" && profile
            ? true
            : item.href === "/instructors/others"
              ? pathname === "/instructors/others" || pathname.startsWith("/instructors/others/")
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative isolate overflow-hidden rounded-xl px-3 py-1.5 text-sm font-medium tracking-wide transition-all duration-300 ease-out",
              active
                ? "bg-primary text-primary-foreground shadow-[0_8px_18px_-10px_var(--primary)]"
                : "text-maroon hover:-translate-y-0.5 hover:text-maroon-strong hover:shadow-[0_10px_20px_-14px_var(--highlight)]",
            )}
          >
            {!active && (
              <span
                aria-hidden
                className="absolute inset-0 -z-10 origin-bottom scale-y-0 rounded-xl bg-highlight-soft transition-transform duration-300 ease-out group-hover:scale-y-100"
              />
            )}
            <span className="relative">{item.title}</span>
            {!active && (
              <span
                aria-hidden
                className="absolute inset-x-3 bottom-1 h-0.5 origin-center scale-x-0 rounded-full bg-gradient-to-r from-highlight-deep via-highlight to-maroon transition-transform duration-300 ease-out group-hover:scale-x-100"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
