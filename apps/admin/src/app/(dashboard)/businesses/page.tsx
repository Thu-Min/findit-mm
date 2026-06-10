"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { Badge } from "@findit-mm/ui/badge";
import { Button } from "@findit-mm/ui/button";
import { Input } from "@findit-mm/ui/input";
import { cn } from "@findit-mm/ui/cn";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@findit-mm/ui/table";

type BusinessStatus = "ACTIVE" | "SUSPENDED" | "REMOVED";

interface BusinessResult {
  id: string;
  name: string;
  address: string;
  status: BusinessStatus;
  isVerified: boolean;
  averageRating: string | number;
  reviewCount: number;
  township: { id: string; name: string; city: { id: string; name: string } };
  businessCategories?: Array<{ category: { id: string; name: string } }>;
}

const PAGE_SIZE = 20;

const STATUS_FILTERS: Array<{ label: string; value: BusinessStatus | "" }> = [
  { label: "All", value: "" },
  { label: "Active", value: "ACTIVE" },
  { label: "Suspended", value: "SUSPENDED" },
  { label: "Removed", value: "REMOVED" },
];

export default function BusinessesPage() {
  const [status, setStatus] = useState<BusinessStatus | "">("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [offset, setOffset] = useState(0);

  // Debounce the search box into the query param.
  useEffect(() => {
    const handle = setTimeout(() => {
      setQ(search.trim());
      setOffset(0);
    }, 350);
    return () => clearTimeout(handle);
  }, [search]);

  const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
  if (status) params.set("status", status);
  if (q) params.set("q", q);

  const { data, isLoading } = useQuery<{ results: BusinessResult[]; total: number }>({
    queryKey: ["admin-businesses", { status, q, offset }],
    queryFn: () => apiClient.get(`/admin/businesses?${params.toString()}`),
  });

  const total = data?.total ?? 0;
  const from = total === 0 ? 0 : offset + 1;
  const to = Math.min(offset + PAGE_SIZE, total);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Businesses</h1>
          <p className="text-sm text-slate-500">All listings on the platform.</p>
        </div>
        <Link href="/businesses/new">
          <Button>Create business</Button>
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={() => {
                setStatus(f.value);
                setOffset(0);
              }}
              className={cn(
                "rounded px-3 py-1.5 text-sm font-medium transition-colors",
                status === f.value ? "bg-brand-500 text-white" : "text-slate-600 hover:bg-slate-100",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Input
          placeholder="Search businesses…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full max-w-xs"
        />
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
            {!isLoading && data?.results.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-sm text-slate-500">
                  No businesses match these filters.
                </TableCell>
              </TableRow>
            )}
            {data?.results.map((b) => (
              <TableRow key={b.id}>
                <TableCell className="font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    {b.name}
                    {b.isVerified && (
                      <span title="Verified" className="inline-flex items-center text-brand-500">
                        <BadgeCheck className="size-4 shrink-0" />
                      </span>
                    )}
                  </span>
                </TableCell>
                <TableCell>
                  {b.township.name}, {b.township.city.name}
                </TableCell>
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-slate-500">
          {from}–{to} of {total}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={offset === 0}
            onClick={() => setOffset((o) => Math.max(0, o - PAGE_SIZE))}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={offset + PAGE_SIZE >= total}
            onClick={() => setOffset((o) => o + PAGE_SIZE)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: BusinessStatus }) {
  if (status === "ACTIVE") return <Badge variant="success">Active</Badge>;
  if (status === "SUSPENDED") return <Badge variant="warning">Suspended</Badge>;
  return <Badge variant="danger">Removed</Badge>;
}
