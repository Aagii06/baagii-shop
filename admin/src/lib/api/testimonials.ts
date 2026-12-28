import { baseCreate, baseDestroy, baseList, baseUpdate } from "./base";

/** A parent's review on the home page's "Эцэг эхчүүдийн сэтгэгдэл". */
export interface Testimonial {
  id: number;
  quote: string;
  name: string;
  /** Who they are, e.g. "2 хүүхдийн ээж". */
  role: string;
  rating: number;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface TestimonialInput {
  quote: string;
  name: string;
  role: string | null;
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
}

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
});

const TARGET = "testimonials";

/** In the home page's order: sort order, then newest first. */
export async function getTestimonials() {
  const { rows } = await baseList<TestimonialRow>(TARGET, {
    sort: [{ selector: "sortOrder" }, { selector: "id", desc: true }],
  });
  return rows.map(toTestimonial);
}

export async function createTestimonial(input: TestimonialInput) {
  return toTestimonial(await baseCreate<TestimonialRow>(TARGET, input));
}

export async function updateTestimonial(id: number, input: TestimonialInput) {
  return toTestimonial(await baseUpdate<TestimonialRow>(TARGET, id, input));
}

export async function deleteTestimonial(id: number) {
  await baseDestroy(TARGET, [id]);
}
