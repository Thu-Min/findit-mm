"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface AuditEntry {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; name: string };
}

const PAGE_SIZE = 50;

export default function AuditLogPage() {
  const [page, setPage] = useState(0);
  const { data, isLoading } = useQuery<AuditEntry[]>({
    queryKey: ["audit-log", page],
    queryFn: () => apiClient.get(`/admin/audit-log?limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Audit log</h1>
        <p className="text-sm text-slate-500">Every admin action on the platform.</p>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Details</TableHead>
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
              {data?.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="text-xs text-slate-500">
                    {new Date(entry.createdAt).toLocaleString()}
                  </TableCell>
                  <TableCell>{entry.actor.name}</TableCell>
                  <TableCell>
                    <Badge variant="brand">{entry.action}</Badge>
                  </TableCell>
                  <TableCell className="text-xs">
                    {entry.targetType} / {entry.targetId.slice(0, 8)}…
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-xs text-slate-600">
                    {entry.details ? JSON.stringify(entry.details) : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <div className="flex items-center justify-between">
        <Button variant="outline" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
          Previous
        </Button>
        <span className="text-sm text-slate-500">Page {page + 1}</span>
        <Button
          variant="outline"
          disabled={!data || data.length < PAGE_SIZE}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
