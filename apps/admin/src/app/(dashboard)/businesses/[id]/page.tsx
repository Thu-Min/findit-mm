"use client";

import { use, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { MultiSelect, Option } from "@/components/multi-select";

interface BusinessDetail {
  id: string;
  name: string;
  description: string | null;
  email: string | null;
  phone: string | null;
  address: string;
  profilePictureUrl: string | null;
  status: "ACTIVE" | "SUSPENDED" | "REMOVED";
  township: { id: string; name: string };
  businessCategories: Array<{ category: { id: string; name: string } }>;
  businessServices: Array<{ service: { id: string; name: string } }>;
}

export default function BusinessDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const queryClient = useQueryClient();

  const businessQuery = useQuery<{ business: BusinessDetail }>({
    queryKey: ["business-detail", id],
    queryFn: () => apiClient.get(`/user/businesses/${id}/detail`),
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
    const b = businessQuery.data?.business;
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
  }, [businessQuery.data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/admin/businesses/${id}/update`, {
        name: form.name,
        description: form.description || undefined,
        email: form.email || undefined,
        phone: form.phone || undefined,
        address: form.address,
        profilePictureUrl: form.profilePictureUrl || undefined,
        categoryIds,
        serviceIds,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["business-detail", id] }),
  });

  const statusMutation = useMutation({
    mutationFn: (status: "ACTIVE" | "SUSPENDED" | "REMOVED") =>
      apiClient.post(`/admin/businesses/${id}/update`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["business-detail", id] }),
  });

  if (businessQuery.isLoading) return <p className="text-sm text-slate-500">Loading…</p>;
  const business = businessQuery.data?.business;
  if (!business) return <p className="text-sm text-slate-500">Business not found.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{business.name}</h1>
        <Badge variant={business.status === "ACTIVE" ? "success" : business.status === "SUSPENDED" ? "warning" : "danger"}>
          {business.status}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Edit listing</CardTitle>
          <CardDescription>Admin can update any business.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMutation.mutate();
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
            {updateMutation.error instanceof Error && (
              <p className="text-sm text-red-600">{updateMutation.error.message}</p>
            )}
            <div className="flex justify-end">
              <Button type="submit" disabled={updateMutation.isPending}>
                Save changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Status</CardTitle>
          <CardDescription>Control visibility and lifecycle.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => statusMutation.mutate("ACTIVE")}>
            Activate
          </Button>
          <Button variant="outline" onClick={() => statusMutation.mutate("SUSPENDED")}>
            Suspend
          </Button>
          <Button variant="danger" onClick={() => statusMutation.mutate("REMOVED")}>
            Remove
          </Button>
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
