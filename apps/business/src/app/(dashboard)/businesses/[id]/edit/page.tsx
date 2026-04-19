"use client";

import { use, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { Button } from "@findit-mm/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@findit-mm/ui/card";
import { Input } from "@findit-mm/ui/input";
import { Label } from "@findit-mm/ui/label";
import { Textarea } from "@findit-mm/ui/textarea";
import { MultiSelect, Option } from "@findit-mm/ui/multi-select";

interface BusinessDetail {
  id: string;
  name: string;
  description: string | null;
  email: string | null;
  phone: string | null;
  address: string;
  profilePictureUrl: string | null;
  businessCategories: Array<{ category: { id: string; name: string } }>;
  businessServices: Array<{ service: { id: string; name: string } }>;
}

export default function EditBusinessPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();

  const detailQuery = useQuery<{ business: BusinessDetail }>({
    queryKey: ["business-dashboard", id],
    queryFn: () => apiClient.get(`/business/businesses/${id}/dashboard`),
  });
  const categoriesQuery = useQuery<Option[]>({
    queryKey: ["categories"],
    queryFn: () => apiClient.get("/user/categories"),
  });
  const servicesQuery = useQuery<Option[]>({
    queryKey: ["services"],
    queryFn: () => apiClient.get("/user/services"),
  });

  const [form, setForm] = useState({
    name: "",
    description: "",
    email: "",
    phone: "",
    address: "",
    profilePictureUrl: "",
  });
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [serviceIds, setServiceIds] = useState<string[]>([]);

  useEffect(() => {
    const b = detailQuery.data?.business;
    if (!b) return;
    setForm({
      name: b.name,
      description: b.description ?? "",
      email: b.email ?? "",
      phone: b.phone ?? "",
      address: b.address,
      profilePictureUrl: b.profilePictureUrl ?? "",
    });
    setCategoryIds(b.businessCategories.map((bc) => bc.category.id));
    setServiceIds(b.businessServices.map((bs) => bs.service.id));
  }, [detailQuery.data]);

  const mutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/business/businesses/${id}/update`, {
        name: form.name,
        description: form.description || undefined,
        email: form.email || undefined,
        phone: form.phone || undefined,
        address: form.address,
        profilePictureUrl: form.profilePictureUrl || undefined,
        categoryIds,
        serviceIds,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["business-dashboard", id] });
      router.push(`/businesses/${id}`);
    },
  });

  if (detailQuery.isLoading) return <p className="text-sm text-slate-500">Loading…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Edit business</h1>
        <p className="text-sm text-slate-500">Update your public listing.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
          <CardDescription>Changes are reflected immediately to visitors.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Name">
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field label="Address">
                <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </Field>
              <Field label="Email">
                <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </Field>
              <Field label="Phone">
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </Field>
            </div>
            <Field label="Description">
              <Textarea
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </Field>
            <Field label="Profile picture URL">
              <Input
                value={form.profilePictureUrl}
                onChange={(e) => setForm({ ...form, profilePictureUrl: e.target.value })}
              />
            </Field>
            <MultiSelect
              label="Categories"
              options={categoriesQuery.data ?? []}
              selected={categoryIds}
              onChange={setCategoryIds}
            />
            <MultiSelect
              label="Services"
              options={servicesQuery.data ?? []}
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
              <Button type="submit" disabled={mutation.isPending}>
                Save changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
