"use client";

import { useLanguage } from "@/lib/i18n/LanguageProvider";
import Field from "@/components/common/Field";
import { useToast } from "@/components/common/Toast";
import DetailHeader from "@/components/layout/DetailHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { saveTestimonial, type Testimonial } from "@/lib/api/testimonials";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { useDirty } from "@/lib/useDirty";

/** Create or edit a parent's review shown on the shop's home page. */
export default function TestimonialForm({
  item,
}: {
  item: Testimonial | null;
}) {
  const router = useRouter();
  const { t } = useLanguage();
  const { run } = useToast();
  const quoteErrorId = useId();
  const nameErrorId = useId();
  const activeLabelId = useId();
  const quoteRef = useRef<HTMLTextAreaElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const [quote, setQuote] = useState(item?.quote ?? "");
  const [name, setName] = useState(item?.name ?? "");
  const [role, setRole] = useState(item?.role ?? "");
  const [rating, setRating] = useState(item?.rating ?? 5);
  const [sortOrder, setSortOrder] = useState(
    item ? String(item.sortOrder) : "0",
  );
  const [isActive, setIsActive] = useState(item?.isActive !== false);
  const [touched, setTouched] = useState(false);
  const { dirty } = useDirty({
    quote,
    name,
    role,
    rating,
    sortOrder,
    isActive,
  });

  const quoteError =
    touched && !quote.trim() ? t("tf.quoteRequired") : undefined;
  const nameError = touched && !name.trim() ? t("tf.nameRequired") : undefined;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!dirty) return;
    setTouched(true);
    if (!quote.trim()) return quoteRef.current?.focus();
    if (!name.trim()) return nameRef.current?.focus();
    const saved = await run(
      () =>
        saveTestimonial(item?.id ?? null, {
          quote: quote.trim(),
          name: name.trim(),
          role: role.trim(),
          rating,
          sortOrder: Number(sortOrder) || 0,
          isActive,
        }),
      item ? t("common.saved") : t("tf.added"),
    );
    if (saved) router.replace("/testimonials");
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <DetailHeader
        backHref="/testimonials"
        title={item ? t("tm.edit") : t("tm.add")}
        aside={
          <Button type="submit" className="h-10 px-5" disabled={!dirty}>
            {t("common.save")}
          </Button>
        }
      />

      <div className="space-y-4">
        <Field label={t("tf.quote")} error={quoteError} errorId={quoteErrorId}>
          <Textarea
            ref={quoteRef}
            value={quote}
            className="min-h-32"
            placeholder={t("tf.quotePlaceholder")}
            onChange={(e) => setQuote(e.target.value)}
            aria-invalid={Boolean(quoteError)}
            aria-describedby={quoteError ? quoteErrorId : undefined}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label={t("tf.name")} error={nameError} errorId={nameErrorId}>
            <Input
              ref={nameRef}
              value={name}
              placeholder={t("tf.namePlaceholder")}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? nameErrorId : undefined}
            />
          </Field>
          <Field label={t("tf.role")}>
            <Input
              value={role}
              placeholder={t("tf.rolePlaceholder")}
              onChange={(e) => setRole(e.target.value)}
            />
          </Field>
        </div>

        <Field label={t("tf.rating")}>
          <div
            className="flex gap-1"
            role="radiogroup"
            aria-label={t("tf.rating")}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={t("tf.stars", { n })}
                onClick={() => setRating(n)}
                className="grid size-10 place-items-center rounded-xl transition-colors hover:bg-muted"
              >
                <Star
                  className={cn(
                    "size-6",
                    n <= rating
                      ? "fill-amber-400 text-amber-400"
                      : "text-muted-foreground/40",
                  )}
                />
              </button>
            ))}
          </div>
        </Field>

        <Field label={t("tf.sortOrder")} hint={t("tf.sortOrderHint")}>
          <Input
            inputMode="numeric"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value.replace(/\D/g, ""))}
          />
        </Field>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white px-4 py-3">
          <span id={activeLabelId} className="text-[15px] font-bold">
            {t("tf.active")}
          </span>
          <Switch
            checked={isActive}
            onCheckedChange={setIsActive}
            aria-labelledby={activeLabelId}
          />
        </div>
      </div>
    </form>
  );
}
