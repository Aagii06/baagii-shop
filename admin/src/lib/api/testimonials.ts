import {
  baseCreate,
  baseDestroy,
  baseList,
  baseShow,
  baseUpdate,
} from "./base";
import { ApiError } from "./errors";

// The shop's "Эцэг эхчүүдийн сэтгэгдэл" on the home page, through the
// generic base API (`/base/testimonials`, backend/api/base/config/
// testimonials.js). The shop and the app show the active ones, lowest sort
// order first.

export interface Testimonial {
  id: number;
  quote: string;
  name: string;
  /** e.g. "4 настай охины ээж". */
  role: string;
  /** 1–5 stars. */
  rating: number;
  sortOrder: number;
  isActive?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Fields edited on the testimonial form. */
export interface TestimonialInput {
  quote: string;
  name: string;
  role: string;
  rating: number;
  sortOrder: number;
  isActive: boolean;
}

/** As the base API stores it. */
interface TestimonialRow {
  id: number;
  quote: string | null;
  name: string | null;
  role: string | null;
  rating: number | null;
  sort_order: number | null;
  is_active: boolean | number | null;
  created_at: string | null;
  updated_at: string | null;
}

const TARGET = "testimonials";

// "YYYY-MM-DD HH:mm:ss" in Ulaanbaatar time → ISO
const toIso = (value: string | null) =>
  value ? `${value.replace(" ", "T")}+08:00` : "";

const toTestimonial = (row: TestimonialRow): Testimonial => ({
  id: row.id,
  quote: row.quote ?? "",
  name: row.name ?? "",
  role: row.role ?? "",
  rating: row.rating ?? 5,
  sortOrder: row.sort_order ?? 0,
  isActive: Boolean(row.is_active),
  createdAt: toIso(row.created_at),
  updatedAt: toIso(row.updated_at ?? row.created_at),
});

/** In the home page's order: sort order, then newest first. */
export async function getTestimonials() {
  const { rows } = await baseList<TestimonialRow>(TARGET, {
    sort: [{ selector: "sortOrder" }, { selector: "id", desc: true }],
  });
  return rows.map(toTestimonial);
}

export async function getTestimonial(id: number): Promise<Testimonial | null> {
  try {
    return toTestimonial(await baseShow<TestimonialRow>(TARGET, id));
  } catch (err) {
    // A missing row comes back as HTTP 200 with success: false.
    if (err instanceof ApiError && err.status === 200) return null;
    throw err;
  }
}

/** `id` is `null` for a new one. */
export async function saveTestimonial(
  id: number | null,
  input: TestimonialInput,
) {
  const body = { ...input, role: input.role.trim() || null };
  if (id == null) await baseCreate(TARGET, body);
  else await baseUpdate(TARGET, id, body);
}

export async function deleteTestimonial(id: number) {
  await baseDestroy(TARGET, [id]);
}
