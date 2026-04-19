"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { FilePlus } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@findit-mm/ui/card";
import { Badge } from "@findit-mm/ui/badge";
import { Button } from "@findit-mm/ui/button";

interface MyBusiness {
  id: string;
  name: string;
  address: string;
  status: "ACTIVE" | "SUSPENDED" | "REMOVED";
  averageRating: string | number;
  reviewCount: number;
  township: { id: string; name: string };
}

interface Claim {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason: string | null;
  business: { id: string; name: string };
  createdAt: string;
}

export default function MyBusinessesPage() {
  const businessesQuery = useQuery<MyBusiness[]>({
    queryKey: ["my-businesses"],
    queryFn: () => apiClient.get("/business/my-businesses"),
  });

  const claimsQuery = useQuery<Claim[]>({
    queryKey: ["my-claims"],
    queryFn: () => apiClient.get("/business/claims"),
  });

  const pendingClaims = claimsQuery.data?.filter((c) => c.status === "PENDING") ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">My businesses</h1>
          <p className="text-sm text-slate-500">Businesses you own and manage.</p>
        </div>
        <Link href="/claim">
          <Button>
            <FilePlus className="size-4" />
            Claim a business
          </Button>
        </Link>
      </div>

      {businessesQuery.isLoading && <p className="text-sm text-slate-500">Loading…</p>}

      {businessesQuery.data?.length === 0 && pendingClaims.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
            <h2 className="text-lg font-semibold">No businesses yet</h2>
            <p className="max-w-sm text-sm text-slate-500">
              Find the business you own in our directory and submit a claim. An admin will review and approve it.
            </p>
            <Link href="/claim">
              <Button>Claim your first business</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {businessesQuery.data && businessesQuery.data.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {businessesQuery.data.map((b) => (
            <Link key={b.id} href={`/businesses/${b.id}`} className="block">
              <Card className="transition-colors hover:border-brand-300">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-2">
                    <span>{b.name}</span>
                    <StatusBadge status={b.status} />
                  </CardTitle>
                  <CardDescription>
                    {b.township.name} · {b.address}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex items-center gap-6 text-sm text-slate-600">
                  <div>
                    <div className="text-xs text-slate-400">Rating</div>
                    <div className="text-xl font-semibold text-slate-900">
                      {Number(b.averageRating).toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Reviews</div>
                    <div className="text-xl font-semibold text-slate-900">{b.reviewCount}</div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {pendingClaims.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending claims</CardTitle>
            <CardDescription>Waiting for admin approval.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingClaims.map((claim) => (
              <div
                key={claim.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 p-3"
              >
                <div>
                  <div className="font-medium">{claim.business.name}</div>
                  <div className="text-xs text-slate-500">
                    Submitted {new Date(claim.createdAt).toLocaleDateString()}
                  </div>
                </div>
                <Badge variant="warning">Pending review</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: "ACTIVE" | "SUSPENDED" | "REMOVED" }) {
  if (status === "ACTIVE") return <Badge variant="success">Active</Badge>;
  if (status === "SUSPENDED") return <Badge variant="warning">Suspended</Badge>;
  return <Badge variant="danger">Removed</Badge>;
}
