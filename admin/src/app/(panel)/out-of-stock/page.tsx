"use client";

import { useConfirm } from "@/components/common/Confirm";
import { EmptyState, ErrorState } from "@/components/common/States";
import Thumb from "@/components/common/Thumb";
import { useToast } from "@/components/common/Toast";
import DetailHeader from "@/components/layout/DetailHeader";
import ProductListSkeleton from "@/components/products/ProductListSkeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import {
  getPosts,
  isSoldOut,
  updateStock,
  type PostDetail,
} from "@/lib/api/posts";
import { useApi } from "@/lib/useApi";
import { formatMNT, toNumber } from "@/lib/utils";
import { EyeOff, PackageCheck, PackagePlus, Pencil } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

// Published products with nothing left to sell (the dashboard's "Нөөц дууссан" tile).
// A row opens a sheet to add stock to its variants or hide it on the website;
// either way it leaves this list.
export default function OutOfStockPage() {
  const { t } = useLanguage();
  const { data, error, reload } = useApi(getPosts);
  const [open, setOpen] = useState<PostDetail | null>(null);
  // Rows handled here, dropped without waiting for a reload.
  const [done, setDone] = useState<number[]>([]);

  const rows = (data ?? []).filter(
    (post) => isSoldOut(post) && !done.includes(post.id),
  );

  return (
    <>
      <DetailHeader
        backHref="/"
        title={t("oos.title")}
        subtitle={data ? String(rows.length) : undefined}
      />

      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <ProductListSkeleton flush />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={PackageCheck}
          title={t("oos.empty")}
          description={t("oos.emptyHint")}
        />
      ) : (
        <ul className="-mx-4 -mt-4 divide-y divide-border border-b border-border bg-white">
          {rows.map((post) => (
            <li key={post.id}>
              <button
                type="button"
                onClick={() => setOpen(post)}
                className="flex w-full items-stretch bg-white pr-4 text-left transition-colors hover:bg-muted/50"
              >
                <span className="relative flex w-20 shrink-0 self-stretch">
                  <Thumb
                    id={post.images?.[0]}
                    variant="thumbnail"
                    className="min-h-[72px] w-20 shrink-0 self-stretch rounded-none border-0"
                  />
                </span>
                <span className="min-w-0 grow self-center py-3 pl-3.5 pr-2">
                  <span className="block truncate text-[15px] font-semibold">
                    {post.name}
                  </span>
                  {post.storeName && (
                    <span className="mt-0.5 block truncate text-xs text-foreground/70">
                      {post.storeName}
                    </span>
                  )}
                  <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
                    {formatMNT(toNumber(post.price))}
                  </span>
                </span>
                <span className="shrink-0 self-center rounded-lg bg-destructive/10 px-2.5 py-1 font-mono text-xs font-bold text-destructive">
                  {t("dash.soldOut")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Keyed by product, so each opens with empty quantities. */}
      <StockSheet
        key={open?.id ?? 0}
        post={open}
        onClose={() => setOpen(null)}
        onDone={(id) => {
          setDone((list) => [...list, id]);
          setOpen(null);
        }}
      />
    </>
  );
}

function StockSheet({
  post,
  onClose,
  onDone,
}: {
  post: PostDetail | null;
  onClose: () => void;
  onDone: (id: number) => void;
}) {
  const { t } = useLanguage();
  const { run } = useToast();
  const confirm = useConfirm();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // variant id → quantity typed in
  const [qty, setQty] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<"add" | "hide" | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (post) dialogRef.current?.showModal();
  }, [post]);

  function close() {
    dialogRef.current?.close();
    onClose();
  }

  const variants = post?.postProducts ?? [];
  const single = variants.length === 1;

  async function addStock() {
    if (!post) return;
    const add = variants
      .map((v) => ({
        variantId: v.id,
        qty: Math.floor(Number(qty[v.id] || 0)),
      }))
      .filter((a) => a.qty > 0);
    if (add.length === 0) {
      setMissing(true);
      return;
    }
    setBusy("add");
    try {
      if (await run(() => updateStock(post.id, { add }), t("oos.added"))) {
        dialogRef.current?.close();
        onDone(post.id);
      }
    } finally {
      setBusy(null);
    }
  }

  async function hide() {
    if (!post) return;
    // The confirm sheet opens above this one; close this first so they don't stack.
    dialogRef.current?.close();
    const ok = await confirm({
      title: t("oos.hideConfirm"),
      description: t("oos.hideDesc"),
      confirmLabel: t("oos.hide"),
    });
    if (!ok) {
      dialogRef.current?.showModal();
      return;
    }
    setBusy("hide");
    try {
      if (
        await run(
          () => updateStock(post.id, { isActive: false }),
          t("oos.hidden"),
        )
      )
        onDone(post.id);
      else dialogRef.current?.showModal();
    } finally {
      setBusy(null);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="inset-x-0 bottom-0 top-auto mx-auto mb-0 mt-auto max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-0 text-foreground shadow-soft outline-none transition duration-200 ease-out backdrop:bg-black/40 starting:open:translate-y-8 starting:open:opacity-0"
    >
      {post && (
        <div className="px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />
          <div className="flex items-center gap-3">
            <Thumb
              id={post.images?.[0]}
              variant="thumbnail"
              className="size-14 shrink-0 rounded-xl"
            />
            <div className="min-w-0">
              <h2 id={titleId} className="truncate text-base font-bold">
                {post.name}
              </h2>
              <p className="mt-0.5 text-xs font-semibold text-destructive">
                {t("dash.soldOut")}
              </p>
            </div>
          </div>

          <p className="mt-5 text-sm text-muted-foreground">
            {single ? t("oos.addQty") : t("oos.hint")}
          </p>
          <ul className="mt-2 space-y-2">
            {variants.map((v) => (
              <li key={v.id} className="flex items-center gap-3">
                {!single && (
                  <span className="min-w-0 grow truncate text-[15px]">
                    {v.variantName}
                  </span>
                )}
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  aria-label={
                    single
                      ? t("oos.addQty")
                      : `${v.variantName} — ${t("oos.addQty")}`
                  }
                  placeholder={t("oos.addQty")}
                  value={qty[v.id] ?? ""}
                  onChange={(e) => {
                    setMissing(false);
                    setQty((q) => ({ ...q, [v.id]: e.target.value }));
                  }}
                  className={single ? "w-full" : "w-28 shrink-0 text-right"}
                />
              </li>
            ))}
          </ul>
          {missing && (
            <p className="mt-2 text-sm text-destructive">{t("oos.enterQty")}</p>
          )}

          <Button
            className="mt-5 w-full"
            loading={busy === "add"}
            disabled={busy != null}
            onClick={addStock}
          >
            <PackagePlus />
            {t("oos.addStock")}
          </Button>
          <Button
            variant="danger"
            className="mt-2.5 w-full"
            loading={busy === "hide"}
            disabled={busy != null}
            onClick={hide}
          >
            <EyeOff />
            {t("oos.hide")}
          </Button>
          <Button asChild variant="ghost" className="mt-1 w-full">
            <Link href={`/products/${post.id}`}>
              <Pencil />
              {t("oos.editFull")}
            </Link>
          </Button>
        </div>
      )}
    </dialog>
  );
}
