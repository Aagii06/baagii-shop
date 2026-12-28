import { apiFetch, type ApiItemResponse, type ApiListResponse } from "./client";

/**
 * The backend's generic CRUD (`/api/base/:target`, backend/api/base). Rows
 * come back as stored: snake_case columns, dates as "YYYY-MM-DD HH:mm:ss".
 * Each target's access is set in backend/api/base/config/<target>.js.
 */

export interface BaseListQuery {
  take?: number;
  skip?: number;
  /** e.g. `[{ selector: "id", desc: true }]` */
  sort?: { selector: string; desc?: boolean }[];
  /** e.g. `["name", "contains", "залга"]` */
  filter?: unknown[];
  /** Columns to return, e.g. `["id", "name"]`. */
  select?: unknown[];
}

function query({ take, skip, sort, filter, select }: BaseListQuery) {
  const params = new URLSearchParams();
  if (take !== undefined) params.set("take", String(take));
  if (skip !== undefined) params.set("skip", String(skip));
  if (sort) params.set("sort", JSON.stringify(sort));
  if (filter) params.set("filter", JSON.stringify(filter));
  if (select) params.set("select", JSON.stringify(select));
  const s = params.toString();
  return s ? `?${s}` : "";
}

export async function baseList<T>(target: string, q: BaseListQuery = {}) {
  const res = await apiFetch<ApiListResponse<T>>(`/base/${target}${query(q)}`);
  return { rows: res.data?.rows ?? [], count: res.data?.count ?? 0 };
}

export async function baseShow<T>(target: string, id: number) {
  const res = await apiFetch<ApiItemResponse<T>>(`/base/${target}/${id}`);
  return res.data;
}

export async function baseCreate<T>(target: string, body: object) {
  const res = await apiFetch<ApiItemResponse<T>>(`/base/${target}`, {
    method: "POST",
    body,
  });
  return res.data;
}

export async function baseUpdate<T>(target: string, id: number, body: object) {
  const res = await apiFetch<ApiItemResponse<T>>(`/base/${target}/${id}`, {
    method: "PUT",
    body,
  });
  return res.data;
}

/** Deletes several rows at once; status tables only mark them deleted. */
export async function baseDestroy(target: string, ids: number[]) {
  const res = await apiFetch<
    ApiItemResponse<{ ids: number[]; skippedIds: number[] }>
  >(`/base/${target}`, { method: "DELETE", body: { ids } });
  return res.data;
}
