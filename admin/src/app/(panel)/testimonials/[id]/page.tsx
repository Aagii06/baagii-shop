"use client";

import { useLanguage } from "@/lib/i18n/LanguageProvider";
import TestimonialForm from "@/components/testimonials/TestimonialForm";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/common/States";
import DetailHeader from "@/components/layout/DetailHeader";
import { getTestimonial } from "@/lib/api/testimonials";
import { useApi } from "@/lib/useApi";
import { FileX } from "lucide-react";
import { useParams } from "next/navigation";

export default function EditTestimonialPage() {
  const { t } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useApi(
    () => getTestimonial(Number(id)),
    id,
  );

  if (data) return <TestimonialForm key={data.id} item={data} />;

  return (
    <>
      <DetailHeader backHref="/testimonials" title={t("tm.edit")} />
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <LoadingState variant="form" />
      ) : (
        <EmptyState icon={FileX} title={t("tm.notFound")} />
      )}
    </>
  );
}
