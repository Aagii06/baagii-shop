import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatMNT(amount: number) {
  return `${Math.round(amount).toLocaleString("mn-MN")}₮`
}

const mnMonthNames = [
  "1-р сар", "2-р сар", "3-р сар", "4-р сар", "5-р сар", "6-р сар",
  "7-р сар", "8-р сар", "9-р сар", "10-р сар", "11-р сар", "12-р сар",
]

const localeTags: Record<string, string> = {
  mn: "mn-MN",
  en: "en-US",
  ru: "ru-RU",
}

/** "2026-11-24" in the viewer's local time, the same in every language. */
export function formatDate(dateStr: string) {
  const date = new Date(dateStr)
  const two = (n: number) => n.toString().padStart(2, "0")
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

export function formatDateTime(dateStr: string, locale: string) {
  const date = new Date(dateStr)
  if (locale === "mn") {
    const hours = date.getHours().toString().padStart(2, "0")
    const minutes = date.getMinutes().toString().padStart(2, "0")
    return `${date.getFullYear()} оны ${mnMonthNames[date.getMonth()]} ${date.getDate()}, ${hours}:${minutes}`
  }
  return date.toLocaleString(localeTags[locale] ?? "en-US")
}

/** Sort comparator: most recently edited/added product first. */
export function byNewest(
  a: { id: number; updatedAt?: string },
  b: { id: number; updatedAt?: string }
) {
  const diff =
    (b.updatedAt ? Date.parse(b.updatedAt) : 0) -
    (a.updatedAt ? Date.parse(a.updatedAt) : 0);
  return diff || b.id - a.id;
}
