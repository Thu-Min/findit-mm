"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export interface ListItem {
  id: string;
  name: string;
}

export function SimpleNamedListPage<T extends ListItem>({
  title,
  description,
  listQueryKey,
  listPath,
  createPath,
  extraColumns,
  rightSlot,
}: {
  title: string;
  description: string;
  listQueryKey: string;
  listPath: string;
  createPath: string;
  extraColumns?: Array<{ header: string; render: (item: T) => ReactNode }>;
  rightSlot?: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");

  const { data, isLoading } = useQuery<T[]>({
    queryKey: [listQueryKey],
    queryFn: () => apiClient.get<T[]>(listPath),
  });

  const createMutation = useMutation({
    mutationFn: (newName: string) => apiClient.post(createPath, { name: newName }),
    onSuccess: () => {
      setName("");
      queryClient.invalidateQueries({ queryKey: [listQueryKey] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-sm text-slate-500">{description}</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Add new</CardTitle>
          <CardDescription>Creates a new catalog entry, logged to the audit trail.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) createMutation.mutate(name.trim());
            }}
            className="flex flex-wrap items-end gap-2"
          >
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name"
              className="w-64"
            />
            {rightSlot}
            <Button type="submit" disabled={createMutation.isPending || !name.trim()}>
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
                <TableHead>Name</TableHead>
                {extraColumns?.map((col) => (
                  <TableHead key={col.header}>{col.header}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={1 + (extraColumns?.length ?? 0)} className="text-center text-sm text-slate-500">
                    Loading…
                  </TableCell>
                </TableRow>
              )}
              {data?.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.name}</TableCell>
                  {extraColumns?.map((col) => (
                    <TableCell key={col.header}>{col.render(item)}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
