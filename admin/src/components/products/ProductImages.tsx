"use client";

import { useToast } from "@/components/common/Toast";
import { imageSizeError } from "@/lib/api/files";

import { useLanguage } from "@/lib/i18n/LanguageProvider";
import ChipTabs from "@/components/common/ChipTabs";
import Thumb from "@/components/common/Thumb";
import { X } from "lucide-react";
import { useState } from "react";
import { Swatch } from "./AttrPickers";
import { imageKey, useProductEditor } from "./ProductEditor";

/**
 * The product's own images and, once colours are picked, each colour's —
 * one group at a time, like the shop: its own until a colour is chosen.
 */
export default function ProductImages() {
  const { show } = useToast();
  const { t } = useLanguage();
  const { form, attrs, images, addImages, removeImage } = useProductEditor();
  const colorAttr = attrs.find((attr) => attr.viewType === "image");
  const groups = [
    { key: "", label: t("img.general"), color: null as string | null },
    ...(colorAttr
      ? colorAttr.values.map((v) => ({
          key: imageKey(colorAttr.key, v.value),
          label: v.value,
          color: v.color,
        }))
      : []),
  ];
  const [groupKey, setGroupKey] = useState("");
  // A colour picked off since keeps its images but loses its tab.
  const group = groups.find((g) => g.key === groupKey) ?? groups[0];
  const list = images[group.key] ?? [];

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    // Over 50MB: refused here with a message, the rest still go in.
    const errors = picked
      .map(imageSizeError)
      .filter((m): m is string => m !== null);
    errors.forEach((m) => show(m, "error"));
    const ok = picked.filter((f) => !imageSizeError(f));
    if (ok.length > 0) addImages(group.key, ok);
  }

  const hint = !colorAttr
    ? null
    : group.key
      ? t("img.hintColor", { label: group.label })
      : groups.length > 1
        ? t("img.hintDefault")
        : t("img.hintPerColor");

  return (
    <div role="group" aria-label={t("img.title")} className="space-y-2.5">
      <span className="block text-sm text-muted-foreground">
        {t("img.title")}
      </span>
      {groups.length > 1 && (
        <ChipTabs
          label={t("img.group")}
          value={group.key}
          onChange={setGroupKey}
          options={groups.map((g) => ({
            value: g.key,
            label: (
              <>
                {g.key && <Swatch color={g.color} />}
                {g.label}
              </>
            ),
            count: images[g.key]?.length ?? 0,
          }))}
        />
      )}
      {hint && <p className="px-1 text-sm text-muted-foreground">{hint}</p>}
      <div className="grid grid-cols-3 gap-2">
        {list.map((ref, i) => (
          <div key={ref} className="relative">
            <Thumb
              id={ref}
              variant="grid"
              alt={t("img.alt", {
                name: form.name,
                group: group.label,
                n: i + 1,
              })}
              className="aspect-square w-full rounded-2xl"
            />
            {group.key && i === 0 && (
              <span className="absolute bottom-1.5 left-1.5 rounded-full bg-dark/75 px-2 py-0.5 text-[11px] font-bold text-dark-foreground">
                {t("img.cover")}
              </span>
            )}
            <button
              type="button"
              aria-label={t("img.removeAria", { group: group.label, n: i + 1 })}
              onClick={() => removeImage(group.key, ref)}
              className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-white/90 text-foreground shadow-sm transition-colors hover:text-destructive"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
        <label className="img-placeholder grid aspect-square cursor-pointer place-items-center rounded-2xl border border-dashed border-input font-mono text-xs text-muted-foreground transition-colors focus-within:ring-4 focus-within:ring-primary/15 hover:text-foreground">
          {t("img.add")}
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={onPick}
          />
        </label>
      </div>
    </div>
  );
}
