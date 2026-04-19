"use client";

import { SimpleNamedListPage } from "@/components/simple-list-page";

export default function CitiesPage() {
  return (
    <SimpleNamedListPage
      title="Cities"
      description="Top-level geographic groups for listings."
      listQueryKey="cities"
      listPath="/user/cities"
      createPath="/admin/cities"
    />
  );
}
