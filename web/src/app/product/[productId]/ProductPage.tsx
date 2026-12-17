"use client";

import { trackViewItem } from "@/lib/analytics";
import ProductBreadcrumb from "@/components/product/ProductBreadcrumb";
import ProductNotFound from "@/components/product/ProductNotFound";
import RelatedProducts from "@/components/product/RelatedProducts";
import ShareButtons from "@/components/product/ShareButtons";
import RichDescription, {
  isEmptyDescription,
} from "@/components/product/RichDescription";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { getProduct } from "@/lib/api/products";
import { cn, formatMNT } from "@/lib/utils";
import { useCartStore } from "@/store/cartStore";
import { useRecentlyViewedStore } from "@/store/recentlyViewedStore";
import type { Product, ProductDetail, ProductVariant } from "@/types/product";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Minus,
  Plus,
  ShoppingCart,
  Star,
  ZoomIn,
} from "lucide-react";
import { useRouteId } from "@/lib/useRouteId";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import PageLoader from "@/components/ui/page-loader";
import SafeImage from "@/components/ui/safe-image";
import ImageLightbox from "@/components/product/ImageLightbox";
import { fileUrl, resizedFileUrl } from "@/lib/api/files";
import { storeHref } from "@/lib/api/stores";
import StoreAvatar from "@/components/ui/store-avatar";
import Link from "next/link";

function findMatchingVariant(
  variants: ProductVariant[],
  selectedAttrs: Record<number, string>,
) {
  return (
    variants.find((v) =>
      Object.entries(selectedAttrs).every(
        ([attrId, value]) => v.attrs[Number(attrId)] === value,
      ),
    ) ?? null
  );
}

const specKeys: { key: keyof Product; labelKey: string }[] = [
  { key: "material", labelKey: "product.spec.material" },
  { key: "dimensions", labelKey: "product.spec.dimensions" },
  { key: "weight", labelKey: "product.spec.weight" },
  { key: "origin", labelKey: "product.spec.origin" },
];

