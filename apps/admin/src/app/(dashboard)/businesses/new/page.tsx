"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiClient } from "@/lib/api-client";
import { Button } from "@findit-mm/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@findit-mm/ui/card";
import { Input } from "@findit-mm/ui/input";
import { Label } from "@findit-mm/ui/label";
import { Textarea } from "@findit-mm/ui/textarea";
import { MultiSelect } from "@findit-mm/ui/multi-select";
import { useState } from "react";
import type {
  CreateBusinessRequest,
  CreateBusinessResponse,
  ListCategoriesResponse,
  ListServicesResponse,
  ListTownshipsResponse,
} from "@findit-mm/types";

const schema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(2000).optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().max(50).optional(),
  address: z.string().min(1).max(500),
  townshipId: z.string().uuid(),
});

type Form = z.infer<typeof schema>;

export default function NewBusinessPage() {
  const router = useRouter();
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [serviceIds, setServiceIds] = useState<string[]>([]);

  const { register, handleSubmit, formState } = useForm<Form>({ resolver: zodResolver(schema) });
  const { data: townships } = useQuery<ListTownshipsResponse>({
    queryKey: ["townships"],
    queryFn: () => apiClient.get("/user/townships"),
  });
  const { data: categories } = useQuery<ListCategoriesResponse>({
    queryKey: ["categories"],
    queryFn: () => apiClient.get("/user/categories"),
  });
  const { data: services } = useQuery<ListServicesResponse>({
    queryKey: ["services"],
    queryFn: () => apiClient.get("/user/services"),
  });

  const mutation = useMutation({
    mutationFn: (body: Form & { categoryIds: string[]; serviceIds: string[] }) =>
      apiClient.post<CreateBusinessResponse>("/admin/businesses", {
        ...body,
        email: body.email || undefined,
      } satisfies CreateBusinessRequest),
    onSuccess: (data) => router.push(`/businesses/${data.id}`),
  });

  function submit(values: Form) {
    mutation.mutate({ ...values, categoryIds, serviceIds });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">New business</h1>
        <p className="text-sm text-slate-500">Seed a business listing.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
          <CardDescription>Required fields are marked with *</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(submit)} className="space-y-4">
            <Field label="Name *" error={formState.errors.name?.message}>
              <Input {...register("name")} />
            </Field>
            <Field label="Description" error={formState.errors.description?.message}>
              <Textarea {...register("description")} rows={4} />
            </Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Email" error={formState.errors.email?.message}>
                <Input type="email" {...register("email")} />
              </Field>
              <Field label="Phone" error={formState.errors.phone?.message}>
                <Input {...register("phone")} />
              </Field>
            </div>
            <Field label="Address *" error={formState.errors.address?.message}>
              <Input {...register("address")} />
            </Field>
            <Field label="Township *" error={formState.errors.townshipId?.message}>
              <select
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                {...register("townshipId")}
              >
                <option value="">Select…</option>
                {townships?.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
            <MultiSelect
              label="Categories"
              options={categories ?? []}
              selected={categoryIds}
              onChange={setCategoryIds}
            />
            <MultiSelect
              label="Services"
              options={services ?? []}
              selected={serviceIds}
              onChange={setServiceIds}
            />
            {mutation.error instanceof Error && (
              <p className="text-sm text-red-600">{mutation.error.message}</p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => router.back()}>
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending || categoryIds.length === 0}>
                Create
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, children, error }: { label: string; children: React.ReactNode; error?: string }) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
