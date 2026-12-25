import type { ZodType } from "zod";
import { entryInput, entryPatch, itemInput, itemPatch, outfitInput, outfitPatch, tripInput, tripPatch } from "@/lib/schemas";
import { sampleItems, sampleWears } from "@/lib/sample";
import { addDays } from "@/lib/dates";
import type { Entry, Item, Outfit, Profile, Trip, TripDay, Wardrobe } from "@/lib/types";
import { getDb, type Queryable } from "./db";
import { HttpError } from "./http";

const CREATED = `to_char(created, 'YYYY-MM-DD') as "createdOn"`;
const KINDS = {
  items: {
    create: itemInput as ZodType<Record<string, unknown>>,
    patch: itemPatch as ZodType<Record<string, unknown>>,
    select: `id, name, category, type, color, pattern, occasions, warmth, rainproof, brand, size, cost, "boughtOn", notes, tags, favourite, "inWash", archived, "photoId", sample, ${CREATED}`,
    max: 2000,
  },
  outfits: {
    create: outfitInput as ZodType<Record<string, unknown>>,
    patch: outfitPatch as ZodType<Record<string, unknown>>,
    select: `id, name, "itemIds", occasion, notes, favourite, ${CREATED}`,
    max: 2000,
  },
  entries: {
    create: entryInput as ZodType<Record<string, unknown>>,
    patch: entryPatch as ZodType<Record<string, unknown>>,
    select: `id, date, "itemIds", "outfitId", occasion, worn`,
    max: 20000,
  },
  trips: {
    create: tripInput as ZodType<Record<string, unknown>>,
    patch: tripPatch as ZodType<Record<string, unknown>>,
    select: `id, name, destination, "packLight", days, packed, extras`,
    max: 300,
  },
};
export type Kind = keyof typeof KINDS;
export const isKind = (k: string): k is Kind => Object.hasOwn(KINDS, k);

const JSON_COLUMNS = new Set(["days", "extras", "place"]);
const toParam = (key: string, v: unknown) => (JSON_COLUMNS.has(key) && v !== null ? JSON.stringify(v) : v);

/** Rejects references to clothes, photos or outfits that belong to someone else or are gone. */
async function checkRefs(q: Queryable, userId: string, data: Record<string, unknown>) {
  const ids = new Set<string>([
    ...((data.itemIds as string[]) ?? []),
    ...((data.packed as string[]) ?? []),
    ...((data.days as TripDay[]) ?? []).flatMap((d) => d.itemIds),
  ]);
  if (ids.size) {
    const [{ n }] = await q.query<{ n: number }>('select count(*)::int as n from items where "userId" = $1 and id::text = any($2::text[])', [
      userId,
      [...ids],
    ]);
    if (n !== ids.size) throw new HttpError(409, "One of these pieces no longer exists. Reload the page and try again.");
  }
  for (const [key, table] of [
    ["photoId", "photos"],
    ["outfitId", "outfits"],
  ] as const) {
    if (!data[key]) continue;
    const found = await q.query(`select 1 from ${table} where id = $1 and "userId" = $2`, [data[key], userId]);
    if (!found.length) throw new HttpError(409, `That ${key === "photoId" ? "photo" : "outfit"} no longer exists.`);
  }
}

/** The latest calendar date anywhere on Earth right now. */
const latestToday = () => new Date(Date.now() + 14 * 36e5).toISOString().slice(0, 10);
function checkEntry(kind: Kind, row: Record<string, unknown>) {
  if (kind === "entries" && row.worn && (row.date as string) > latestToday()) throw new HttpError(400, "You can only log wears up to today");
}

async function insert(q: Queryable, kind: Kind, userId: string, data: Record<string, unknown>) {
  const keys = Object.keys(data);
  const [row] = await q.query(
    `insert into ${kind} ("userId", ${keys.map((k) => `"${k}"`).join(", ")})
     values ($1, ${keys.map((_, i) => `$${i + 2}`).join(", ")}) returning ${KINDS[kind].select}`,
    [userId, ...keys.map((k) => toParam(k, data[k]))],
  );
  return row;
}

export async function createRow(kind: Kind, userId: string, input: unknown) {
  const data = KINDS[kind].create.parse(input);
  checkEntry(kind, data);
  return (await getDb()).tx(async (q) => {
    const [{ n }] = await q.query<{ n: number }>(`select count(*)::int as n from ${kind} where "userId" = $1`, [userId]);
    if (n >= KINDS[kind].max) throw new HttpError(400, `You've reached the limit of ${KINDS[kind].max}. Delete some first.`);
    await checkRefs(q, userId, data);
    return insert(q, kind, userId, data);
  });
}

export async function updateRow(kind: Kind, userId: string, id: string, input: unknown) {
  const data = KINDS[kind].patch.parse(input);
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);
  if (!keys.length) throw new HttpError(400, "Nothing to change");
  return (await getDb()).tx(async (q) => {
    await checkRefs(q, userId, data);
    const [before] = await q.query<{ photoId?: string | null }>(`select * from ${kind} where id = $1 and "userId" = $2 for update`, [id, userId]);
    if (!before) throw new HttpError(404, "This no longer exists. Reload the page.");
    const [row] = await q.query(
      `update ${kind} set ${keys.map((k, i) => `"${k}" = $${i + 3}`).join(", ")} where id = $1 and "userId" = $2 returning ${KINDS[kind].select}`,
      [id, userId, ...keys.map((k) => toParam(k, data[k]))],
    );
    checkEntry(kind, row);
    if ("photoId" in data && before.photoId && before.photoId !== data.photoId)
      await q.query('delete from photos where id = $1 and "userId" = $2', [before.photoId, userId]);
    return row;
  });
}

