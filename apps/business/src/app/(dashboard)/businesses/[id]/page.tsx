"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { Badge } from "@findit-mm/ui/badge";
import { Button } from "@findit-mm/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@findit-mm/ui/card";
import { cn } from "@findit-mm/ui/cn";
import { ReviewsTab } from "./reviews-tab";

interface BusinessDetail {
  id: string;
  name: string;
  description: string | null;
  address: string;
  phone: string | null;
  email: string | null;
  status: "ACTIVE" | "SUSPENDED" | "REMOVED";
  averageRating: string | number;
  reviewCount: number;
  township: { id: string; name: string };
  businessCategories: Array<{ category: { id: string; name: string } }>;
  businessServices: Array<{ service: { id: string; name: string } }>;
}

type Tab = "overview" | "reviews" | "settings";

export default function BusinessDashboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [tab, setTab] = useState<Tab>("overview");

  const query = useQuery<{ business: BusinessDetail; recentReviews: unknown[] }>({
    queryKey: ["business-dashboard", id],
    queryFn: () => apiClient.get(`/business/businesses/${id}/dashboard`),
  });

  if (query.isLoading) return <p className="text-sm text-slate-500">Loading…</p>;
  const business = query.data?.business;
  if (!business) return <p className="text-sm text-slate-500">Business not found.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{business.name}</h1>
          <StatusBadge status={business.status} />
        </div>
        <Link href={`/businesses/${id}/edit`}>
          <Button variant="outline">
            <Pencil className="size-4" />
            Edit
          </Button>
        </Link>
      </div>

      <div className="flex gap-1 border-b border-slate-200">
        <TabButton active={tab === "overview"} onClick={() => setTab("overview")}>
          Overview
        </TabButton>
        <TabButton active={tab === "reviews"} onClick={() => setTab("reviews")}>
          Reviews ({business.reviewCount})
        </TabButton>
        <TabButton active={tab === "settings"} onClick={() => setTab("settings")}>
          Settings
        </TabButton>
      </div>

      {tab === "overview" && <OverviewTab business={business} />}
      {tab === "reviews" && <ReviewsTab businessId={id} />}
      {tab === "settings" && <SettingsTab businessId={id} />}
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "border-b-2 px-4 py-2 text-sm font-medium transition-colors",
        active ? "border-brand-500 text-brand-700" : "border-transparent text-slate-600 hover:text-slate-900",
      )}
    >
      {children}
    </button>
  );
}

function OverviewTab({ business }: { business: BusinessDetail }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader>
          <CardDescription>Average rating</CardDescription>
          <CardTitle className="text-3xl">{Number(business.averageRating).toFixed(1)}</CardTitle>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader>
          <CardDescription>Total reviews</CardDescription>
          <CardTitle className="text-3xl">{business.reviewCount}</CardTitle>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader>
          <CardDescription>Township</CardDescription>
          <CardTitle className="text-3xl">{business.township.name}</CardTitle>
        </CardHeader>
      </Card>

      <Card className="md:col-span-3">
        <CardHeader>
          <CardTitle>Listing information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <Row label="Address" value={business.address} />
          <Row label="Phone" value={business.phone ?? "—"} />
          <Row label="Email" value={business.email ?? "—"} />
          <Row label="Description" value={business.description ?? "—"} />
          <Row
            label="Categories"
            value={
              business.businessCategories.length
                ? business.businessCategories.map((c) => c.category.name).join(", ")
                : "—"
            }
          />
          <Row
            label="Services"
            value={
              business.businessServices.length
                ? business.businessServices.map((s) => s.service.name).join(", ")
                : "—"
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3">
      <div className="text-slate-500">{label}</div>
      <div className="text-slate-900 whitespace-pre-wrap">{value}</div>
    </div>
  );
}

function SettingsTab({ businessId }: { businessId: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Manage listing</CardTitle>
        <CardDescription>
          Update your business profile, hours, categories, and services.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Link href={`/businesses/${businessId}/edit`}>
          <Button>Open editor</Button>
        </Link>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: "ACTIVE" | "SUSPENDED" | "REMOVED" }) {
  if (status === "ACTIVE") return <Badge variant="success">Active</Badge>;
  if (status === "SUSPENDED") return <Badge variant="warning">Suspended</Badge>;
  return <Badge variant="danger">Removed</Badge>;
}
