import { beforeAll, describe, expect, it } from "vitest";
import { sampleItems } from "@/lib/sample";
import { z } from "zod";
import type { Entry, Item, Outfit, Trip } from "@/lib/types";
import { hashPassword, underLimit, verifyPassword } from "@/server/auth";
import { body, readBytes } from "@/server/http";
import { openEmbedded, openPostgres, setDbForTests, type Db } from "@/server/db";
import { addPhoto, addSample, createRow, deleteRow, getPhoto, getWardrobe, removeSample, updateProfile, updateRow } from "@/server/repo";

let db: Db;
let n = 0;
const user = async () => (await db.query<{ id: string }>("insert into users (email, name, password) values ($1, 'T', 'x') returning id", [`u${n++}@example.com`]))[0].id;
const item = async (u: string, over = {}) => (await createRow("items", u, { ...sampleItems[0], ...over })) as unknown as Item;
const entry = (itemIds: string[], over = {}) => ({ date: "2026-01-05", itemIds, outfitId: null, occasion: "casual", worn: true, ...over });
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 250]);

beforeAll(async () => {
  // Point TEST_DATABASE_URL at an empty scratch database to run these on a real server.
  const url = process.env.TEST_DATABASE_URL;
  db = url ? await openPostgres(url) : await openEmbedded();
  setDbForTests(db);
}, 30_000);

