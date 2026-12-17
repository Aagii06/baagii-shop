"use client";

import { useState } from "react";

import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useConfirm } from "@/components/common/Confirm";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/common/States";
import { useToast } from "@/components/common/Toast";
import DetailHeader from "@/components/layout/DetailHeader";
import OrderItemsCard from "@/components/orders/OrderItemsCard";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import OverdueNotice from "@/components/orders/OverdueNotice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  canReturnOrder,
  getOrder,
  NEXT_ORDER_ACTION,
  ORDER_STEP_LABEL,
  setOrderStatus,
  type Order,
  type OrderStatus,
} from "@/lib/api/orders";
import { ORDER_TONE } from "@/components/orders/orderTone";
import { useApi } from "@/lib/useApi";
import { cn, formatDate, formatPhone, formatTime } from "@/lib/utils";
import { ReceiptText } from "lucide-react";
import { useRouteId } from "@/lib/useRouteId";

/** The happy path, plus "returned" or "cancelled" only for orders that ended so. */
function timelineSteps(order: Order): OrderStatus[] {
  if (order.timeline.cancelled) return ["pending", "cancelled"];
  const steps: OrderStatus[] = ["pending", "confirmed", "delivered"];
  return order.timeline.returned ? [...steps, "returned"] : steps;
}

export default function OrderDetailPage() {
  const { t } = useLanguage();
  const id = useRouteId("id", 1);
  const { data: order, error, reload } = useApi(() => getOrder(Number(id)), id);
  // The status change in flight — its button spins and the bar locks.
  const [busyTo, setBusyTo] = useState<OrderStatus | null>(null);
  const { run } = useToast();
  const confirm = useConfirm();

  if (!order) {
    return (
      <>
        <DetailHeader backHref="/orders" title={`#${id}`} />
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : order === undefined ? (
          <LoadingState variant="detail" />
        ) : (
          <EmptyState
            icon={ReceiptText}
            title={t("orders.notFound")}
            description={t("orders.idNotFound", { id })}
          />
        )}
      </>
    );
  }

  // Narrowed for the handlers below.
  const shown = order;
  const action = NEXT_ORDER_ACTION[order.status];
  const canReturn = canReturnOrder(order);

  async function changeStatus(to: OrderStatus, success: string) {
    setBusyTo(to);
    try {
      if (await run(() => setOrderStatus(shown.id, to), success)) reload();
    } finally {
      setBusyTo(null);
    }
  }

  // Every step asks first (returning has its own wording below).
  async function askStatus(to: OrderStatus, label: string) {
    const ok = await confirm({
      title: t(
        to === "confirmed"
          ? "orders.confirmAskTitle"
          : "orders.deliverAskTitle",
        { id: shown.orderNumber },
      ),
      description: t(
        to === "confirmed" ? "orders.confirmAskDesc" : "orders.deliverAskDesc",
      ),
      confirmLabel: label,
    });
    if (ok) changeStatus(to, t("orders.statusUpdated"));
  }

  async function returnOrder() {
    const ok = await confirm({
      title: t("orders.returnTitle", { id: shown.id }),
      description: shown.paidAt
        ? t("orders.returnPaidDesc")
        : t("orders.returnDesc"),
      confirmLabel: t("orders.return"),
      tone: "danger",
    });
    if (ok) changeStatus("returned", t("orders.returned"));
  }

  return (
    <>
      <DetailHeader
        backHref="/orders"
        title={<span className="font-mono">{order.orderNumber}</span>}
        subtitle={`${formatDate(order.createdAt)} · ${formatTime(order.createdAt)}`}
        aside={
          <OrderStatusBadge
            status={order.status}
            className="px-3 py-1 text-sm"
          />
        }
      />

      <div className="space-y-3">
        <OverdueNotice order={order} onCancelled={reload} />

        <Card className="p-4">
          <p className="text-[15px] font-bold">{order.customer.name}</p>
          <a
            href={`tel:${order.customer.phone}`}
            className="mt-1 inline-block font-mono text-sm text-muted-foreground hover:text-foreground"
          >
            {formatPhone(order.customer.phone)}
          </a>
          <p className="mt-1.5 text-sm text-foreground/80">
            {order.customer.address}
          </p>
        </Card>

        <OrderItemsCard order={order} onChanged={reload} />

        <Card className="p-4">
          <h2 className="text-[15px] font-bold">{t("orders.status")}</h2>
          <ol className="mt-3 space-y-3">
            {timelineSteps(order).map((step) => {
              const reachedAt = order.timeline[step];
              return (
                <li key={step} className="flex items-center gap-3 text-[15px]">
                  <span
                    aria-hidden
                    className={cn(
                      "size-2.5 shrink-0 rounded-full",
                      reachedAt ? "bg-primary" : "bg-input",
                    )}
                  />
                  <span
                    className={cn(
                      "grow",
                      !reachedAt && "text-muted-foreground",
                    )}
                  >
                    {ORDER_STEP_LABEL[step]}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {reachedAt ? formatTime(reachedAt) : "—"}
                  </span>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>

      {(action || canReturn) && (
        <>
          {/* Keeps the last card clear of the fixed action bar. */}
          <div aria-hidden className="h-20" />
          <div className="fixed inset-x-0 bottom-0 z-30">
            <div className="mx-auto flex max-w-md gap-3 border-t border-border bg-background/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:border-x">
              {canReturn && (
                <Button
                  size="lg"
                  variant="danger"
                  className={action ? "shrink-0 px-5" : "w-full"}
                  loading={busyTo === "returned"}
                  disabled={busyTo !== null}
                  onClick={returnOrder}
                >
                  {t("orders.return")}
                </Button>
              )}
              {action && (
                <Button
                  size="lg"
                  variant="ghost"
                  className={cn("min-w-0 grow", ORDER_TONE[action.to].solid)}
                  loading={busyTo === action.to}
                  disabled={busyTo !== null}
                  onClick={() => askStatus(action.to, action.label)}
                >
                  {action.label}
                </Button>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
