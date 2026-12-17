"use client";

import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { tr } from "@/lib/i18n/translations";
import { useConfirm } from "@/components/common/Confirm";
import DatePicker from "@/components/common/DatePicker";
import Field from "@/components/common/Field";
import { useToast } from "@/components/common/Toast";
import DetailHeader from "@/components/layout/DetailHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { RichTextEditor } from "@/components/common/RichTextEditor";
import StoreSelect from "@/components/stores/StoreSelect";
import { useAuth } from "@/lib/auth/AuthProvider";
import { deletePost, savePost } from "@/lib/api/posts";
import { getStores } from "@/lib/api/stores";
import { useApi } from "@/lib/useApi";
import { attrsSummary } from "@/lib/attributes";
import { formatQty, toNumber } from "@/lib/utils";
import { ChevronRight, Loader2, Lock, Palette, Tag } from "lucide-react";
import Link from "next/link";
import { useGoBack } from "@/lib/nav/goBack";
import { useId, useRef, useState } from "react";
import {
  hasDiscount,
  hasProductBasics,
  productErrors,
  saleErrors,
  useProductEditor,
  type ProductAttr,
  type VariantRow,
} from "./ProductEditor";
import CategoryPicker from "./CategoryPicker";
import ProductImages from "./ProductImages";

const digitsOnly = (value: string) => value.replace(/\D/g, "");

const ATTR_ICONS = { image: Palette, text: Tag };

/** "Өнгө, хэмжээ, тоо оруулах" */
const variantsTitle = (attrs: ProductAttr[]) =>
  tr("pf.variantsTitle", {
    attrs: attrsSummary(attrs.map((attr) => attr.name)),
  });

function variantsTotal(variants: VariantRow[]) {
  const sold = variants.filter((row) => !row.off);
  const total = sold.reduce((sum, row) => sum + toNumber(row.qty), 0);
  return tr("pf.variantsSummary", {
    count: sold.length,
    total: formatQty(total),
  });
}