describe("wardrobe storage", () => {
  it("round-trips a piece, including awkward text", async () => {
    const u = await user();
    const name = `O'Brien "tee"; drop table items; -- 👕`;
    const row = await item(u, { name, tags: ["a,b", 'c"d', "{x}"], cost: 12.5 });
    const [read] = (await getWardrobe(u)).items;
    expect(read).toEqual(row);
    expect(read).toMatchObject({ name, tags: ["a,b", 'c"d', "{x}"], cost: 12.5, sample: false });
    expect(read).not.toHaveProperty("userId");
  });
  it("keeps accounts apart", async () => {
    const [a, b] = [await user(), await user()];
    const mine = await item(a);
    const photo = await addPhoto(a, PNG);
    await expect(updateRow("items", b, mine.id, { name: "stolen" })).rejects.toMatchObject({ status: 404 });
    await deleteRow("items", b, mine.id);
    expect((await getWardrobe(a)).items).toHaveLength(1);
    await expect(createRow("outfits", b, { name: "x", itemIds: [mine.id], occasion: "casual", notes: "", favourite: false })).rejects.toMatchObject({ status: 409 });
    await expect(createRow("items", b, { ...sampleItems[0], photoId: photo })).rejects.toMatchObject({ status: 409 });
    expect(await getPhoto(b, photo)).toBeNull();
    expect((await getWardrobe(b)).items).toHaveLength(0);
  });
  it("rejects fields a visitor may not set, and bad values", async () => {
    const u = await user();
    const row = await item(u);
    await expect(updateRow("items", u, row.id, { userId: await user() })).rejects.toMatchObject({ status: 400 });
    await expect(updateRow("items", u, row.id, { type: "jeans" })).rejects.toThrow();
    await expect(createRow("items", u, { ...sampleItems[0], category: "shoes" })).rejects.toThrow();
    await expect(createRow("entries", u, entry([row.id], { date: "2026-02-31" }))).rejects.toThrow();
    await expect(createRow("entries", u, entry([row.id], { date: "2999-01-01" }))).rejects.toMatchObject({ status: 400 });
  });
  it("won't mark a future plan as worn, and leaves it unchanged", async () => {
    const u = await user();
    const row = await item(u);
    const plan = (await createRow("entries", u, entry([row.id], { date: "2999-01-01", worn: false }))) as unknown as Entry;
    await expect(updateRow("entries", u, plan.id, { worn: true })).rejects.toMatchObject({ status: 400 });
    expect((await getWardrobe(u)).entries[0].worn).toBe(false);
  });
  it("cleans up everywhere when a piece is deleted", async () => {
    const u = await user();
    const [a, b] = [await item(u), await item(u)];
    await createRow("outfits", u, { name: "both", itemIds: [b.id, a.id], occasion: "casual", notes: "", favourite: false });
    await createRow("outfits", u, { name: "only a", itemIds: [a.id], occasion: "casual", notes: "", favourite: false });
    await createRow("entries", u, entry([a.id, b.id]));
    await createRow("entries", u, entry([a.id]));
    const day = { date: "2026-05-01", occasion: "casual", high: 20, low: 10, rain: false, itemIds: [a.id, b.id] };
    await createRow("trips", u, { name: "t", destination: "", packLight: true, days: [day], packed: [a.id], extras: [] });
    await deleteRow("items", u, a.id);
    const w = await getWardrobe(u);
    expect(w.outfits.map((o) => [o.name, o.itemIds])).toEqual([["both", [b.id]]]);
    expect(w.entries.map((e) => e.itemIds)).toEqual([[b.id]]);
    expect(w.trips[0].days[0].itemIds).toEqual([b.id]);
    expect(w.trips[0].packed).toEqual([]);
  });
  it("keeps the wear log when an outfit is deleted", async () => {
    const u = await user();
    const a = await item(u);
    const o = (await createRow("outfits", u, { name: "o", itemIds: [a.id], occasion: "casual", notes: "", favourite: false })) as unknown as Outfit;
    await createRow("entries", u, entry([a.id], { outfitId: o.id }));
    await deleteRow("outfits", u, o.id);
    expect((await getWardrobe(u)).entries[0]).toMatchObject({ outfitId: null, itemIds: [a.id] });
  });
  it("stores photos, drops replaced ones, and refuses other files", async () => {
    const u = await user();
    const first = await addPhoto(u, PNG);
    expect(new Uint8Array((await getPhoto(u, first))!.data)).toEqual(PNG);
    const row = await item(u, { photoId: first });
    const second = await addPhoto(u, PNG);
    await updateRow("items", u, row.id, { photoId: second });
    expect(await getPhoto(u, first)).toBeNull();
    await deleteRow("items", u, row.id);
    expect(await getPhoto(u, second)).toBeNull();
    await expect(addPhoto(u, new TextEncoder().encode("<svg onload=alert(1)>"))).rejects.toMatchObject({ status: 415 });
  });
  it("adds the sample once and removes only the sample", async () => {
    const u = await user();
    const own = await item(u, { name: "mine" });
    await addSample(u, "2026-03-10");
    await expect(addSample(u, "2026-03-10")).rejects.toMatchObject({ status: 409 });
    let w = await getWardrobe(u);
    expect(w.items).toHaveLength(sampleItems.length + 1);
    expect(w.entries.length).toBeGreaterThan(5);
    await removeSample(u);
    w = await getWardrobe(u);
    expect(w.items.map((i) => i.id)).toEqual([own.id]);
    expect(w.entries).toEqual([]);
  });
  it("stores JSON columns for trips and the profile city", async () => {
    const u = await user();
    const place = { name: "Surat, Gujarat, India", lat: 21.17, lon: 72.83 };
    expect((await updateProfile(u, { place })).place).toEqual(place);
    expect((await updateProfile(u, { place: null })).place).toBeNull();
    const extras = [{ id: "x", label: `it's "fine"`, packed: false }];
    const t = (await createRow("trips", u, { name: "t", destination: "", packLight: false, days: [{ date: "2026-05-01", occasion: "work", high: 1.5, low: -3, rain: true, itemIds: [] }], packed: [], extras })) as unknown as Trip;
    expect(t.extras).toEqual(extras);
    expect(t.days[0].low).toBe(-3);
  });
});

it("checks passwords", async () => {
  const h = await hashPassword("correct horse");
  expect(await verifyPassword("correct horse", h)).toBe(true);
  expect(await verifyPassword("wrong", h)).toBe(false);
  expect(await verifyPassword("anything", undefined)).toBe(false);
});

describe("request limits", () => {
  it("counts attempts sent at the same moment", async () => {
    const key = `test:${Math.random()}`;
    const results = await Promise.all(Array.from({ length: 30 }, () => underLimit(key, 10, 15)));
    expect(results.filter(Boolean)).toHaveLength(10);
  });
  it("stops reading an oversized body that does not state its size", async () => {
    let sent = 0;
    const stream = new ReadableStream({ pull: (c) => (sent++, c.enqueue(new Uint8Array(1000))) });
    const req = new Request("http://x", { method: "POST", body: stream, duplex: "half" } as RequestInit);
    await expect(readBytes(req, 5000, "Too large")).rejects.toMatchObject({ status: 413 });
    expect(sent).toBeLessThan(10);
  });
  it("drops NUL characters, which Postgres cannot store", async () => {
    const req = new Request("http://x", { method: "POST", body: JSON.stringify({ name: "a\0b" }) });
    expect(await body(req, z.object({ name: z.string() }))).toEqual({ name: "ab" });
  });
});
