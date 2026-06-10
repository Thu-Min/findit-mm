"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { Button } from "@findit-mm/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@findit-mm/ui/card";
import { Input } from "@findit-mm/ui/input";
import { Label } from "@findit-mm/ui/label";
import type { InviteAdminRequest, InviteAdminResponse } from "@findit-mm/types";

export default function AdminsPage() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      apiClient.post<InviteAdminResponse>(
        "/admin/admins/invite",
        { email, name } satisfies InviteAdminRequest,
      ),
    onSuccess: (data) => {
      setMessage(`Invited ${data.name} <${data.email}> — they can now log in with their email.`);
      setEmail("");
      setName("");
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Admins</h1>
        <p className="text-sm text-slate-500">Invite a teammate to moderate the platform.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Invite new admin</CardTitle>
          <CardDescription>
            Creates an ADMIN user record. The person can log in with an OTP sent to this email.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (email && name) mutation.mutate();
            }}
            className="grid gap-4 md:max-w-md"
          >
            <div className="space-y-1">
              <Label htmlFor="invite-name">Name</Label>
              <Input id="invite-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="invite-email">Email</Label>
              <Input id="invite-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {mutation.error instanceof Error && (
              <p className="text-sm text-red-600">{mutation.error.message}</p>
            )}
            {message && <p className="text-sm text-green-700">{message}</p>}
            <Button type="submit" disabled={mutation.isPending || !email || !name}>
              Send invite
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
