"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Minus } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useCategories } from "@/lib/categories/CategoriesProvider";
import { categoryPath, subtreeIds, type Category } from "@/lib/categories";
import { cn } from "@/lib/utils";
import { fileUrl } from "@/lib/api/files";
import StoreAvatar from "@/components/ui/store-avatar";
import PriceRangeSlider from "./PriceRangeSlider";

export interface SearchFilters {
  categories: number[];
  brands: string[];
  priceRange: [number, number];
}

interface FilterSidebarProps {
  /** Phones (the filter drawer): the price range comes first. */
  priceFirst?: boolean;
  filters: SearchFilters;
  onChange: (filters: SearchFilters) => void;
  priceBounds: [number, number];
  counts: {
    brand: Record<string, number>;
    /** Each store's logo file id, when it has one. */
    brandLogo?: Record<string, string | undefined>;
    /** Only these categories (and their parents) are listed; all when absent. */
    categoryIds?: number[];
    /** The products behind the counts are still loading: category rows show as a skeleton. */
    loading?: boolean;
  };
}

/** One row of the category / store lists: a name, picked or not. */
function PickRow({
  label,
  picked,
  onClick,
  sub = false,
  logo,
}: {
  label: string;
  /** Store rows: the store's logo (its initials when missing). */
  logo?: string | null;
  picked: boolean;
  onClick: () => void;
  /** Inside an opened category: smaller and tighter. */
  sub?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={picked}
      onClick={onClick}
      className={cn(
        "flex w-full cursor-pointer items-center gap-2 text-left transition-colors",
        sub ? "py-2 text-sm" : "py-3 text-[15px]",
        picked
          ? "font-semibold text-primary"
          : "text-foreground hover:text-primary",
      )}
    >
      {logo !== undefined && (
        <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-white">
          <StoreAvatar
            name={label}
            src={logo}
            className="size-full object-contain"
            initialsClassName="text-xs"
          />
        </span>
      )}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {picked && <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} />}
    </button>
  );
}

/** The admin panel's tick box: empty, ticked, or a dash for part of a group. */
function TickBox({ state }: { state: "none" | "some" | "all" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded-md border-2",
        state === "none"
          ? "border-input bg-white"
          : "border-primary bg-primary text-primary-foreground",
      )}
    >
      {state === "all" && <Check className="size-3.5" strokeWidth={3.5} />}
      {state === "some" && <Minus className="size-3.5" strokeWidth={3.5} />}
    </span>
  );
}

/**
 * The category tree cut down to `keep` (ids that have products) and their
 * parents, so a store's page lists only the categories it sells in.
 */
function pruneCategories(list: Category[], keep: Set<number>): Category[] {
  return list.flatMap((category) => {
    const children = pruneCategories(category.children, keep);
    return keep.has(category.id) || children.length > 0
      ? [{ ...category, children }]
      : [];
  });
}

