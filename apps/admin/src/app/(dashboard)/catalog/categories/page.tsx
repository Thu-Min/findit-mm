"use client";

import { SimpleNamedListPage } from "@/components/simple-list-page";

export default function CategoriesPage() {
  return (
    <SimpleNamedListPage
      title="Categories"
      description="Broad business classifications."
      listQueryKey="categories"
      listPath="/user/categories"
      createPath="/admin/categories"
    />
  );
}
