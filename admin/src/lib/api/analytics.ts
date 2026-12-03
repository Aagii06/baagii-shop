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
  pages: { path: string; title: string; views: number; users: number }[];
  /** From the shop's view_item / add_to_cart / purchase events. */
  items: { name: string; viewed: number; addedToCart: number; purchased: number }[];
}

export async function getAnalytics(range: SalesRange): Promise<Analytics> {
  const res = await apiFetch<ApiItemResponse<Analytics>>(`/analytics?range=${range}`);
  return res.data;
}
