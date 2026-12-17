"use client";

import { useLanguage } from "@/lib/i18n/LanguageProvider";
import Thumb from "@/components/common/Thumb";
import { useToast } from "@/components/common/Toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  keptQty,
  orderReturnedAmount,
  orderSubtotal,
  orderTotal,
  returnOrderItem,
  type Order,
  type OrderItem,
} from "@/lib/api/orders";
import { cn, formatMNT } from "@/lib/utils";
import { CircleAlert, Minus, Plus, Store, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-1 text-muted-foreground">
      <dt>{label}</dt>
      <dd className="font-mono">{value}</dd>
    </div>
  );
}

/**
 * Modal for sending back some units of one line. A native <dialog> sits in
 * the top layer, so page toasts can't show over it — errors render inline.
 */
function ReturnItemDialog({
  orderId,
  item,
  onClose,
  onReturned,
}: {
  orderId: number;
  item: OrderItem;
  onClose: () => void;
  onReturned: (qty: number) => void;
}) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const max = keptQty(item);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await returnOrderItem(orderId, item.id, qty);
      onReturned(qty);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error"));
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="return-item-title"
      // Escape fires `cancel`; let the parent unmount us instead of the browser closing.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // A click that lands on the <dialog> itself is on the backdrop.
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="inset-x-0 bottom-0 top-auto mx-auto mb-0 mt-auto w-full max-w-md rounded-t-3xl bg-white p-0 text-foreground shadow-soft outline-none transition duration-200 ease-out backdrop:bg-black/40 starting:open:translate-y-8 starting:open:opacity-0"
    >
      <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />
        <h2 id="return-item-title" className="text-lg font-extrabold">
          {t("oi.returnTitle")}
        </h2>

        <div className="mt-4 flex items-center gap-3">
          <Thumb
            id={item.image}
            variant="icon"
            size={44}
            className="rounded-xl"
          />
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-bold">
              {item.name}
            </span>
            <span className="block font-mono text-xs text-muted-foreground">
              {t("oi.pcsPrice", { max, price: formatMNT(item.price) })}
            </span>
          </span>
        </div>

        <div className="mt-5 flex items-center justify-between rounded-xl bg-muted/60 px-4 py-3">
          <span className="text-sm text-muted-foreground">
            {t("oi.returnQty")}
          </span>
          {max > 1 ? (
            <span className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={t("common.remove")}
                disabled={qty <= 1}
                onClick={() => setQty(qty - 1)}
              >
                <Minus />
              </Button>
              <span
                aria-live="polite"
                className="w-9 text-center font-mono text-[15px] font-bold"
              >
                {qty}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={t("common.add")}
                disabled={qty >= max}
                onClick={() => setQty(qty + 1)}
              >
                <Plus />
              </Button>
            </span>
          ) : (
            <span className="font-mono text-[15px] font-bold">1</span>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between px-1 text-sm">
          <span className="text-muted-foreground">{t("oi.returnAmount")}</span>
          <span className="font-mono font-bold">
            {formatMNT(qty * item.price)}
          </span>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 flex items-start gap-2 text-sm text-destructive"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="destructive" loading={busy} onClick={submit}>
            {t("oi.return")}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

/**
 * The order's lines and totals. While the order isn't returned as a whole,
 * each line with units left has a button that opens the return modal.
 */
export default function OrderItemsCard({
  order,
  onChanged,
}: {
  order: Order;
  onChanged: () => void;
}) {
  const { t } = useLanguage();
  const { show } = useToast();
  const [returning, setReturning] = useState<OrderItem | null>(null);

  const canReturn = order.status !== "returned" && order.status !== "cancelled";
  const returnedAmount = orderReturnedAmount(order);

  return (
    <Card className="overflow-hidden">
      <h2 className="border-b border-border px-4 py-3.5 text-[15px] font-bold">
        {t("oi.items")}
      </h2>
      <ul className="divide-y divide-border">
        {order.items.map((item) => {
          const kept = keptQty(item);
          return (
            // Photo flush to the row's left edge, full row height — like the products list.
            <li key={item.id} className="flex items-stretch gap-3 pr-4">
              <Thumb
                id={item.image}
                variant="thumbnail"
                className="min-h-[84px] w-24 shrink-0 self-stretch rounded-none border-0"
              />
              <span className="min-w-0 grow self-center py-3">
                <span
                  className={cn(
                    "block truncate text-[15px]",
                    kept === 0 && "text-muted-foreground line-through",
                  )}
                >
                  {item.name}
                </span>
                {item.storeName && (
                  <span className="flex min-w-0 items-center gap-1 text-xs font-medium text-primary-ink">
                    <Store className="size-3.5 shrink-0" aria-hidden />
                    <span className="truncate">{item.storeName}</span>
                  </span>
                )}
                <span className="block font-mono text-xs text-muted-foreground">
                  {item.qty} × {formatMNT(item.price)}
                </span>
                {item.returnedQty ? (
                  <span className="block text-xs font-semibold text-destructive">
                    {t("oi.returnedQty", { qty: item.returnedQty })}
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 self-center font-mono text-sm font-bold">
                {formatMNT(kept * item.price)}
              </span>
              {canReturn && (
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label={t("oi.returnAria", { name: item.name })}
                  title={t("oi.return")}
                  disabled={kept === 0}
                  className="self-center"
                  onClick={() => setReturning(item)}
                >
                  <Undo2 />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <dl className="border-t border-border px-4 py-3 text-sm">
        <SummaryRow
          label={t("oi.subtotal")}
          value={formatMNT(orderSubtotal(order))}
        />
        {returnedAmount > 0 && (
          <SummaryRow
            label={t("oi.returns")}
            value={`−${formatMNT(returnedAmount)}`}
          />
        )}
        <SummaryRow
          label={t("oi.delivery")}
          value={formatMNT(order.deliveryFee)}
        />
        <div className="mt-2 flex items-center justify-between border-t border-border pt-3">
          <dt className="text-base font-extrabold">{t("oi.total")}</dt>
          <dd className="font-mono text-lg font-bold">
            {formatMNT(orderTotal(order))}
          </dd>
        </div>
      </dl>

      {returning && (
        <ReturnItemDialog
          key={returning.id}
          orderId={order.id}
          item={returning}
          onClose={() => setReturning(null)}
          onReturned={(qty) => {
            show(t("oi.returnedToast", { name: returning.name, qty }));
            setReturning(null);
            onChanged();
          }}
        />
      )}
    </Card>
  );
}
