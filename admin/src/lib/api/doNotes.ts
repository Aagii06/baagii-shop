import { baseCreate, baseDestroy, baseList, baseUpdate } from "./base";

/** Preset delivery instruction a shopper can tick at checkout. */
export interface DoNote {
  id: number;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DoNoteInput {
  name: string;
  description: string | null;
}

/** As the base API stores it. */
interface DoNoteRow {
  id: number;
  name: string;
  description: string | null;
  created_at: string | null;
  updated_at: string | null;
}

// "YYYY-MM-DD HH:mm:ss" in Ulaanbaatar time → ISO
const toIso = (value: string | null) =>
  value ? `${value.replace(" ", "T")}+08:00` : "";

const toNote = (row: DoNoteRow): DoNote => ({
  id: row.id,
  name: row.name,
  description: row.description,
  createdAt: toIso(row.created_at),
  updatedAt: toIso(row.updated_at ?? row.created_at),
});

const TARGET = "doNotes";

export async function getDoNotes() {
  const { rows } = await baseList<DoNoteRow>(TARGET, {
    sort: [{ selector: "id" }],
  });
  return rows.map(toNote);
}

export async function createDoNote(input: DoNoteInput) {
  return toNote(await baseCreate<DoNoteRow>(TARGET, input));
}

export async function updateDoNote(id: number, input: DoNoteInput) {
  return toNote(await baseUpdate<DoNoteRow>(TARGET, id, input));
}

export async function deleteDoNote(id: number) {
  await baseDestroy(TARGET, [id]);
}
