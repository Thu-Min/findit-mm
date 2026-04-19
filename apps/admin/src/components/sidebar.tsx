"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2, FileText, Gavel, LayoutDashboard, ListTree, LogOut, ShieldCheck, Tag } from "lucide-react";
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

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <aside className="flex h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="flex h-16 items-center border-b border-slate-200 px-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="inline-flex size-8 items-center justify-center rounded-md bg-brand-500 text-white">
            <ShieldCheck className="size-4" />
          </span>
          <span className="font-semibold">FindIt Admin</span>
        </Link>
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
  );
}