export default function ProductPage() {
  const { t } = useLanguage();
  const addLine = useCartStore((s) => s.addLine);
  const addViewed = useRecentlyViewedStore((s) => s.add);
  const productId = useRouteId("productId", 1);
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [selectedAttrs, setSelectedAttrs] = useState<Record<number, string>>(
    {},
  );
  const [activeThumb, setActiveThumb] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const galleryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getProduct(parseInt(productId as string))
      .then((p) => {
        if (!cancelled) {
          setProduct(p);
          trackViewItem({
            id: p.id,
            name: p.name,
            price: p.price,
            category: p.category,
          });
          addViewed(p);
          setSelectedAttrs(p.variants[0]?.attrs ?? {});
          setActiveThumb(0);
        }
      })
      .catch(() => {
        if (!cancelled) setProduct(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productId, addViewed]);

  const currentVariant = useMemo(
    () =>
      product ? findMatchingVariant(product.variants, selectedAttrs) : null,
    [product, selectedAttrs],
  );

  useEffect(() => {
    setQuantity(1);
  }, [currentVariant?.id]);

  useEffect(() => {
    setActiveThumb(0);
  }, [selectedAttrs]);

  useEffect(() => {
    const el = galleryRef.current;
    if (!el) return;
    const target = el.clientWidth * activeThumb;
    if (Math.abs(el.scrollLeft - target) > 4) {
      el.scrollTo({ left: target, behavior: "smooth" });
    }
  }, [activeThumb]);

  if (loading) {
    return <PageLoader variant="product" />;
  }

  if (!product) {
    return <ProductNotFound />;
  }

  const hasVariants = product.variants.length > 0;
  const selectedAttrImages = Array.from(
    new Set(
      product.attrs
        .flatMap((attr) =>
          attr.values.filter((v) => selectedAttrs[attr.id] === v.value),
        )
        .flatMap((v) => [v.image, ...(v.images ?? [])])
        .filter((url): url is string => !!url),
    ),
  );
  const images =
    selectedAttrImages.length > 0 ? selectedAttrImages : (product.images ?? []);

  const handleGalleryScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    setActiveThumb((prev) => (prev === idx ? prev : idx));
  };

  const goToImage = (i: number) => {
    const clamped = Math.max(0, Math.min(images.length - 1, i));
    galleryRef.current?.scrollTo({
      left: galleryRef.current.clientWidth * clamped,
      behavior: "smooth",
    });
    setActiveThumb(clamped);
  };
  const price = currentVariant?.price ?? product.price;
  const originalPrice = currentVariant?.originalPrice ?? product.originalPrice;
  const stock = currentVariant ? currentVariant.stock : (product.stock ?? 0);
  const canAddToCart =
    (!hasVariants || currentVariant !== null) &&
    stock > 0 &&
    currentVariant?.branchId != null;

  const discount =
    originalPrice && originalPrice > price
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : 0;

  const handleSelectAttrValue = (attrId: number, value: string) => {
    const next = { ...selectedAttrs, [attrId]: value };
    const exact = findMatchingVariant(product.variants, next);
    if (exact) {
      setSelectedAttrs(exact.attrs);
      return;
    }
    const fallback = product.variants.find((v) => v.attrs[attrId] === value);
    setSelectedAttrs(fallback ? fallback.attrs : next);
  };

  const handleAddToCart = async () => {
    if (!canAddToCart || !currentVariant || currentVariant.branchId == null) {
      return;
    }

    setIsAdding(true);
    await addLine({
      postProductId: currentVariant.id,
      branchId: currentVariant.branchId,
      qty: quantity,
    });
    setIsAdding(false);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 2000);
  };

  const handleBuyNow = async () => {
    await handleAddToCart();
    router.push("/cart");
  };

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <ProductBreadcrumb categoryId={product.categoryId} name={product.name} />

      <div className="grid lg:grid-cols-[1.1fr_1fr_320px] gap-8 mb-16">
        <div className="space-y-3">
          <div className="relative rounded-2xl overflow-hidden border border-border bg-white group">
            {images.length > 0 ? (
              <div
                ref={galleryRef}
                onScroll={handleGalleryScroll}
                className="flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {images.map((src, i) => (
                  <SafeImage
                    key={i}
                    src={src}
                    fallback="lg"
                    alt={product.name}
                    className="w-full shrink-0 snap-center aspect-square object-contain bg-white"
                  />
                ))}
              </div>
            ) : (
              <SafeImage
                alt={product.name}
                fallback="lg"
                className="w-full aspect-square object-contain bg-white"
              />
            )}
            {images.length > 0 && (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label={t("product.zoom")}
                title={t("product.zoom")}
                className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-black/50 text-white opacity-50 shadow-sm transition-opacity hover:opacity-100 focus-visible:opacity-100"
              >
                <ZoomIn className="size-5" />
              </button>
            )}
            {lightboxOpen && (
              <ImageLightbox
                images={images}
                startIndex={Math.min(activeThumb, images.length - 1)}
                alt={product.name}
                onClose={(i) => {
                  setLightboxOpen(false);
                  goToImage(i);
                }}
              />
            )}
            {discount > 0 && (
              <span className="absolute top-4 left-4 bg-destructive text-destructive-foreground text-sm font-bold px-2.5 py-1 rounded-md">
                -{discount}%
              </span>
            )}
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => goToImage(activeThumb - 1)}
                  disabled={activeThumb <= 0}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 grid place-items-center h-9 w-9 rounded-full bg-background/80 text-foreground shadow-sm opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-0"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => goToImage(activeThumb + 1)}
                  disabled={activeThumb >= images.length - 1}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 grid place-items-center h-9 w-9 rounded-full bg-background/80 text-foreground shadow-sm opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-0"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                  {images.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => goToImage(i)}
                      aria-label={`Go to image ${i + 1}`}
                      className={cn(
                        "h-1.5 rounded-full transition-all",
                        i === activeThumb
                          ? "w-4 bg-primary"
                          : "w-1.5 bg-foreground/25",
                      )}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
          {images.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {images.map((src, i) => (
                <button
                  key={i}
                  onClick={() => setActiveThumb(i)}
                  className={cn(
                    "h-16 w-16 shrink-0 rounded-lg overflow-hidden border-2 transition-colors",
                    activeThumb === i ? "border-primary" : "border-transparent",
                  )}
                >
                  <SafeImage
                    src={[resizedFileUrl(src, "icon"), src]}
                    fallback="sm"
                    alt=""
                    className="h-full w-full object-cover bg-muted"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div className="flex items-center gap-2 text-sm">
            <div className="flex items-center gap-1">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-foreground">
                {(product.rating ?? 0).toFixed(1)}
              </span>
            </div>
            <span className="text-muted-foreground">
              · {t("product.reviews", { count: product.reviewCount ?? 0 })} ·{" "}
              {t("product.sold", { count: product.soldCount ?? 0 })}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-foreground leading-tight">
            {product.name}
          </h1>

          {/* The seller: opens the store's own page (back returns here). */}
          {product.brand && (
            <Link
              href={
                product.storeId
                  ? storeHref(product.storeId, `/product/${product.id}`)
                  : `/search?store=${encodeURIComponent(product.brand)}`
              }
              title={product.brand}
              className="group/store inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-muted/40 py-1 pl-1 pr-3 transition-colors hover:border-primary/40 hover:bg-accent"
            >
              <span className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-white ring-1 ring-border">
                <StoreAvatar
                  name={product.brand}
                  src={fileUrl(product.brandLogo, "icon")}
                  className="size-full bg-white object-contain"
                  initialsClassName="text-[10px]"
                />
              </span>
              <span className="min-w-0 truncate text-sm font-medium text-foreground transition-colors group-hover/store:text-primary">
                {product.brand}
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover/store:translate-x-0.5 group-hover/store:text-primary" />
            </Link>
          )}

          <div className="flex items-center gap-3">
            <span className="text-3xl font-bold text-foreground">
              {formatMNT(price)}
            </span>
            {originalPrice && originalPrice > price && (
              <span className="text-lg text-muted-foreground line-through">
                {formatMNT(originalPrice)}
              </span>
            )}
          </div>

          {product.attrs.map((attr) => (
            <div key={attr.id}>
              <p className="text-sm font-medium text-foreground mb-2">
                {attr.name}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {attr.values.map((val) => {
                  const isSelected = selectedAttrs[attr.id] === val.value;

                  if (attr.viewType === "image") {
                    return (
                      <button
                        key={val.value}
                        onClick={() =>
                          handleSelectAttrValue(attr.id, val.value)
                        }
                        title={val.value}
                        aria-label={val.value}
                        className={cn(
                          "h-14 w-14 rounded-lg overflow-hidden border-2 transition-shadow",
                          isSelected
                            ? "border-primary shadow-[0_0_0_2px_var(--background)]"
                            : "border-border",
                        )}
                        style={
                          val.image
                            ? undefined
                            : { backgroundColor: val.color ?? "var(--muted)" }
                        }
                      >
                        {val.image && (
                          <SafeImage
                            src={[resizedFileUrl(val.image, "icon"), val.image]}
                            fallback="sm"
                            alt={val.value}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </button>
                    );
                  }

                  return (
                    <button
                      key={val.value}
                      onClick={() => handleSelectAttrValue(attr.id, val.value)}
                      className={cn(
                        "px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors",
                        isSelected
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-foreground hover:border-primary/50",
                      )}
                    >
                      {val.value}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {!isEmptyDescription(product.description) && (
            <RichDescription
              value={product.description!}
              className="text-muted-foreground leading-relaxed"
            />
          )}

          <Separator />

          <div className="space-y-0">
            {specKeys.map(
              ({ key, labelKey }) =>
                product[key] && (
                  <div
                    key={key}
                    className="flex items-center justify-between py-2.5 border-b border-border last:border-b-0"
                  >
                    <span className="text-sm text-muted-foreground">
                      {t(labelKey)}
                    </span>
                    <span className="text-sm font-semibold text-foreground">
                      {String(product[key])}
                    </span>
                  </div>
                ),
            )}
          </div>
        </div>

        <div className="lg:sticky lg:top-24 h-fit rounded-2xl border border-border bg-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-2xl font-bold text-foreground">
              {formatMNT(price)}
            </span>
            <span
              className={cn(
                "text-sm font-medium",
                stock > 0 ? "text-emerald-600" : "text-destructive",
              )}
            >
              {stock > 0
                ? t("product.inStock", { count: stock })
                : t("product.outOfStock")}
            </span>
          </div>

          <div className="flex items-center border border-border rounded-lg w-fit">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              className="h-10 w-10 rounded-r-none"
            >
              <Minus className="h-4 w-4" />
            </Button>
            <span className="px-4 py-2 min-w-12 text-center font-medium">
              {quantity}
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() =>
                setQuantity((q) => Math.min(stock || q + 1, q + 1))
              }
              disabled={stock > 0 && quantity >= stock}
              className="h-10 w-10 rounded-l-none"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          <Button
            size="lg"
            className={cn(
              "w-full transition-all duration-300",
              justAdded
                ? "bg-emerald-600 text-white hover:bg-emerald-600"
                : "brand-gradient text-white hover:opacity-90",
            )}
            onClick={handleAddToCart}
            disabled={isAdding || !canAddToCart}
          >
            {isAdding ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                {t("product.addingToCart")}
              </span>
            ) : justAdded ? (
              <span className="flex items-center gap-2">
                <Check className="h-4 w-4" />
                {t("product.addedToCart")}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4" />
                {t("product.addToCart")}
              </span>
            )}
          </Button>

          <Button
            size="lg"
            variant="outline"
            onClick={handleBuyNow}
            disabled={isAdding || !canAddToCart}
            className="w-full"
          >
            {t("product.buyNow")}
          </Button>

          <div className="space-y-2.5 pt-2 border-t border-border">
            <div className="flex items-start gap-2.5 text-sm text-muted-foreground">
              <CircleCheck className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
              <span>{t("product.trust.freeShip")}</span>
            </div>
            <div className="flex items-start gap-2.5 text-sm text-muted-foreground">
              <CircleCheck className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
              <span>{t("product.trust.payment")}</span>
            </div>
          </div>

          <ShareButtons
            title={product.name}
            compact
            className="justify-center pt-4 border-t border-border"
          />
        </div>
      </div>

      <RelatedProducts product={product} />
    </div>
  );
}
