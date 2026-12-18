import { apiFetch } from "./client";

// Search terms, counted by ../backend (`searchLogs`): the search page reports
// each query once with how many products it found; the admin panel ranks them
// (most searched, searched but nothing found).
//   POST /search { q, results }
//   GET  /search/popular → ["цүнх", "гутал", …] (last 30 days, terms that find products)

export function logSearch(q: string, results: number): void {
  apiFetch("/search", { method: "POST", body: { q, results } }).catch(() => {
    // Search stats must never get in the shopper's way
  });
}

let popular: Promise<string[]> | null = null;

/** Fetched once per page load and shared by the header and the search page. */
export function getPopularSearches(): Promise<string[]> {
  popular ??= apiFetch<{ data: string[] }>("/search/popular", { auth: false })
    .then((res) => (Array.isArray(res.data) ? res.data : []))
    .catch(() => {
      popular = null;
      return [];
    });
  return popular;
}
