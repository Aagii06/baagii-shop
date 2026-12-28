"use client";

import { useState } from "react";

import { useLanguage } from "@/lib/i18n/LanguageProvider";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/common/States";
import { useConfirm } from "@/components/common/Confirm";
import { useToast } from "@/components/common/Toast";
import DetailHeader from "@/components/layout/DetailHeader";
import { Button } from "@/components/ui/button";
import {
  deleteTestimonial,
  getTestimonials,
  type Testimonial,
} from "@/lib/api/testimonials";
import { useApi } from "@/lib/useApi";
import { Pencil, Plus, Star, Trash2 } from "lucide-react";
import Link from "next/link";

function Row({
  item,
  onChanged,
}: {
  item: Testimonial;
  onChanged: () => void;
}) {
  const { t } = useLanguage();
  const { run } = useToast();
  const confirm = useConfirm();
  const [deleting, setDeleting] = useState(false);

  async function onDelete() {
    const ok = await confirm({
      title: t("tm.deleteTitle"),
      description: t("tm.deleteDesc", { name: item.name }),
      confirmLabel: t("common.delete"),
      tone: "danger",
    });
    if (!ok) return;
    setDeleting(true);
    try {
      if (await run(() => deleteTestimonial(item.id), t("tm.deleted")))
        onChanged();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <li className="flex items-center gap-2 py-3.5">
      <span className="min-w-0 grow">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[15px] font-bold">{item.name}</span>
          <span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-amber-500">
            <Star className="size-3.5 fill-current" />
            {item.rating}
          </span>
        </span>
        <span className="mt-0.5 block truncate text-sm text-muted-foreground">
          {item.quote}
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
          {[item.role, item.isActive === false ? t("tm.hidden") : null]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <Button asChild variant="outline" size="icon-sm" className="shrink-0">
        <Link
          href={`/testimonials/${item.id}`}
          aria-label={t("tm.editAria", { name: item.name })}
          title={t("common.edit")}
        >
          <Pencil />
        </Link>
      </Button>
      <Button
        variant="danger"
        size="icon-sm"
        className="shrink-0"
        aria-label={t("tm.deleteAria", { name: item.name })}
        title={t("common.delete")}
        loading={deleting}
        onClick={onDelete}
      >
        <Trash2 />
      </Button>
    </li>
  );
}

/** "Эцэг эхчүүдийн сэтгэгдэл" shown on the shop's home page. */
export default function TestimonialsPage() {
  const { t } = useLanguage();
  const { data, error, reload } = useApi(getTestimonials);

  return (
    <>
      <DetailHeader
        backHref="/profile"
        title={t("tm.title")}
        aside={
          <Button asChild className="h-10 px-4">
            <Link href="/testimonials/new">
              <Plus />
              {t("common.add")}
            </Link>
          </Button>
        }
      />

      {error && !data ? (
        <div className="pt-4">
          <ErrorState error={error} onRetry={reload} />
        </div>
      ) : !data ? (
        <LoadingState />
      ) : data.length === 0 ? (
        <div className="pt-4">
          <EmptyState title={t("tm.empty")} description={t("tm.emptyHint")} />
        </div>
      ) : (
        <ul className="divide-y divide-border border-b border-border">
          {data.map((item) => (
            <Row key={item.id} item={item} onChanged={reload} />
          ))}
        </ul>
      )}
    </>
  );
}
