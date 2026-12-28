"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/common/States";
import DetailHeader from "@/components/layout/DetailHeader";
import Field from "@/components/common/Field";
import { useConfirm } from "@/components/common/Confirm";
import { useToast } from "@/components/common/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  createTestimonial,
  deleteTestimonial,
  getTestimonials,
  updateTestimonial,
  type Testimonial,
  type TestimonialInput,
} from "@/lib/api/testimonials";
import { useApi } from "@/lib/useApi";
import { cn } from "@/lib/utils";

/** `null`: adding a new one. */
type Editing = Testimonial | null | undefined;

function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span
      className={cn("flex shrink-0 gap-0.5 text-amber-400", className)}
      aria-label={`${rating}/5`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn(
            "size-3.5",
            n <= rating ? "fill-current" : "opacity-30",
          )}
        />
      ))}
    </span>
  );
}

export default function TestimonialsPage() {
  const { t } = useLanguage();
  const confirm = useConfirm();
  const toast = useToast();
  const { data, error, reload } = useApi(getTestimonials);
  const [editing, setEditing] = useState<Editing>(undefined);

  async function remove(item: Testimonial) {
    const ok = await confirm({
      title: t("tm.deleteTitle"),
      description: `${item.name}. ${t("common.irreversible")}`,
      confirmLabel: t("common.delete"),
      tone: "danger",
    });
    if (!ok) return;
    if (await toast.run(() => deleteTestimonial(item.id), t("tm.deleted")))
      reload();
  }

  return (
    <>
      <DetailHeader
        backHref="/profile"
        title={t("tm.title")}
        aside={
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="flex shrink-0 items-center gap-1 rounded-full bg-primary-soft px-3.5 py-2 text-sm font-bold text-primary-ink transition-colors hover:bg-primary/15"
          >
            <Plus className="size-4" strokeWidth={2.6} />
            {t("common.add")}
          </button>
        }
      />
      <p className="-mx-4 -mt-4 border-b border-border px-4 py-4 text-sm text-muted-foreground">
        {t("tm.desc")}
      </p>

      {error && !data ? (
        <div className="pt-4">
          <ErrorState error={error} onRetry={reload} />
        </div>
      ) : !data ? (
        <LoadingState />
      ) : data.length === 0 ? (
        <div className="pt-4">
          <EmptyState title={t("tm.empty")} />
        </div>
      ) : (
        <ul className="-mx-4 divide-y divide-border border-b border-border bg-white">
          {data.map((item) => (
            <li
              key={item.id}
              className={cn(
                "flex items-start gap-2 px-4 py-3.5",
                !item.isActive && "bg-muted/40",
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <p className="min-w-0 text-[15px] font-semibold">
                    {item.name}
                  </p>
                  <Stars rating={item.rating} />
                  {!item.isActive && (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
                      {t("tm.hidden")}
                    </span>
                  )}
                </div>
                {item.role && (
                  <p className="text-xs text-muted-foreground">{item.role}</p>
                )}
                <p className="mt-1 line-clamp-3 text-sm text-foreground/80">
                  {item.quote}
                </p>
              </div>
              <div className="-my-1 -mr-2 flex shrink-0">
                <button
                  type="button"
                  onClick={() => setEditing(item)}
                  aria-label={`${t("common.edit")}: ${item.name}`}
                  className="grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-primary-ink"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(item)}
                  aria-label={`${t("common.delete")}: ${item.name}`}
                  className="grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing !== undefined && (
        <TestimonialSheet
          item={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            reload();
          }}
        />
      )}
    </>
  );
}

const draftOf = (item: Testimonial | null) => ({
  quote: item?.quote ?? "",
  name: item?.name ?? "",
  role: item?.role ?? "",
  rating: item?.rating ?? 5,
  sortOrder: String(item?.sortOrder ?? 0),
  isActive: item?.isActive ?? true,
});

type Draft = ReturnType<typeof draftOf>;

/** Bottom sheet that adds a testimonial (`item` null) or edits one. */
function TestimonialSheet({
  item,
  onClose,
  onSaved,
}: {
  item: Testimonial | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  const toast = useToast();
  const titleId = useId();
  const quoteErrorId = useId();
  const nameErrorId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [initial] = useState(() => draftOf(item));
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<{ quote?: string; name?: string }>({});
  const [saving, setSaving] = useState(false);
  const dirty = (Object.keys(initial) as (keyof Draft)[]).some(
    (k) => draft[k] !== initial[k],
  );

  useEffect(() => {
    dialogRef.current?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  function edit<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (key === "quote" || key === "name")
      setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!dirty || saving) return;
    const input: TestimonialInput = {
      quote: draft.quote.trim(),
      name: draft.name.trim(),
      role: draft.role.trim() || null,
      rating: draft.rating,
      sortOrder: Math.round(Number(draft.sortOrder) || 0),
      isActive: draft.isActive,
    };
    const problems = {
      quote: input.quote ? undefined : t("tm.quoteRequired"),
      name: input.name ? undefined : t("tm.nameRequired"),
    };
    if (problems.quote || problems.name) return setErrors(problems);
    setSaving(true);
    const ok = await toast.run(
      () =>
        item ? updateTestimonial(item.id, input) : createTestimonial(input),
      item ? t("common.saved") : t("tm.added"),
    );
    setSaving(false);
    if (ok) onSaved();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // A tap on the backdrop lands on the dialog itself, not its content.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="inset-x-0 bottom-0 top-auto mx-auto mb-0 mt-auto max-h-[90dvh] w-full max-w-md overflow-hidden rounded-t-3xl bg-white p-0 text-foreground shadow-soft outline-none transition duration-200 ease-out backdrop:bg-black/40 starting:open:translate-y-8 starting:open:opacity-0"
    >
      <form
        onSubmit={save}
        noValidate
        className="flex max-h-[90dvh] flex-col pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3"
      >
        <div className="mx-auto mb-4 h-1 w-10 shrink-0 rounded-full bg-border" />
        <h2 id={titleId} className="px-5 text-lg font-bold">
          {item ? t("tm.editTitle") : t("tm.addTitle")}
        </h2>

        <div className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-1">
          <Field
            label={t("tm.quote")}
            error={errors.quote}
            errorId={quoteErrorId}
          >
            <Textarea
              value={draft.quote}
              onChange={(e) => edit("quote", e.target.value)}
              placeholder={t("tm.quote")}
              autoFocus={!item}
              aria-invalid={Boolean(errors.quote)}
              aria-describedby={errors.quote ? quoteErrorId : undefined}
            />
          </Field>
          <Field label={t("tm.name")} error={errors.name} errorId={nameErrorId}>
            <Input
              value={draft.name}
              onChange={(e) => edit("name", e.target.value)}
              placeholder={t("tm.name")}
              maxLength={255}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? nameErrorId : undefined}
            />
          </Field>
          <Field label={t("tm.role")}>
            <Input
              value={draft.role}
              onChange={(e) => edit("role", e.target.value)}
              placeholder={t("tm.role")}
              maxLength={255}
            />
          </Field>

          <div role="group" aria-label={t("tm.rating")}>
            <span className="mb-1.5 block text-sm text-muted-foreground">
              {t("tm.rating")}
            </span>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={n === draft.rating}
                  aria-label={`${n}/5`}
                  onClick={() => edit("rating", n)}
                  className="grid size-10 place-items-center rounded-full text-amber-400 transition-colors hover:bg-amber-50"
                >
                  <Star
                    className={cn(
                      "size-6",
                      n <= draft.rating ? "fill-current" : "opacity-30",
                    )}
                  />
                </button>
              ))}
            </div>
          </div>

          <Field label={t("tm.sortOrder")} hint={t("tm.sortOrderHint")}>
            <Input
              type="number"
              inputMode="numeric"
              value={draft.sortOrder}
              onChange={(e) => edit("sortOrder", e.target.value)}
              placeholder={t("tm.sortOrder")}
            />
          </Field>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border px-4 py-3">
            <div className="min-w-0">
              <p className="text-[15px] font-semibold">{t("tm.active")}</p>
              <p className="text-xs text-muted-foreground">
                {t("tm.activeHint")}
              </p>
            </div>
            <Switch
              checked={draft.isActive}
              onCheckedChange={(v) => edit("isActive", v)}
              aria-label={t("tm.active")}
            />
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2 px-5 pt-3">
          <Button
            type="button"
            variant="outline"
            className="h-12"
            onClick={onClose}
          >
            {t("common.cancel")}
          </Button>
          <Button type="submit" className="h-12" disabled={!dirty || saving}>
            {t("common.save")}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