/** Create or edit a product — the draft comes from `ProductEditorProvider`. */
export default function ProductForm() {
  const goBack = useGoBack();
  const { t } = useLanguage();
  const { run } = useToast();
  const { role, user } = useAuth();
  const confirm = useConfirm();
  const publishLabelId = useId();
  const nameErrorId = useId();
  const priceErrorId = useId();
  const saleErrorId = useId();
  const periodErrorId = useId();
  const storeId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  const saleRef = useRef<HTMLInputElement>(null);
  const saleStartRef = useRef<HTMLButtonElement>(null);
  const {
    post,
    categories,
    basePath,
    form,
    setField: set,
    attrs,
    variants,
    updateVariant,
    toPostInput,
    dirty,
    snapshot,
    markSaved,
  } = useProductEditor();
  const Icon = ATTR_ICONS[attrs[0]?.viewType ?? "text"];
  // Until values are picked, the product has one variant, stocked on this form.
  const picked = attrs.some((attr) => attr.values.length > 0);

  // A field's error shows once it has been left, or on a save attempt.
  const [touched, setTouched] = useState({ name: false, price: false });
  const errors = productErrors(form);
  const nameError = touched.name ? errors.name : undefined;
  const priceError = touched.price ? errors.price : undefined;
  // A sale price above the price shows at once; a missing period on save.
  const [saveTried, setSaveTried] = useState(false);
  // While saving (images upload first), the button is off and spins.
  const [saving, setSaving] = useState(false);
  const sale = saleErrors(form, attrs, variants);
  const periodError =
    saveTried || (form.saleStart && form.saleEnd) ? sale.salePeriod : undefined;
  const onSale = hasDiscount(form, attrs, variants);
  // With seller stores registered, a new product must go to one (it never moves later).
  const { data: stores } = useApi(getStores);
  const storeRequired = role === "admin" && !post && (stores?.length ?? 0) > 0;
  const storeError =
    storeRequired && saveTried && !form.storeId
      ? t("pf.storeRequired")
      : undefined;
  const storeErrorId = useId();

  /** Reveals every error and focuses the first bad field; `true` when there are none. */
  function validate() {
    setTouched({ name: true, price: true });
    if (errors.name) nameRef.current?.focus();
    else if (errors.price) priceRef.current?.focus();
    return !errors.name && !errors.price;
  }

  /** Like `validate`, and also the discount; tells what's wrong with the variants. */
  function validateAll() {
    setSaveTried(true);
    if (!validate()) return false;
    if (storeRequired && !form.storeId) {
      document.getElementById(storeId)?.focus();
      return false;
    }
    if (sale.salePrice) saleRef.current?.focus();
    else if (sale.salePeriod) saleStartRef.current?.focus();
    return !sale.salePrice && !sale.salePeriod && !sale.variants;
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || !dirty || !validateAll()) return;
    setSaving(true);
    const savedSnapshot = snapshot;
    const saved = await run(
      () => savePost(post?.id ?? null, toPostInput()),
      t("common.saved"),
    );
    if (saved && !post) goBack("/products");
    // A new product leaves the page; keep the button off until it does.
    else {
      if (saved) markSaved(savedSnapshot);
      setSaving(false);
    }
  }

  const [deleting, setDeleting] = useState(false);
  async function onDelete() {
    if (!post) return;
    const ok = await confirm({
      title: t("pf.deleteTitle"),
      description: t("pf.deleteDesc", { name: form.name }),
      confirmLabel: t("common.delete"),
      tone: "danger",
    });
    if (!ok) return;
    setDeleting(true);
    try {
      if (await run(() => deletePost(post.id), t("pf.deleted")))
        goBack("/products");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <DetailHeader
        backHref="/products"
        title={post ? t("products.edit") : t("products.add")}
        aside={
          <Button
            type="submit"
            className="relative h-10 px-5"
            disabled={saving || !dirty}
            aria-busy={saving}
          >
            {/* While saving only the spinner shows; the hidden label keeps the width. */}
            <span className={saving ? "invisible" : undefined}>
              {t("common.save")}
            </span>
            {saving && (
              <Loader2 className="absolute inset-0 m-auto animate-spin" />
            )}
          </Button>
        }
      />

      <div className="space-y-4">
        <Field label={t("common.name")} error={nameError} errorId={nameErrorId}>
          <Input
            ref={nameRef}
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? nameErrorId : undefined}
            required
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field
            label={t("pf.price")}
            error={priceError}
            errorId={priceErrorId}
          >
            <Input
              ref={priceRef}
              className="font-mono"
              inputMode="numeric"
              value={form.price}
              onChange={(e) => set("price", digitsOnly(e.target.value))}
              onBlur={() => setTouched((prev) => ({ ...prev, price: true }))}
              aria-invalid={Boolean(priceError)}
              aria-describedby={priceError ? priceErrorId : undefined}
              required
            />
          </Field>
          <Field
            label={t("pf.salePrice")}
            error={sale.salePrice}
            errorId={saleErrorId}
          >
            {/* Empty is saved as the price; the placeholder shows that value. */}
            <Input
              ref={saleRef}
              className="font-mono"
              inputMode="numeric"
              placeholder={form.price}
              value={form.salePrice}
              onChange={(e) => set("salePrice", digitsOnly(e.target.value))}
              aria-invalid={Boolean(sale.salePrice)}
              aria-describedby={sale.salePrice ? saleErrorId : undefined}
            />
          </Field>
        </div>

        {onSale && (
          // Outside the period the shop sells at the price.
          <fieldset className="rounded-2xl border border-border bg-white px-4 pb-4 pt-3">
            <legend className="px-1 text-sm font-bold">
              {t("pf.salePeriod")}
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("pf.saleStart")}>
                <DatePicker
                  ref={saleStartRef}
                  title={t("pf.saleStart")}
                  value={form.saleStart}
                  max={form.saleEnd || undefined}
                  onChange={(date) => set("saleStart", date)}
                  aria-invalid={Boolean(periodError)}
                  aria-describedby={periodError ? periodErrorId : undefined}
                />
              </Field>
              <Field label={t("pf.saleEnd")}>
                <DatePicker
                  title={t("pf.saleEnd")}
                  value={form.saleEnd}
                  min={form.saleStart || undefined}
                  onChange={(date) => set("saleEnd", date)}
                  aria-invalid={Boolean(periodError)}
                  aria-describedby={periodError ? periodErrorId : undefined}
                />
              </Field>
            </div>
            {periodError ? (
              <p
                id={periodErrorId}
                className="mt-1.5 px-1 text-sm text-destructive"
              >
                {periodError}
              </p>
            ) : (
              <p className="mt-1.5 px-1 text-sm text-muted-foreground">
                {t("pf.salePeriodHint")}
              </p>
            )}
          </fieldset>
        )}

        {role === "admin" ? (
          // Optional: left empty, it's the shop's own product. Set once — a
          // product never moves to another store (orders are settled per store).
          <Field
            label={t("pf.store")}
            hint={post ? t("pf.storeLocked") : t("pf.storeHint")}
            error={storeError}
            errorId={storeErrorId}
          >
            <StoreSelect
              id={storeId}
              value={form.storeId}
              onChange={(id) => set("storeId", id)}
              placeholder={
                storeRequired || form.storeId
                  ? t("pf.storeRequired")
                  : t("pf.shopOwn")
              }
              disabled={Boolean(post)}
              invalid={Boolean(storeError)}
              describedBy={storeError ? storeErrorId : undefined}
            />
          </Field>
        ) : (
          // A shopper's products always go to their own store (the backend sets it).
          <Field label={t("pf.store")} hint={t("pf.storeOwnHint")}>
            <Input value={user?.store?.name ?? t("pf.noStore")} disabled />
          </Field>
        )}

        <CategoryPicker
          categories={categories}
          value={form.categoryId}
          onChange={(id) => set("categoryId", id)}
          hint={
            attrs.length > 0
              ? undefined
              : form.categoryId
                ? t("pf.categoryNoOptions")
                : t("pf.categoryHint")
          }
        />

        {!picked && (
          // Nothing picked: the product is sold in one version, stocked here.
          <Field
            label={t("pf.qty")}
            hint={
              attrs.length > 0
                ? t("pf.qtyHint", {
                    attrs: attrsSummary(attrs.map((attr) => attr.name)),
                  })
                : undefined
            }
          >
            <Input
              className="font-mono"
              inputMode="numeric"
              placeholder="0"
              value={variants[0].qty}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) =>
                updateVariant(variants[0], { qty: digitsOnly(e.target.value) })
              }
            />
          </Field>
        )}

        {attrs.length > 0 &&
          (hasProductBasics(form) ? (
            <Link
              href={`${basePath}/variants`}
              className="flex items-center gap-3 rounded-2xl border border-border bg-white px-4 py-3.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
            >
              <span className="grid size-10 shrink-0 place-items-center self-start rounded-full bg-primary-soft text-primary-ink">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 grow">
                <span className="block text-[15px] font-bold">
                  {variantsTitle(attrs)}
                </span>
                {attrs.map((attr) => (
                  <span
                    key={attr.key}
                    className="mt-0.5 block truncate text-sm text-muted-foreground"
                  >
                    {attr.name}:{" "}
                    {attr.values.length > 0 ? (
                      <span className="text-foreground">
                        {attr.values.map((v) => v.value).join(", ")}
                      </span>
                    ) : (
                      t("pf.notPicked")
                    )}
                  </span>
                ))}
                <span className="mt-1 block truncate font-mono text-xs text-muted-foreground">
                  {picked ? variantsTotal(variants) : t("pf.notEntered")}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          ) : (
            // Variants copy the product's price, so it has to be entered first.
            // Tapping shows what's missing.
            <button
              type="button"
              onClick={validate}
              className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/40 px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 grow">
                <span className="block text-[15px] font-bold text-muted-foreground">
                  {variantsTitle(attrs)}
                </span>
                <span className="mt-0.5 block text-sm text-muted-foreground">
                  {t("pf.enterNamePriceFirst")}
                </span>
              </span>
              <Lock className="size-4 shrink-0 text-muted-foreground" />
            </button>
          ))}
        {attrs.length > 0 && hasProductBasics(form) && sale.variants && (
          // A variant's sale price above its price — fixed on the variants page.
          <p className="-mt-2 px-5 text-sm text-destructive">{sale.variants}</p>
        )}

        {/* After the variants: a colour needs picking before it gets images. */}
        <ProductImages />

        <Field label={t("pf.description")}>
          <RichTextEditor
            value={form.note}
            onChange={(html) => set("note", html)}
          />
        </Field>

        {/* Off hides the product on the website; it stays here and in its orders. */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-white px-4 py-3.5">
          <span className="min-w-0">
            <span id={publishLabelId} className="block text-[15px]">
              {t("pf.publish")}
            </span>
            <span className="block text-xs text-muted-foreground">
              {t("pf.publishHint")}
            </span>
          </span>
          <Switch
            checked={form.isActive}
            onCheckedChange={(checked) => set("isActive", checked)}
            aria-labelledby={publishLabelId}
          />
        </div>

        {post &&
          (post.hasOrders ? (
            // Ordered products stay for their orders and settlement — hide them instead.
            <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
              {t("pf.cantDeleteOrdered")}
            </p>
          ) : (
            <Button
              type="button"
              variant="danger"
              size="lg"
              className="w-full"
              loading={deleting}
              onClick={onDelete}
            >
              {t("pf.deleteProduct")}
            </Button>
          ))}
      </div>
    </form>
  );
}
