"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Building2, FileText, Gavel, LayoutDashboard, ListTree, LogOut, Menu, ShieldCheck, Tag, X } from "lucide-react";
import { cn } from "@findit-mm/ui/cn";
import { Button } from "@findit-mm/ui/button";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/moderation", label: "Moderation", icon: Gavel },
  { href: "/businesses", label: "Businesses", icon: Building2 },
  { href: "/catalog/cities", label: "Cities", icon: ListTree },
  { href: "/catalog/townships", label: "Townships", icon: ListTree },
  { href: "/catalog/categories", label: "Categories", icon: Tag },
  { href: "/catalog/services", label: "Services", icon: Tag },
  { href: "/audit-log", label: "Audit Log", icon: FileText },
  { href: "/admins", label: "Admins", icon: ShieldCheck },
];

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2">
      <span className="inline-flex size-8 items-center justify-center rounded-md bg-brand-500 text-white">
        <ShieldCheck className="size-4" />
      </span>
      <span className="font-semibold">FindIt Admin</span>
    </Link>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // Close the mobile drawer whenever navigation happens.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <>
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4 md:hidden">
        <button
          type="button"
          aria-label="Open navigation"
          className="inline-flex size-9 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100"
          onClick={() => setOpen(true)}
        >
          <Menu className="size-5" />
        </button>
        <Brand />
      </header>

      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 md:hidden"
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar: off-canvas drawer below md, static column from md up */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white transition-transform duration-200 md:static md:z-auto md:h-screen md:translate-x-0 md:transition-none",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
          <Brand />
          <button
            type="button"
            aria-label="Close navigation"
            className="inline-flex size-9 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 md:hidden"
            onClick={() => setOpen(false)}
          >
            <X className="size-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-2 py-4">
          <ul className="space-y-1">
            {NAV.map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      active ? "bg-brand-50 text-brand-700" : "text-slate-700 hover:bg-slate-100",
                    )}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="border-t border-slate-200 p-3">
          <Button variant="outline" className="w-full justify-start" onClick={handleLogout}>
            <LogOut className="size-4" />
            Log out
          </Button>
        </div>
      </aside>
    </>
  );
}
