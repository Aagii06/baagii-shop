import type {
  Product,
  ProductAttr,
  ProductDetail,
  ProductVariant,
} from "@/types/product";
import { apiFetch } from "./client";
import { fileThumbnailUrl, fileUrl } from "./files";

export interface GetProductsParams {
  categoryId?: number;
  search?: string;
  page?: number;
  limit?: number;
  cartTypeId?: number;
}

// Raw "post" (listing) shape returned by the eshop-service backend. Only
// fields we consume are declared; the response carries more (createdById,
// isStock, deepLink, cartTypeId, timestamps, ...) that we don't map.
// `id` is the post id (used by `/post/{id}` and product links); `productId`
// points at the underlying catalogue product.
interface ApiProduct {
  id: number;
  productId?: number;
  productCode?: string;
  productName?: string;
  name?: string;
  note?: string | null;
  price: string;
  mainPrice: string;
  remain?: string;
  isActive?: boolean;
  isHot?: boolean;
  categoryId?: number;
  category?: { id: number; name: string; image?: string | null };
  images?: string[];
  /** The seller store (`/store`). */
  company?: { id: number; name: string; logo?: string | null };
  createdAt?: string;
  updatedAt?: string;
}

interface ApiListResponse<T> {
  success: boolean;
  message: string;
  data: {
    rows: T[];
    count: number;
    summary: unknown[];
  };
}

interface ApiItemResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

interface ApiPostProductBranch {
  id: number;
  branchId: number;
  remain?: string;
  branch?: { id: number; name: string };
}

interface ApiPostProduct {
  id: number;
  variantId?: number;
  variantCode?: string;
  variantName?: string;
  image?: string | null;
  images?: string[];
  price: string;
  mainPrice: string;
  remain?: string;
  attr?: Record<string, string>;
  postProductBranches?: ApiPostProductBranch[];
}

interface ApiPostAttrValue {
  id?: number;
  attrValueId: number | null;
  value: string;
  color?: string | null;
  image?: string | null;
  images?: string[];
  orderNumber?: number;
}

interface ApiPostAttr {
  id?: number;
  attrId: number;
  attrName: string;
  viewType: string;
  orderNumber?: number;
  postAttrValues?: ApiPostAttrValue[];
}

interface ApiProductDetail extends ApiProduct {
  postProducts?: ApiPostProduct[];
  postAttrs?: ApiPostAttr[];
}

function mapApiProduct(p: ApiProduct): Product {
  const price = Number(p.price);
  const mainPrice = Number(p.mainPrice);

  // No product image → the "no image" picture (SafeImage), not the category's.
  const imageId = p.images?.find((id) => fileUrl(id)) ?? null;

  return {
    id: p.id,
    name: p.productName || p.name || "",
    price,
    originalPrice: mainPrice > price ? mainPrice : undefined,
    image: fileUrl(imageId) ?? "",
    thumbnail: fileThumbnailUrl(imageId) ?? undefined,
    grid: fileUrl(imageId, "grid") ?? undefined,
    images: (p.images ?? [])
      .map((id) => fileUrl(id))
      .filter((url): url is string => url !== null),
    description: p.note ?? undefined,
    categoryId: p.categoryId ?? p.category?.id,
    brand: p.company?.name,
    storeId: p.company?.id,
    brandLogo: p.company?.logo ?? undefined,
    stock: p.remain !== undefined ? Number(p.remain) : undefined,
    updatedAt: p.updatedAt ?? p.createdAt,
  };
}

export async function getProducts(params?: GetProductsParams) {
  const query = params
    ? "?" +
      new URLSearchParams(
        Object.entries(params).reduce<Record<string, string>>(
          (acc, [key, value]) => {
            if (value !== undefined) acc[key] = String(value);
            return acc;
          },
          {},
        ),
      ).toString()
    : "";

  const res = await apiFetch<ApiListResponse<ApiProduct>>(`/post${query}`);

  return res.data.rows.filter((p) => p.isActive !== false).map(mapApiProduct);
}

function mapApiProductDetail(p: ApiProductDetail): ProductDetail {
  const base = mapApiProduct(p);

  const variants: ProductVariant[] = (p.postProducts ?? []).map((v) => {
    const price = Number(v.price);
    const mainPrice = Number(v.mainPrice);

    return {
      id: v.id,
      code: v.variantCode,
      name: v.variantName || base.name,
      image: fileUrl(v.image ?? v.images?.[0]) ?? undefined,
      price,
      originalPrice: mainPrice > price ? mainPrice : undefined,
      stock: v.remain !== undefined ? Number(v.remain) : 0,
      branchId:
        v.postProductBranches?.[0]?.branch?.id ??
        v.postProductBranches?.[0]?.branchId,
      attrs: Object.fromEntries(
        Object.entries(v.attr ?? {}).map(([attrId, value]) => [
          Number(attrId),
          value,
        ]),
      ),
    };
  });

  const byOrder = (a: { orderNumber?: number }, b: { orderNumber?: number }) =>
    (a.orderNumber ?? 0) - (b.orderNumber ?? 0);

  const attrs: ProductAttr[] = [...(p.postAttrs ?? [])]
    .sort(byOrder)
    .map((a) => ({
      id: a.attrId,
      name: a.attrName,
      viewType: a.viewType === "image" ? "image" : "text",
      values: [...(a.postAttrValues ?? [])].sort(byOrder).map((v) => ({
        id: v.attrValueId,
        value: v.value,
        color: v.color,
        image: fileUrl(v.image ?? v.images?.[0]),
        images: (v.images ?? [])
          .map((id) => fileUrl(id))
          .filter((url): url is string => url !== null),
      })),
    }));

  return { ...base, variants, attrs };
}

/** `track: false` — not a product view (e.g. quick add to cart), so the store's visit count skips it. */
export async function getProduct(
  id: number,
  { track = true }: { track?: boolean } = {},
) {
  const res = await apiFetch<ApiItemResponse<ApiProductDetail>>(
    `/post/${id}${track ? "" : "?track=0"}`,
  );

  return mapApiProductDetail(res.data);
}
