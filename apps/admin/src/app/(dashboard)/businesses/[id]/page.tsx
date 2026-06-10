"use client";

import { use, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Star } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { Button } from "@findit-mm/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@findit-mm/ui/card";
import { Input } from "@findit-mm/ui/input";
import { Label } from "@findit-mm/ui/label";
import { Textarea } from "@findit-mm/ui/textarea";
import { Badge } from "@findit-mm/ui/badge";
import { MultiSelect, Option } from "@findit-mm/ui/multi-select";

interface BusinessDetail {
  id: string;
  name: string;
  description: string | null;
  email: string | null;
  phone: string | null;
  address: string;
  profilePictureUrl: string | null;
  status: "ACTIVE" | "SUSPENDED" | "REMOVED";
  isVerified: boolean;
  township: { id: string; name: string };
  businessCategories: Array<{ category: { id: string; name: string } }>;
  businessServices: Array<{ service: { id: string; name: string } }>;
}

interface AdminReviewResponse {
  id: string;
  text: string;
  status: "ACTIVE" | "HIDDEN";
  hiddenAt: string | null;
  createdAt: string;
}

interface AdminReview {
  id: string;
  rating: number;
  text: string;
  imageUrl: string | null;
  status: "ACTIVE" | "HIDDEN";
  hiddenAt: string | null;
  createdAt: string;
  user: { id: string; name: string; profilePictureUrl: string | null };
  response: AdminReviewResponse | null;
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

  const verifyMutation = useMutation({
    mutationFn: (isVerified: boolean) =>
      apiClient.patch(`/admin/businesses/${id}/verify`, { isVerified }),
    onMutate: async (isVerified) => {
      await queryClient.cancelQueries({ queryKey: ["business-detail", id] });
      const previous = queryClient.getQueryData<{ business: BusinessDetail }>(["business-detail", id]);
      if (previous) {
        queryClient.setQueryData(["business-detail", id], {
          ...previous,
          business: { ...previous.business, isVerified },
        });
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(["business-detail", id], context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["business-detail", id] }),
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
        {business.isVerified && (
          <Badge variant="brand" className="inline-flex items-center gap-1">
            <BadgeCheck className="size-3.5 shrink-0" />
            Verified
          </Badge>
        )}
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

      <Card>
        <CardHeader>
          <CardTitle>Verification</CardTitle>
          <CardDescription>Mark this listing as verified by the FindIt team.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          {business.isVerified ? (
            <Badge variant="brand" className="inline-flex items-center gap-1">
              <BadgeCheck className="size-3.5 shrink-0" />
              Verified
            </Badge>
          ) : (
            <Badge>Not verified</Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={verifyMutation.isPending}
            onClick={() => verifyMutation.mutate(!business.isVerified)}
          >
            {business.isVerified ? "Remove verification" : "Mark as verified"}
          </Button>
          {verifyMutation.error instanceof Error && (
            <p className="text-sm text-red-600">{verifyMutation.error.message}</p>
          )}
        </CardContent>
      </Card>

      <ReviewsSection businessId={id} />
    </div>
  );
}

const REVIEWS_PAGE_SIZE = 10;

function ReviewsSection({ businessId }: { businessId: string }) {
  const [offset, setOffset] = useState(0);
  const { data, isLoading } = useQuery<{ results: AdminReview[]; total: number }>({
    queryKey: ["admin-business-reviews", businessId, offset],
    queryFn: () =>
      apiClient.get(`/admin/businesses/${businessId}/reviews?limit=${REVIEWS_PAGE_SIZE}&offset=${offset}`),
  });

  const total = data?.total ?? 0;
  const from = total === 0 ? 0 : offset + 1;
  const to = Math.min(offset + REVIEWS_PAGE_SIZE, total);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reviews</CardTitle>
        <CardDescription>All reviews including hidden ones. Moderate reviews and owner responses.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading && <p className="text-sm text-slate-500">Loading…</p>}
        {!isLoading && data?.results.length === 0 && (
          <p className="text-sm text-slate-500">No reviews yet.</p>
        )}
        {data?.results.map((review) => (
          <ReviewRow key={review.id} review={review} businessId={businessId} />
        ))}
        {total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-sm text-slate-500">
              {from}–{to} of {total}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={offset === 0}
                onClick={() => setOffset((o) => Math.max(0, o - REVIEWS_PAGE_SIZE))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={offset + REVIEWS_PAGE_SIZE >= total}
                onClick={() => setOffset((o) => o + REVIEWS_PAGE_SIZE)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ReviewRow({ review, businessId }: { review: AdminReview; businessId: string }) {
  const queryClient = useQueryClient();

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["admin-business-reviews", businessId] });
  }

  return (
    <div className="rounded-md border border-slate-200 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{review.user.name}</span>
        <span className="inline-flex items-center gap-1 text-sm text-slate-600">
          <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" />
          {review.rating}
        </span>
        {review.status === "HIDDEN" && <Badge variant="danger">HIDDEN</Badge>}
        <span className="text-xs text-slate-400">{new Date(review.createdAt).toLocaleString()}</span>
      </div>
      <p className="mt-2 text-sm text-slate-700 whitespace-pre-wrap">{review.text}</p>

      {review.status === "ACTIVE" && (
        <HideWithReason
          label="Hide review"
          onHide={(reason) =>
            apiClient.post(`/admin/moderation/reviews/${review.id}/hide`, { reason })
          }
          onHidden={invalidate}
        />
      )}

      {review.response && (
        <div className="mt-3 rounded-md bg-slate-50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">Owner response</Badge>
            {review.response.status === "HIDDEN" && <Badge variant="danger">HIDDEN</Badge>}
            <span className="text-xs text-slate-400">
              {new Date(review.response.createdAt).toLocaleString()}
            </span>
          </div>
          <p className="mt-2 text-sm text-slate-700 whitespace-pre-wrap">{review.response.text}</p>
          {review.response.status === "ACTIVE" && (
            <HideWithReason
              label="Hide response"
              onHide={(reason) =>
                apiClient.patch(`/admin/responses/${review.response!.id}/hide`, { reason })
              }
              onHidden={invalidate}
            />
          )}
        </div>
      )}
    </div>
  );
}

function HideWithReason({
  label,
  onHide,
  onHidden,
}: {
  label: string;
  onHide: (reason: string) => Promise<unknown>;
  onHidden: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const hideMutation = useMutation({
    mutationFn: () => onHide(reason.trim()),
    onSuccess: () => {
      setOpen(false);
      setReason("");
      onHidden();
    },
  });

  if (!open) {
    return (
      <div className="mt-3">
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          {label}
        </Button>
      </div>
    );
  }

  const trimmed = reason.trim();

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Input
        placeholder="Reason (3–500 characters)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={500}
        className="h-8 w-full max-w-xs"
      />
      <Button
        size="sm"
        variant="danger"
        onClick={() => hideMutation.mutate()}
        disabled={trimmed.length < 3 || trimmed.length > 500 || hideMutation.isPending}
      >
        {label}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
        Cancel
      </Button>
      {hideMutation.error instanceof Error && (
        <p className="w-full text-sm text-red-600">{hideMutation.error.message}</p>
      )}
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