export function FilterPanelContent({
  priceFirst = false,
  filters,
  onChange,
  priceBounds,
  counts,
}: FilterSidebarProps) {
  const { t } = useLanguage();
  const { categories: allCategories, loading: categoriesLoading } =
    useCategories();
  const categories = useMemo(
    () =>
      counts.categoryIds
        ? pruneCategories(allCategories, new Set(counts.categoryIds))
        : allCategories,
    [allCategories, counts.categoryIds],
  );
  const [openCategories, setOpenCategories] = useState<Record<number, boolean>>(
    {},
  );

  // A group's default open state follows its selection (see renderCategory),
  // so toggling something inside it could collapse it under the cursor. Pin
  // every ancestor open first.
  const keepAncestorsOpen = (id: number) =>
    setOpenCategories((prev) => {
      const next = { ...prev };
      for (const c of categoryPath(categories, id).slice(0, -1))
        next[c.id] = true;
      return next;
    });

  const toggleCategory = (id: number) => {
    keepAncestorsOpen(id);
    const next = filters.categories.includes(id)
      ? filters.categories.filter((c) => c !== id)
      : [...filters.categories, id];
    onChange({ ...filters, categories: next });
  };

  // Selecting a group selects every leaf beneath it; if they are all selected
  // already, it clears them instead.
  const toggleGroup = (category: Category) => {
    keepAncestorsOpen(category.id);
    // Unticking would otherwise close the group under the cursor.
    setOpenCategories((prev) => ({
      ...prev,
      [category.id]: prev[category.id] ?? true,
    }));
    const ids = subtreeIds(category);
    const allSelected = ids.every((id) => filters.categories.includes(id));
    const next = allSelected
      ? filters.categories.filter((c) => !ids.includes(c))
      : Array.from(new Set([...filters.categories, ...ids]));
    onChange({ ...filters, categories: next });
  };

  const toggleOpen = (id: number, isOpen: boolean) =>
    setOpenCategories((prev) => ({ ...prev, [id]: !isOpen }));

  // Every category row has a tick box in front, as in the admin panel: on a
  // group it ticks the whole group (a dash when only part of it is picked),
  // and the arrow on the right opens it.
  const renderCategory = (category: Category, depth = 0, parentAll = false) => {
    const parent = category.children.length > 0;
    const ids = subtreeIds(category);
    const selectedCount = ids.filter((id) =>
      filters.categories.includes(id),
    ).length;
    const state =
      selectedCount === 0
        ? "none"
        : selectedCount === ids.length
          ? "all"
          : "some";
    // Opens on its own to show what is picked: a partly picked group, and the
    // topmost fully ticked one (a category opened from the home page shows its
    // children); groups inside a fully ticked one say enough closed.
    const isOpen =
      parent &&
      (openCategories[category.id] ??
        (state === "some" || (state === "all" && !parentAll)));

    return (
      <div key={category.id}>
        <div className="flex items-center">
          <button
            type="button"
            role="checkbox"
            aria-checked={
              state === "all" ? true : state === "some" ? "mixed" : false
            }
            onClick={() =>
              parent ? toggleGroup(category) : toggleCategory(category.id)
            }
            className={cn(
              "flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left transition-colors hover:text-primary",
              depth > 0 ? "py-2 text-sm" : "py-3 text-[15px]",
              state !== "none"
                ? "font-semibold text-primary"
                : "text-foreground",
            )}
          >
            <TickBox state={state} />
            <span className="min-w-0 flex-1 truncate">{category.name}</span>
          </button>
          {parent && (
            <button
              type="button"
              aria-expanded={isOpen}
              aria-label={category.name}
              onClick={() => toggleOpen(category.id, isOpen)}
              className="-mr-2 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-foreground/70 hover:bg-muted"
            >
              <ChevronDown
                className={cn(
                  "transition-transform",
                  depth > 0 ? "h-4 w-4" : "h-5 w-5",
                  isOpen && "rotate-180",
                )}
              />
            </button>
          )}
        </div>

        {isOpen && (
          <div className="mb-1 ml-2.5 border-l-2 border-border pl-4">
            {category.children.map((child) =>
              renderCategory(child, depth + 1, state === "all"),
            )}
          </div>
        )}
      </div>
    );
  };

  // Every store, most products in these results first.
  const stores = Object.entries(counts.brand)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([name]) => name);

  const toggleStore = (store: string) =>
    onChange({
      ...filters,
      brands: filters.brands.includes(store)
        ? filters.brands.filter((b) => b !== store)
        : [...filters.brands, store],
    });

  return (
    <div className="flex flex-col gap-6">
      <div className="bg-card px-5 py-4 shadow-sm">
        <h3 className="mb-1 text-lg font-bold text-foreground">
          {t("search.filters.category")}
        </h3>
        {/* No category picked = every product; picking this clears them. */}
        <button
          type="button"
          role="checkbox"
          aria-checked={filters.categories.length === 0}
          onClick={() => onChange({ ...filters, categories: [] })}
          className={cn(
            "flex w-full cursor-pointer items-center gap-3 py-3 text-left text-[15px] transition-colors hover:text-primary",
            filters.categories.length === 0
              ? "font-semibold text-primary"
              : "text-foreground",
          )}
        >
          <TickBox state={filters.categories.length === 0 ? "all" : "none"} />
          <span className="min-w-0 flex-1 truncate">
            {t("search.breadcrumb.allProducts")}
          </span>
        </button>
        {counts.loading || categoriesLoading ? (
          <div aria-hidden className="space-y-1 py-1">
            {["70%", "55%", "80%", "60%", "72%"].map((width, i) => (
              <div
                key={i}
                className="flex h-[42px] items-center justify-between"
              >
                <div
                  className="h-3.5 animate-pulse rounded bg-muted"
                  style={{ width }}
                />
                <div className="h-3.5 w-3.5 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        ) : (
          categories.map((category) => renderCategory(category))
        )}

        {stores.length > 0 && (
          <>
            <div className="my-3 border-t border-border" />
            <h3 className="mb-1 text-lg font-bold text-foreground">
              {t("search.filters.stores")}
            </h3>
            {stores.map((store) => (
              <PickRow
                key={store}
                label={store}
                logo={fileUrl(counts.brandLogo?.[store], "icon")}
                picked={filters.brands.includes(store)}
                onClick={() => toggleStore(store)}
              />
            ))}
          </>
        )}
      </div>

      <div
        className={cn(
          "bg-card px-5 py-4 shadow-sm",
          priceFirst && "order-first",
        )}
      >
        <h3 className="mb-1 text-lg font-bold text-foreground">
          {t("search.filters.priceRange")}
        </h3>
        <PriceRangeSlider
          min={priceBounds[0]}
          max={priceBounds[1]}
          value={filters.priceRange}
          onChange={(priceRange) => onChange({ ...filters, priceRange })}
        />
      </div>
    </div>
  );
}

export default function FilterSidebar(props: FilterSidebarProps) {
  return (
    <aside className="hidden lg:block lg:w-64 shrink-0">
      <FilterPanelContent {...props} />
    </aside>
  );
}
