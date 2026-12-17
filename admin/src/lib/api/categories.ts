import { apiFetch, type ApiItemResponse } from "./client";

/** An attribute a category's products vary by, as the tree names it. */
export interface CategoryAttr {
  id: number;
  name: string;
}

// `CategoryTreeNode` in the eshop-admin OpenAPI doc.
export interface Category {
  id: number;
  parentId: number | null;
  code: string | null;
  name: string;
  image: string | null;
  style: {
    borderColor?: string;
    txtColor?: string;
    bgColor?: string;
    icon?: string;
  } | null;
  /** Undocumented; sent back unchanged when the category is saved. */
  childs?: number[] | null;
  /**
   * What its products vary by — attributes of the catalogue (`getAttrs`),
   * in the order they're entered. Only the last level — a category with no
   * subcategories — has them; `[]` sells each product in one version.
   * Saved as `attrIds`.
   */
  attrs: CategoryAttr[];
  children: Category[];
}

type CategoryNode = Omit<Category, "attrs" | "children"> & {
  attrs?: CategoryAttr[] | null;
  /** May be left out on leaves. */
  children?: CategoryNode[] | null;
};

function toCategories(list: CategoryNode[]): Category[] {
  return list.map((node) => ({
    ...node,
    attrs: node.attrs ?? [],
    children: toCategories(node.children ?? []),
  }));
}

export async function getCategoryTree() {
  const res =
    await apiFetch<ApiItemResponse<CategoryNode[] | null>>("/category/tree");
  return toCategories(res.data ?? []);
}

// Flattens the tree to a single list (parents followed by their children),
// tagging each node with its depth for indented rendering.
export function flattenCategories(
  list: Category[],
  depth = 0,
): (Category & { depth: number })[] {
  return list.flatMap((category) => [
    { ...category, depth },
    ...flattenCategories(category.children, depth + 1),
  ]);
}

/** Categories nest at most this many levels: root → sub → sub-sub → sub-sub-sub. */
export const MAX_CATEGORY_DEPTH = 4;

/** Whether a subcategory under `parent` stays within `MAX_CATEGORY_DEPTH`. */
export function canNestUnder(parent: { depth: number }): boolean {
  return parent.depth + 2 <= MAX_CATEGORY_DEPTH;
}

export function countCategories(list: Category[]): number {
  return list.reduce((sum, c) => sum + 1 + countCategories(c.children), 0);
}

/** Ids of the attributes a category's products vary by — none unless it has no subcategories. */
export function categoryAttrs(
  categories: Category[],
  id: number | null,
): number[] {
  const category = id != null ? categories.find((c) => c.id === id) : undefined;
  return category && category.children.length === 0
    ? category.attrs.map((attr) => attr.id)
    : [];
}

/** `Category` in the eshop-admin OpenAPI doc — what its writes send back. */
export interface CategoryRecord extends Omit<Category, "attrs" | "children"> {
  companyId: number;
  attrIds: number[];
  createdById: number;
  updatedById: number | null;
  deletedById: number | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

/** Fields edited on the category form. */
export interface CategoryInput {
  name: string;
  parentId: number | null;
  /** Ids, like `Category.attrs`; `[]` for a category with subcategories. */
  attrs: number[];
}

// `CategoryBody` in the eshop-admin OpenAPI doc; `companyId` comes from the
// login. The backend links `attrIds` to the category itself.
export async function createCategory(input: CategoryInput) {
  await apiFetch<ApiItemResponse<CategoryRecord | null>>("/category", {
    method: "POST",
    body: { name: input.name, parentId: input.parentId, attrIds: input.attrs },
  });
}

/** Saves the form's fields; the rest of `category` goes back as it was. */
export async function updateCategory(category: Category, input: CategoryInput) {
  await apiFetch<ApiItemResponse<CategoryRecord | null>>(
    `/category/${category.id}`,
    {
      method: "PUT",
      body: {
        name: input.name,
        parentId: input.parentId,
        code: category.code,
        image: category.image,
        childs: category.childs,
        style: category.style,
        attrIds: input.attrs,
      },
    },
  );
}

/** Levels in the category's own subtree, itself included (a leaf is 1). */
export function subtreeHeight(category: Category): number {
  return 1 + Math.max(0, ...category.children.map(subtreeHeight));
}

function inSubtree(root: Category, id: number): boolean {
  return root.id === id || root.children.some((child) => inSubtree(child, id));
}

/**
 * Whether `moving` (with everything below it) may go under `target` — or to
 * the top level when `target` is `null` — without nesting into itself or
 * past `MAX_CATEGORY_DEPTH`.
 */
export function canMoveUnder(
  moving: Category,
  target: (Category & { depth: number }) | null,
): boolean {
  if (!target) return true;
  if (inSubtree(moving, target.id)) return false;
  return target.depth + subtreeHeight(moving) <= MAX_CATEGORY_DEPTH - 1;
}

/**
 * Re-parents a category (`parentId` `null` = top level). A category that now
 * has a subcategory has no options of its own, so a former leaf it lands in
 * loses its attributes.
 */
export async function moveCategory(
  category: Category,
  parentId: number | null,
  newParent?: Category,
) {
  await updateCategory(category, {
    name: category.name,
    parentId,
    attrs: category.attrs.map((attr) => attr.id),
  });
  await releaseParentAttrs(newParent);
}

/** Once a leaf gets a subcategory its own attributes go; call after something moved under it. */
export async function releaseParentAttrs(parent?: Category) {
  if (parent && parent.children.length === 0 && parent.attrs.length > 0) {
    await updateCategory(parent, {
      name: parent.name,
      parentId: parent.parentId,
      attrs: [],
    });
  }
}

/**
 * Moves a category under `parentId` (`null` = top level) at `index` among
 * its new siblings; the backend renumbers both levels. A leaf that gets its
 * first subcategory loses its attributes there; one with products refuses.
 */
export async function moveCategoryTo(
  id: number,
  parentId: number | null,
  index: number,
) {
  await apiFetch(`/category/${id}/move`, {
    method: "PUT",
    body: { parentId, index },
  });
}

export async function deleteCategory(id: number) {
  await apiFetch<ApiItemResponse<CategoryRecord | null>>(`/category/${id}`, {
    method: "DELETE",
  });
}
