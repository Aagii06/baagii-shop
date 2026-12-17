"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";

// How many in-app pages sit behind the current one. Every client navigation
// (Link, router.push) goes through history.pushState; browser back pops one.
// router.replace doesn't add an entry, so it isn't counted. Resets to 0 on a
// full page load, so a page opened straight from a URL falls back instead of
// leaving the site.
let depth = 0;

if (typeof window !== "undefined") {
  const push = window.history.pushState.bind(window.history);
  window.history.pushState = function pushState(
    ...args: Parameters<History["pushState"]>
  ) {
    depth++;
    return push(...args);
  };
  window.addEventListener("popstate", () => {
    depth = Math.max(0, depth - 1);
  });
}

/**
 * Returns to whichever page the user came from; with no in-app page behind
 * (opened by URL, after a reload) goes to `fallback` instead.
 */
export function useGoBack() {
  const router = useRouter();
  return useCallback(
    (fallback: string) => {
      if (depth > 0) router.back();
      else router.replace(fallback);
    },
    [router],
  );
}
