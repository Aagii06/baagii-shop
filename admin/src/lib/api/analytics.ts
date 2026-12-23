import { apiFetch, type ApiItemResponse } from "./client";
import type { SalesRange } from "./orders";

// Google Analytics 4 traffic for the shop's site (../backend `/analytics`, admins only).
// The backend reads it from the GA4 Data API with its service account; ranges match the
// dashboard's sales ranges. Cached there for 2 minutes.
//   GET /analytics?range=today|yesterday|week|month

export interface TrafficTotals {
  activeUsers: number;
  newUsers: number;
  sessions: number;
  screenPageViews: number;
  /** Seconds. */
  averageSessionDuration: number;
}

export interface NamedValue {
  name: string;
  value: number;
}

export interface Analytics {
  range: SalesRange;
  unit: "hour" | "day";
  current: TrafficTotals;
  previous: TrafficTotals;
  /** Users on the site in the last 30 minutes; null when GA couldn't say. */
  realtime: number | null;
  /** Per hour (today / yesterday) or per day, oldest first. */
  series: { start: string; users: number; views: number }[];
  /** Where visits came from: Direct, Organic Search, Organic Social… */
  channels: NamedValue[];
  /** desktop / mobile / tablet */
  devices: NamedValue[];
  cities: NamedValue[];
  /** Users from Uvs province vs elsewhere, by GA's IP location (mobile networks often show as Ulaanbaatar). */
  origin?: { uvs: number; ub?: number; ru?: number; other: number };
  pages: { path: string; title: string; views: number; users: number }[];
  /** From the shop's view_item / add_to_cart / purchase events. */
  items: {
    name: string;
    viewed: number;
    addedToCart: number;
    purchased: number;
  }[];
}

export async function getAnalytics(range: SalesRange): Promise<Analytics> {
  const res = await apiFetch<ApiItemResponse<Analytics>>(
    `/analytics?range=${range}`,
  );
  return res.data;
}

// Visits per seller store, counted by the backend itself (web and app alike), not by GA.
// An admin gets every store; a store user only their own.
//   GET /analytics/stores?range=today|yesterday|week|month

export interface StoreVisits {
  id: number;
  name: string;
  logo: string | null;
  /** Distinct visitors who opened the store page or one of its products. */
  visitors: number;
  storeViews: number;
  productViews: number;
  /** Visitors in the period before, for the trend. */
  previousVisitors: number;
}

export async function getStoreVisits(
  range: SalesRange,
): Promise<{ range: SalesRange; rows: StoreVisits[] }> {
  const res = await apiFetch<
    ApiItemResponse<{ range: SalesRange; rows: StoreVisits[] }>
  >(`/analytics/stores?range=${range}`);
  return res.data;
}

// One store's visits in detail: totals against the period before, each day, most viewed products.
// A store user may only open their own store.
//   GET /analytics/stores/:id?range=today|yesterday|week|month

export interface StoreVisitTotals {
  visitors: number;
  storeViews: number;
  productViews: number;
}

export interface StoreVisitDetail {
  range: SalesRange;
  store: { id: number; name: string; logo: string | null };
  current: StoreVisitTotals;
  previous: StoreVisitTotals;
  /** Every day of the period, oldest first (YYYY-MM-DD). */
  series: { day: string; visitors: number; views: number }[];
  /** Busiest products first; counted only since products were tracked one by one. */
  products: {
    id: number;
    name: string;
    image: string | null;
    visitors: number;
    views: number;
    ordered: number;
  }[];
}

export async function getStoreVisitDetail(
  id: number,
  range: SalesRange,
): Promise<StoreVisitDetail> {
  const res = await apiFetch<ApiItemResponse<StoreVisitDetail>>(
    `/analytics/stores/${id}?range=${range}`,
  );
  return res.data;
}

export const VISIT_RANGES: SalesRange[] = [
  "today",
  "yesterday",
  "week",
  "month",
];

/** A range from the URL (?range=), "today" when missing or unknown. */
export function readVisitRange(value: string | null): SalesRange {
  return VISIT_RANGES.includes(value as SalesRange)
    ? (value as SalesRange)
    : "today";
}

// What shoppers typed into search (web and app), counted by the backend. Admins only.
// `top` found products; `zero` found nothing the last time, i.e. products the shop may be missing.
//   GET /analytics/search?range=today|yesterday|week|month

export interface SearchTerm {
  query: string;
  /** Distinct visitors who searched it. */
  searchers: number;
  /** Times it was searched in all. */
  searches: number;
  /** Products found the last time it was searched. */
  results: number;
}

export interface SearchStats {
  range: SalesRange;
  current: { searchers: number; searches: number };
  previous: { searchers: number; searches: number };
  top: SearchTerm[];
  zero: SearchTerm[];
}

export async function getSearchStats(range: SalesRange): Promise<SearchStats> {
  const res = await apiFetch<ApiItemResponse<SearchStats>>(
    `/analytics/search?range=${range}`,
  );
  return res.data;
}
