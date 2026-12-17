"use client";

import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { EmptyState, ErrorState } from "@/components/common/States";
import DetailHeader from "@/components/layout/DetailHeader";
import { ProductEditorProvider } from "@/components/products/ProductEditor";
import {
  ProductFormSkeleton,
  ProductVariantsSkeleton,
} from "@/components/products/ProductFormSkeleton";
import { getAttrs } from "@/lib/api/attrs";
import { flattenCategories, getCategoryTree } from "@/lib/api/categories";
import { getPost } from "@/lib/api/posts";
import { useApi } from "@/lib/useApi";
import { PackageX } from "lucide-react";
import { useRouteId } from "@/lib/useRouteId";
import { useSelectedLayoutSegment } from "next/navigation";

async function loadEditor(id: number) {
  if (!Number.isInteger(id) || id <= 0)
    return { post: null, categories: [], catalogue: [] };
  const [post, tree, catalogue] = await Promise.all([
    getPost(id),
    getCategoryTree(),
    getAttrs(),
  ]);
  return { post, categories: flattenCategories(tree), catalogue };
}

// Shared by the form and its variants page so the draft survives moving between them.
export default function EditProductLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const id = useRouteId("id", 1);
  const { t } = useLanguage();
  const { data, error, reload } = useApi(() => loadEditor(Number(id)), id);
  const onVariants = useSelectedLayoutSegment() === "variants";

  if (data?.post) {
    return (
      <ProductEditorProvider
        key={data.post.id}
        post={data.post}
        categories={data.categories}
        catalogue={data.catalogue}
      >
        {children}
      </ProductEditorProvider>
    );
  }

  return (
    <>
      <DetailHeader
        backHref={onVariants ? `/products/${id}` : "/products"}
        title={onVariants ? t("products.variantsTitle") : t("products.edit")}
      />
      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        onVariants ? (
          <ProductVariantsSkeleton />
        ) : (
          <ProductFormSkeleton />
        )
      ) : (
        <EmptyState
          icon={PackageX}
          title={t("products.notFound")}
          description={t("products.idNotFound", { id })}
        />
      )}
    </>
  );
}
