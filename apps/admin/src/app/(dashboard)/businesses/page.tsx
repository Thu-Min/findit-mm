"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface BusinessResult {
  id: string;
  name: string;
  address: string;
  status: "ACTIVE" | "SUSPENDED" | "REMOVED";
  averageRating: string | number;
  reviewCount: number;
  township: { id: string; name: string };
  businessCategories?: Array<{ category: { id: string; name: string } }>;
}

export default function BusinessesPage() {
  const { data, isLoading } = useQuery<{ results: BusinessResult[]; total: number }>({
    queryKey: ["user-search", {}],
    queryFn: () => apiClient.get("/user/search?limit=100"),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Businesses</h1>
          <p className="text-sm text-slate-500">All listings on the platform.</p>
        </div>
        <Link href="/businesses/new">
          <Button>Create business</Button>
        </Link>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Township</TableHead>
              <TableHead>Rating</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-sm text-slate-500">
                  Loading…
                </TableCell>
              </TableRow>
            )}
            {data?.results.map((b) => (
              <TableRow key={b.id}>
                <TableCell className="font-medium">{b.name}</TableCell>
                <TableCell>{b.township.name}</TableCell>
                <TableCell>
                  {Number(b.averageRating).toFixed(1)} ({b.reviewCount})
                </TableCell>
                <TableCell>
                  <StatusBadge status={b.status} />
                </TableCell>
                <TableCell className="text-right">
                  <Link href={`/businesses/${b.id}`} className="text-sm text-brand-600 underline">
                    Edit
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: "ACTIVE" | "SUSPENDED" | "REMOVED" }) {
  if (status === "ACTIVE") return <Badge variant="success">Active</Badge>;
  if (status === "SUSPENDED") return <Badge variant="warning">Suspended</Badge>;
  return <Badge variant="danger">Removed</Badge>;
}
