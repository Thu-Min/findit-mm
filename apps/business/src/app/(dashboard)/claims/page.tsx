"use client";

import { useQuery } from "@tanstack/react-query";
import type { ClaimStatus, ClaimStatusResponse } from "@findit-mm/types";
import { apiClient } from "@/lib/api-client";
import { Badge } from "@findit-mm/ui/badge";
import { Card, CardContent } from "@findit-mm/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@findit-mm/ui/table";

export default function ClaimsPage() {
  const { data, isLoading } = useQuery<ClaimStatusResponse>({
    queryKey: ["my-claims"],
    queryFn: () => apiClient.get("/business/claims"),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">My claims</h1>
        <p className="text-sm text-slate-500">Every ownership request you've submitted.</p>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Business</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Rejection reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-sm text-slate-500">
                    Loading…
                  </TableCell>
                </TableRow>
              )}
              {data?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-sm text-slate-500">
                    No claims yet.
                  </TableCell>
                </TableRow>
              )}
              {data?.map((claim) => (
                <TableRow key={claim.id}>
                  <TableCell className="font-medium">{claim.business.name}</TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {new Date(claim.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <ClaimStatusBadge status={claim.status} />
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">
                    {claim.rejectionReason ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
  if (status === "APPROVED") return <Badge variant="success">Approved</Badge>;
  if (status === "REJECTED") return <Badge variant="danger">Rejected</Badge>;
  return <Badge variant="warning">Pending</Badge>;
}
