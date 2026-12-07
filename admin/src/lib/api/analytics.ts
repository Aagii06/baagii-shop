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
  origin?: { uvs: number; ub?: number; other: number };
  pages: { path: string; title: string; views: number; users: number }[];
  /** From the shop's view_item / add_to_cart / purchase events. */
  items: { name: string; viewed: number; addedToCart: number; purchased: number }[];
}

export async function getAnalytics(range: SalesRange): Promise<Analytics> {
  const res = await apiFetch<ApiItemResponse<Analytics>>(`/analytics?range=${range}`);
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

export async function getStoreVisits(range: SalesRange): Promise<{ range: SalesRange; rows: StoreVisits[] }> {
  const res = await apiFetch<ApiItemResponse<{ range: SalesRange; rows: StoreVisits[] }>>(
    `/analytics/stores?range=${range}`
  );
  return res.data;
}