async function removeItems(q: Queryable, userId: string, ids: string[]) {
  if (!ids.length) return;
  await q.query(
    `delete from photos where "userId" = $1 and id in (select "photoId" from items where "userId" = $1 and id::text = any($2::text[]))`,
    [userId, ids],
  );
  for (const [table, col] of [
    ["outfits", "itemIds"],
    ["entries", "itemIds"],
    ["trips", "packed"],
  ])
    await q.query(
      `update ${table} set "${col}" = array(select x from unnest("${col}") with ordinality u(x, n) where x <> all($2::text[]) order by n)
       where "userId" = $1 and "${col}" && $2::text[]`,
      [userId, ids],
    );
  await q.query(`delete from entries where "userId" = $1 and cardinality("itemIds") = 0`, [userId]);
  await q.query(`delete from outfits where "userId" = $1 and cardinality("itemIds") = 0`, [userId]);
  const gone = new Set(ids);
  for (const t of await q.query<{ id: string; days: TripDay[] }>('select id, days from trips where "userId" = $1', [userId]))
    if (t.days.some((d) => d.itemIds.some((i) => gone.has(i))))
      await q.query("update trips set days = $2 where id = $1", [
        t.id,
        JSON.stringify(t.days.map((d) => ({ ...d, itemIds: d.itemIds.filter((i) => !gone.has(i)) }))),
      ]);
  await q.query(`delete from items where "userId" = $1 and id::text = any($2::text[])`, [userId, ids]);
}

export async function deleteRow(kind: Kind, userId: string, id: string) {
  await (await getDb()).tx(async (q) => {
    if (kind === "items") return removeItems(q, userId, [id]);
    await q.query(`delete from ${kind} where id = $1 and "userId" = $2`, [id, userId]);
  });
}

export async function getProfile(userId: string, q?: Queryable): Promise<Profile> {
  const [p] = await (q ?? (await getDb())).query<Profile>("select name, email, place, fahrenheit, currency from users where id = $1", [userId]);
  return p;
}
export async function updateProfile(userId: string, data: Record<string, unknown>) {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);
  const db = await getDb();
  if (keys.length)
    await db.query(`update users set ${keys.map((k, i) => `"${k}" = $${i + 2}`).join(", ")} where id = $1`, [
      userId,
      ...keys.map((k) => toParam(k, data[k])),
    ]);
  return getProfile(userId);
}

export async function getWardrobe(userId: string): Promise<Wardrobe> {
  const db = await getDb();
  const all = <T,>(kind: Kind, order: string) =>
    db.query<T>(`select ${KINDS[kind].select} from ${kind} where "userId" = $1 order by ${order}`, [userId]);
  const [profile, items, outfits, entries, trips] = await Promise.all([
    getProfile(userId),
    all<Item>("items", "created desc, id"),
    all<Outfit>("outfits", "created desc, id"),
    all<Entry>("entries", "date desc, created desc"),
    all<Trip>("trips", "created desc"),
  ]);
  return { profile, items, outfits, entries, trips };
}

export async function addSample(userId: string, today: string) {
  await (await getDb()).tx(async (q) => {
    await q.query("select 1 from users where id = $1 for update", [userId]);
    const had = await q.query('select 1 from items where "userId" = $1 and sample limit 1', [userId]);
    if (had.length) throw new HttpError(409, "The sample wardrobe is already here");
    const ids: string[] = [];
    for (const item of sampleItems) {
      const row = await insert(q, "items", userId, { ...item, sample: true });
      ids.push(row.id as string);
    }
    // Added before the first logged wear, one after another, so "days unworn" and "newest first" read sensibly.
    await q.query(`update items set created = now() - interval '90 days' - array_position($2::text[], id::text) * interval '1 minute' where "userId" = $1 and sample`, [
      userId,
      ids,
    ]);
    for (const w of sampleWears)
      await insert(q, "entries", userId, {
        date: addDays(today, -w.ago),
        itemIds: w.pieces.map((i) => ids[i]),
        outfitId: null,
        occasion: w.occasion,
        worn: true,
      });
  });
}
export async function removeSample(userId: string) {
  await (await getDb()).tx(async (q) => {
    const rows = await q.query<{ id: string }>('select id from items where "userId" = $1 and sample', [userId]);
    await removeItems(q, userId, rows.map((r) => r.id));
  });
}

/** The real image type, read from the file's first bytes. */
export function sniffImage(b: Uint8Array) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  const text = (a: number, z: number) => String.fromCharCode(...b.slice(a, z));
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "image/webp";
  return null;
}
export const MAX_PHOTO = 4 * 1024 * 1024;

export async function addPhoto(userId: string, data: Uint8Array) {
  if (data.length > MAX_PHOTO) throw new HttpError(413, "This photo is too large");
  const mime = sniffImage(data);
  if (!mime) throw new HttpError(415, "Use a JPEG, PNG or WebP photo");
  const db = await getDb();
  // Photos from forms that were never saved.
  await db.query(
    `delete from photos p where "userId" = $1 and created < now() - interval '1 day' and not exists (select 1 from items where "photoId" = p.id)`,
    [userId],
  );
  const [{ n }] = await db.query<{ n: number }>('select count(*)::int as n from photos where "userId" = $1', [userId]);
  if (n >= 2500) throw new HttpError(400, "You've reached the photo limit");
  const [row] = await db.query<{ id: string }>('insert into photos ("userId", mime, data) values ($1, $2, $3) returning id', [userId, mime, data]);
  return row.id;
}
export async function getPhoto(userId: string, id: string) {
  const [row] = await (await getDb()).query<{ mime: string; data: Uint8Array }>('select mime, data from photos where id = $1 and "userId" = $2', [id, userId]);
  return row ?? null;
}
