"use client";

import { useLanguage } from "@/lib/i18n/LanguageProvider";
import Field from "@/components/common/Field";
import { useToast } from "@/components/common/Toast";
import DetailHeader from "@/components/layout/DetailHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Attr } from "@/lib/api/attrs";
import {
  createCategory,
  releaseParentAttrs,
  updateCategory,
  type Category,
} from "@/lib/api/categories";
import { MAX_ATTRS } from "@/lib/attributes";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import Link from "next/link";
import { useGoBack } from "@/lib/nav/goBack";
import { useId, useRef, useState } from "react";
import { useDirty } from "@/lib/useDirty";

/** "Хар, Цагаан, Саарал, Цайвар цэнхэр…" — tells apart attributes of the same name. */
function valuesPreview(attr: Attr) {
  const values = [...attr.values].sort((a, b) => a.orderNumber - b.orderNumber);
  return (
    values
      .slice(0, 4)
      .map((v) => v.value)
      .join(", ") + (values.length > 4 ? "…" : "")
  );
}

/**
 * Create or edit a category, and choose from the attribute catalogue what
 * its products vary by — the product form then asks for exactly those.
 * A new category goes at the top level, or under the row whose "add
 * subcategory" button opened the form; its parent is shown but never changed here.
 */
export default function CategoryForm({
  category,
  parentId: newParentId = null,
  catalogue,
  categories,
}: {
  /** `null` for a new category. */
  category: Category | null;
  /**
   * Where a new category goes: under this one, from a row's "add
   * subcategory" button; otherwise at the root.
   */
  parentId?: number | null;
  catalogue: Attr[];
  /** Every category, flattened — names the parent. */
  categories: (Category & { depth: number })[];
}) {
  const goBack = useGoBack();
  const { t } = useLanguage();
  const { run } = useToast();
  // The request is in flight: the save button spins and ignores more taps.
  const [saving, setSaving] = useState(false);
  const nameErrorId = useId();
  const nameRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(category?.name ?? "");
  const [nameTouched, setNameTouched] = useState(false);
  const parentId = category ? category.parentId : newParentId;
  const parent = categories.find((c) => c.id === parentId);
  // Only the last level picks what products vary by; a category with
  // subcategories leaves it to them.
  const isLeaf = !category || category.children.length === 0;
  // Ids gone from the catalogue are dropped: they have no card to turn them off.
  const [attrs, setAttrs] = useState<number[]>(() =>
    category && isLeaf
      ? category.attrs
          .map((attr) => attr.id)
          .filter((id) => catalogue.some((a) => a.id === id))
      : [],
  );
  const full = attrs.length >= MAX_ATTRS;
  // The save button stays off until something changes.
  const { dirty } = useDirty({ name, attrs });
  const nameOf = (id: number) =>
    catalogue.find((a) => a.id === id)?.name ?? `#${id}`;

  const nameError =
    nameTouched && !name.trim() ? t("cf.nameRequired") : undefined;

  function toggleAttr(id: number) {
    setAttrs((prev) =>
      prev.includes(id)
        ? prev.filter((k) => k !== id)
        : prev.length < MAX_ATTRS
          ? [...prev, id]
          : prev,
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!dirty || saving) return;
    setNameTouched(true);
    if (!name.trim()) {
      nameRef.current?.focus();
      return;
    }
    const input = {
      name: name.trim(),
      parentId,
      attrs: isLeaf ? attrs : [],
    };
    setSaving(true);
    const saved = await run(
      async () => {
        if (!category) {
          await createCategory(input);
          await releaseParentAttrs(parent);
          return;
        }
        await updateCategory(category, input);
      },
      category ? t("common.saved") : t("cf.added"),
    );
    if (saved) goBack("/categories");
    else setSaving(false);
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <DetailHeader
        backHref="/categories"
        title={
          category
            ? t("cat.edit")
            : parentId != null
              ? t("cat.addSub")
              : t("cat.add")
        }
        aside={
          <Button
            type="submit"
            className="h-10 px-5"
            disabled={!dirty}
            loading={saving}
          >
            {t("common.save")}
          </Button>
        }
      />

      <div className="space-y-4">
        <Field label={t("common.name")} error={nameError} errorId={nameErrorId}>
          <Input
            ref={nameRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => setNameTouched(true)}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? nameErrorId : undefined}
            required
          />
        </Field>

        {/* A plain new category is always top-level — nothing to show. */}
        {(category || parent) && (
          <Field label={t("cf.parent")}>
            <Input value={parent?.name ?? t("cf.topLevel")} disabled />
          </Field>
        )}

        <section className="space-y-3 rounded-2xl border border-border bg-white p-4">
          <div>
            <h2 className="text-[15px] font-bold">{t("cf.options")}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {isLeaf ? t("cf.optionsLeaf") : t("cf.optionsParent")}
            </p>
          </div>

          {isLeaf && (
            <>
              {catalogue.length === 0 ? (
                <p className="rounded-xl bg-muted px-3.5 py-3 text-sm text-muted-foreground">
                  {t("cf.optionsEmpty")}
                </p>
              ) : (
                <div
                  role="group"
                  aria-label={t("cf.optionsGroup")}
                  className="grid grid-cols-2 gap-2"
                >
                  {catalogue.map((attr) => {
                    const order = attrs.indexOf(attr.id);
                    const on = order !== -1;
                    return (
                      <button
                        key={attr.id}
                        type="button"
                        aria-pressed={on}
                        disabled={!on && full}
                        onClick={() => toggleAttr(attr.id)}
                        className={cn(
                          "flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors disabled:opacity-45",
                          on
                            ? "border-primary bg-primary-soft"
                            : "border-border bg-white hover:bg-muted",
                        )}
                      >
                        <span
                          className={cn(
                            "mt-px grid size-5 shrink-0 place-items-center rounded-full border font-mono text-[11px] font-bold",
                            on
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input",
                          )}
                        >
                          {on && order + 1}
                        </span>
                        <span className="min-w-0">
                          <span
                            className={cn(
                              "block text-sm font-bold",
                              on && "text-primary-ink",
                            )}
                          >
                            {attr.name}
                          </span>
                          <span className="block text-xs leading-snug text-muted-foreground">
                            {valuesPreview(attr)}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <p className="px-1 text-xs text-muted-foreground">
                {t("cf.order", { max: MAX_ATTRS })}{" "}
                <Link
                  href="/attrs"
                  className="font-semibold text-primary-ink underline-offset-4 hover:underline"
                >
                  {t("cf.orderLink")}
                </Link>
                {t("cf.orderEnd")}
              </p>

              {/* What the product form will ask for. */}
              <p className="flex items-start gap-2 rounded-xl bg-primary-soft/60 px-3.5 py-3 text-sm">
                <Check className="mt-0.5 size-4 shrink-0 text-primary-ink" />
                {attrs.length === 0 ? (
                  <span>
                    <b>{t("cf.noOptions")}</b> — {t("cf.noOptionsDesc")}
                  </span>
                ) : (
                  <span>
                    {t("cf.whenAdding")}{" "}
                    <b>
                      {attrs
                        .map((id) => t("cf.pickStep", { name: nameOf(id) }))
                        .join(" → ")}{" "}
                      → {t("cf.qtyPriceEnd")}
                    </b>
                  </span>
                )}
              </p>
            </>
          )}
        </section>
      </div>
    </form>
  );
}
