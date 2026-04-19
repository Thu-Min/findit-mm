"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PendingReport {
  id: string;
  targetType: "BUSINESS" | "REVIEW";
  targetId: string;
  reason: string;
  description: string | null;
  createdAt: string;
  user: { id: string; name: string };
}

interface PendingClaim {
  id: string;
  evidenceText: string;
  evidenceUrl: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string };
  business: { id: string; name: string };
}

export default function ModerationPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<{ pendingReports: PendingReport[]; pendingClaims: PendingClaim[] }>({
    queryKey: ["moderation-queue"],
    queryFn: () => apiClient.get("/admin/moderation/queue"),
  });

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["moderation-queue"] });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Moderation Queue</h1>
        <p className="text-sm text-slate-500">Review reports and claims requiring admin action.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Reports</CardTitle>
          <CardDescription>User-submitted flags on reviews and businesses.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading && <p className="text-sm text-slate-500">Loading…</p>}
          {data?.pendingReports.length === 0 && <p className="text-sm text-slate-500">No pending reports.</p>}
          {data?.pendingReports.map((r) => (
            <ReportRow key={r.id} report={r} onResolved={invalidate} />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Business Claims</CardTitle>
          <CardDescription>Users requesting ownership of a business listing.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading && <p className="text-sm text-slate-500">Loading…</p>}
          {data?.pendingClaims.length === 0 && <p className="text-sm text-slate-500">No pending claims.</p>}
          {data?.pendingClaims.map((c) => <ClaimRow key={c.id} claim={c} onResolved={invalidate} />)}
        </CardContent>
      </Card>
    </div>
  );
}

function ReportRow({ report, onResolved }: { report: PendingReport; onResolved: () => void }) {
  const [hideReason, setHideReason] = useState("");
  const resolveMutation = useMutation({
    mutationFn: (action: "RESOLVED" | "DISMISSED") =>
      apiClient.post(`/admin/moderation/reports/${report.id}/resolve`, { action }),
    onSuccess: onResolved,
  });
  const hideMutation = useMutation({
    mutationFn: () => apiClient.post(`/admin/moderation/reviews/${report.targetId}/hide`, { reason: hideReason }),
    onSuccess: () => {
      resolveMutation.mutate("RESOLVED");
      setHideReason("");
    },
  });

  return (
    <div className="rounded-md border border-slate-200 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="warning">{report.reason}</Badge>
        <Badge>{report.targetType}</Badge>
        <span className="text-sm text-slate-500">reported by {report.user.name}</span>
      </div>
      {report.description && <p className="mt-2 text-sm text-slate-700">{report.description}</p>}
      <p className="mt-1 text-xs text-slate-400">Target ID: {report.targetId}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => resolveMutation.mutate("DISMISSED")} disabled={resolveMutation.isPending}>
          Dismiss
        </Button>
        <Button size="sm" onClick={() => resolveMutation.mutate("RESOLVED")} disabled={resolveMutation.isPending}>
          Mark resolved
        </Button>
        {report.targetType === "REVIEW" && (
          <div className="flex items-center gap-2">
            <Input
              placeholder="Reason to hide review"
              value={hideReason}
              onChange={(e) => setHideReason(e.target.value)}
              className="h-8 w-56"
            />
            <Button
              size="sm"
              variant="danger"
              onClick={() => hideMutation.mutate()}
              disabled={hideReason.length < 3 || hideMutation.isPending}
            >
              Hide review + resolve
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function ClaimRow({ claim, onResolved }: { claim: PendingClaim; onResolved: () => void }) {
  const [rejectionReason, setRejectionReason] = useState("");
  const approveMutation = useMutation({
    mutationFn: () => apiClient.post(`/admin/moderation/claims/${claim.id}/resolve`, { action: "APPROVED" }),
    onSuccess: onResolved,
  });
  const rejectMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/admin/moderation/claims/${claim.id}/resolve`, {
        action: "REJECTED",
        rejectionReason,
      }),
    onSuccess: onResolved,
  });

  return (
    <div className="rounded-md border border-slate-200 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="brand">Claim</Badge>
        <span className="font-medium">{claim.business.name}</span>
        <span className="text-sm text-slate-500">
          by {claim.user.name} ({claim.user.email})
        </span>
      </div>
      <p className="mt-2 text-sm text-slate-700 whitespace-pre-wrap">{claim.evidenceText}</p>
      {claim.evidenceUrl && (
        <a href={claim.evidenceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-brand-600 underline">
          Evidence link
        </a>
      )}
      <div className="mt-3 space-y-2">
        <div className="flex items-center gap-2">
          <Label htmlFor={`reject-${claim.id}`} className="text-xs">Rejection reason</Label>
          <Input
            id={`reject-${claim.id}`}
            placeholder="Required to reject"
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            className="h-8"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="danger"
            onClick={() => rejectMutation.mutate()}
            disabled={rejectionReason.length < 3 || rejectMutation.isPending}
          >
            Reject
          </Button>
          <Button size="sm" onClick={() => approveMutation.mutate()} disabled={approveMutation.isPending}>
            Approve ownership
          </Button>
        </div>
      </div>
    </div>
  );
}
