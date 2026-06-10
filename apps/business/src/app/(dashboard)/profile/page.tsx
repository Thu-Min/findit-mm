"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { Button } from "@findit-mm/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@findit-mm/ui/card";
import { Input } from "@findit-mm/ui/input";
import { Label } from "@findit-mm/ui/label";

interface Profile {
  id: string;
  name: string;
  email: string;
  phoneNumber: string | null;
  profilePictureUrl: string | null;
}

export default function ProfilePage() {
  const queryClient = useQueryClient();
  const profileQuery = useQuery<Profile>({
    queryKey: ["profile"],
    queryFn: () => apiClient.get("/business/profile"),
  });

  const [form, setForm] = useState({ name: "", phoneNumber: "", profilePictureUrl: "" });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (profileQuery.data) {
      setForm({
        name: profileQuery.data.name,
        phoneNumber: profileQuery.data.phoneNumber ?? "",
        profilePictureUrl: profileQuery.data.profilePictureUrl ?? "",
      });
    }
  }, [profileQuery.data]);

  const mutation = useMutation({
    mutationFn: () =>
      apiClient.patch("/business/profile", {
        name: form.name,
        phoneNumber: form.phoneNumber || undefined,
        profilePictureUrl: form.profilePictureUrl || undefined,
      }),
    onSuccess: () => {
      setSaved(true);
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      setTimeout(() => setSaved(false), 2000);
    },
  });

  if (profileQuery.isLoading) return <p className="text-sm text-slate-500">Loading…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Profile</h1>
        <p className="text-sm text-slate-500">Your account details.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>Email is permanent; contact support to change it.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
            className="space-y-4"
          >
            <Field label="Email">
              <Input value={profileQuery.data?.email ?? ""} disabled />
            </Field>
            <Field label="Name">
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Phone number">
              <Input
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
              />
            </Field>
            <Field label="Profile picture URL">
              <Input
                value={form.profilePictureUrl}
                onChange={(e) => setForm({ ...form, profilePictureUrl: e.target.value })}
              />
            </Field>
            {mutation.error instanceof Error && (
              <p className="text-sm text-red-600">{mutation.error.message}</p>
            )}
            {saved && <p className="text-sm text-green-700">Saved.</p>}
            <div className="flex justify-end">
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
