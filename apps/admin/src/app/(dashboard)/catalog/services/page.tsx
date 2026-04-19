"use client";

import { SimpleNamedListPage } from "@/components/simple-list-page";

export default function ServicesPage() {
  return (
    <SimpleNamedListPage
      title="Services"
      description="Specific offerings a business can provide."
      listQueryKey="services"
      listPath="/user/services"
      createPath="/admin/services"
    />
  );
}
