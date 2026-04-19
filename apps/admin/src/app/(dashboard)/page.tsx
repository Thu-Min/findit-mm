"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Building2, Gavel, ListTree } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ModerationQueue {
  pendingReports: unknown[];
  pendingClaims: unknown[];
}

export default function DashboardHome() {
  const { data, isLoading } = useQuery<ModerationQueue>({
    queryKey: ["moderation-queue"],
    queryFn: () => apiClient.get("/admin/moderation/queue"),
  });

  const reportCount = data?.pendingReports.length ?? 0;
  const claimCount = data?.pendingClaims.length ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Overview</h1>
        <p className="text-sm text-slate-500">Platform moderation and administrative tools.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Pending Reports"
          value={isLoading ? "…" : reportCount}
          icon={<Gavel className="size-5 text-brand-500" />}
          href="/moderation"
        />
        <StatCard
          title="Pending Claims"
          value={isLoading ? "…" : claimCount}
          icon={<Building2 className="size-5 text-brand-500" />}
          href="/moderation"
        />
        <StatCard
          title="Catalog"
          value="Manage"
          icon={<ListTree className="size-5 text-brand-500" />}
          href="/catalog/cities"
        />
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, href }: { title: string; value: string | number; icon: React.ReactNode; href: string }) {
  return (
    <Link href={href} className="block">
      <Card className="transition-colors hover:border-brand-300">
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
          <CardTitle className="text-sm font-medium text-slate-600">{title}</CardTitle>
          {icon}
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-semibold">{value}</div>
        </CardContent>
      </Card>
    </Link>
  );
}
