"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { Button } from "@findit-mm/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@findit-mm/ui/card";
import { Input } from "@findit-mm/ui/input";
import { Label } from "@findit-mm/ui/label";
import { Textarea } from "@findit-mm/ui/textarea";

interface SearchHit {
  id: string;
  name: string;
  address: string;
  township: { id: string; name: string };
  averageRating: string | number;
  reviewCount: number;
}

export default function ClaimPage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<SearchHit | null>(null);
  const [evidenceText, setEvidenceText] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");

  const searchQuery = useQuery<{ results: SearchHit[] }>({
    queryKey: ["business-search", q],
    queryFn: () => apiClient.get(`/user/search?q=${encodeURIComponent(q)}&limit=20`),
    enabled: q.trim().length >= 2,
  });

  const claimMutation = useMutation({
    mutationFn: () =>
      apiClient.post("/business/claims", {
        businessId: selected!.id,
        evidenceText,
        evidenceUrl: evidenceUrl || undefined,
      }),
    onSuccess: () => router.push("/claims"),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Claim a business</h1>
        <p className="text-sm text-slate-500">
          Search for the business you operate and prove ownership with a short description.
        </p>
      </div>

      {!selected ? (
        <Card>
          <CardHeader>
            <CardTitle>Find your business</CardTitle>
            <CardDescription>Search by business name.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Serenity Spa" />
            {q.trim().length >= 2 && (
              <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                {searchQuery.isLoading && (
                  <p className="p-3 text-sm text-slate-500">Searching…</p>
                )}
                {searchQuery.data?.results.length === 0 && (
                  <p className="p-3 text-sm text-slate-500">No businesses found.</p>
                )}
                {searchQuery.data?.results.map((hit) => (
                  <button
                    key={hit.id}
                    onClick={() => setSelected(hit)}
                    className="w-full p-3 text-left hover:bg-slate-50"
                  >
                    <div className="font-medium">{hit.name}</div>
                    <div className="text-xs text-slate-500">
                      {hit.township.name} · {hit.address}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Prove ownership of {selected.name}</CardTitle>
            <CardDescription>
              Admin will review your claim. Include details only the owner would know.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                claimMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="rounded-md bg-slate-50 p-3 text-sm">
                <div className="font-medium">{selected.name}</div>
                <div className="text-slate-500">
                  {selected.township.name} · {selected.address}
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="evidence">Why you own this business *</Label>
                <Textarea
                  id="evidence"
                  rows={5}
                  minLength={10}
                  required
                  value={evidenceText}
                  onChange={(e) => setEvidenceText(e.target.value)}
                  placeholder="e.g. I am the owner. Our shop is next to the corner pharmacy, opened in 2019…"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="url">Evidence URL (optional)</Label>
                <Input
                  id="url"
                  value={evidenceUrl}
                  onChange={(e) => setEvidenceUrl(e.target.value)}
                  placeholder="Link to a photo of signage, license, etc."
                />
              </div>
              {claimMutation.error instanceof Error && (
                <p className="text-sm text-red-600">{claimMutation.error.message}</p>
              )}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setSelected(null)}>
                  Pick a different business
                </Button>
                <Button type="submit" disabled={claimMutation.isPending || evidenceText.length < 10}>
                  Submit claim
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
