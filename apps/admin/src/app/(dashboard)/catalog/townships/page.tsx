"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface City {
  id: string;
  name: string;
}

interface Township {
  id: string;
  name: string;
  cityId: string;
}

export default function TownshipsPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [cityId, setCityId] = useState("");

  const citiesQuery = useQuery<City[]>({
    queryKey: ["cities"],
    queryFn: () => apiClient.get("/user/cities"),
  });
  const townshipsQuery = useQuery<Township[]>({
    queryKey: ["townships"],
    queryFn: () => apiClient.get("/user/townships"),
  });

  const createMutation = useMutation({
    mutationFn: () => apiClient.post("/admin/townships", { name: name.trim(), cityId }),
    onSuccess: () => {
      setName("");
      queryClient.invalidateQueries({ queryKey: ["townships"] });
    },
  });

  const cityById = new Map(citiesQuery.data?.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Townships</h1>
        <p className="text-sm text-slate-500">Subdivisions within each city.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add township</CardTitle>
          <CardDescription>Pick a city and give the township a name.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim() && cityId) createMutation.mutate();
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="space-y-1">
              <Label>City</Label>
              <select
                value={cityId}
                onChange={(e) => setCityId(e.target.value)}
                className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Select…</option>
                {citiesQuery.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} className="w-64" />
            </div>
            <Button type="submit" disabled={createMutation.isPending || !name.trim() || !cityId}>
              Add
            </Button>
          </form>
          {createMutation.error instanceof Error && (
            <p className="mt-2 text-sm text-red-600">{createMutation.error.message}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Township</TableHead>
                <TableHead>City</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {townshipsQuery.isLoading && (
                <TableRow>
                  <TableCell colSpan={2} className="text-center text-sm text-slate-500">
                    Loading…
                  </TableCell>
                </TableRow>
              )}
              {townshipsQuery.data?.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>{t.name}</TableCell>
                  <TableCell>{cityById.get(t.cityId) ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
