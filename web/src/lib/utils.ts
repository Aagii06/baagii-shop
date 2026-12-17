import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMNT(amount: number) {
  return `${Math.round(amount).toLocaleString("mn-MN")}₮`;
}

const two = (n: number) => n.toString().padStart(2, "0");

/** "2026-11-24" in the viewer's local time, the same in every language. */
export function formatDate(dateStr: string) {
  const date = new Date(dateStr);
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** "2026-11-24 13:05" in the viewer's local time, the same in every language. */
export function formatDateTime(dateStr: string) {
  const date = new Date(dateStr);
  return `${formatDate(dateStr)} ${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** Sort comparator: most recently edited/added product first. */
export function byNewest(
  a: { id: number; updatedAt?: string },
  b: { id: number; updatedAt?: string },
) {
  const diff =
    (b.updatedAt ? Date.parse(b.updatedAt) : 0) -
    (a.updatedAt ? Date.parse(a.updatedAt) : 0);
  return diff || b.id - a.id;
}
