import { z } from "zod";
import { CATEGORY_IDS, OCCASION_IDS, PATTERNS, TYPE_IDS, typeDef } from "./catalog";
import { isISODate } from "./dates";

const id = z.uuid();
const date = z.string().refine(isISODate, "Use a real date");
const occasion = z.enum(OCCASION_IDS);
const ids = z.array(id).max(20).transform((v) => [...new Set(v)]);

const itemFields = z.object({
  name: z.string().trim().min(1, "Give the piece a name").max(80),
  category: z.enum(CATEGORY_IDS),
  type: z.enum(TYPE_IDS),
  color: z.string().regex(/^#[0-9a-f]{6}$/i, "Pick a colour"),
  pattern: z.enum(PATTERNS),
  occasions: z.array(occasion).min(1, "Choose at least one occasion").max(5),
  warmth: z.number().int().min(1).max(3),
  rainproof: z.boolean(),
  brand: z.string().trim().max(60),
  size: z.string().trim().max(20),
  cost: z.number().min(0).max(10_000_000).nullable(),
  boughtOn: date.nullable(),
  notes: z.string().trim().max(1000),
  tags: z.array(z.string().trim().min(1).max(30)).max(12),
  favourite: z.boolean(),
  inWash: z.boolean(),
  archived: z.boolean(),
  photoId: id.nullable(),
});
const typeMatches = (v: { type?: keyof typeof import("./catalog").TYPES; category?: string }) =>
  !v.type || !v.category || typeDef(v.type).category === v.category;

export const itemInput = itemFields.refine(typeMatches, "Type and category don't match");
export const itemPatch = itemFields
  .partial()
  .refine(typeMatches, "Type and category don't match")
  .refine((v) => !v.type === !v.category, "Change type and category together");
export type ItemInput = z.infer<typeof itemInput>;

export const outfitInput = z.object({
  name: z.string().trim().min(1, "Give the outfit a name").max(80),
  itemIds: ids.refine((v) => v.length > 0, "Add at least one piece"),
  occasion,
  notes: z.string().trim().max(1000),
  favourite: z.boolean(),
});
export const outfitPatch = outfitInput.partial();
export type OutfitInput = z.infer<typeof outfitInput>;

export const entryInput = z.object({
  date,
  itemIds: ids.refine((v) => v.length > 0, "Add at least one piece"),
  outfitId: id.nullable(),
  occasion,
  worn: z.boolean(),
});
export const entryPatch = entryInput.partial();
export type EntryInput = z.infer<typeof entryInput>;

export const tripInput = z.object({
  name: z.string().trim().min(1, "Name the trip").max(80),
  destination: z.string().trim().max(120),
  packLight: z.boolean(),
  days: z
    .array(
      z.object({
        date,
        occasion,
        high: z.number().min(-60).max(60),
        low: z.number().min(-60).max(60),
        rain: z.boolean(),
        itemIds: ids,
      }),
    )
    .min(1)
    .max(30, "Trips can be up to 30 days"),
  packed: z.array(id).max(300),
  extras: z.array(z.object({ id: z.string().max(40), label: z.string().trim().min(1).max(80), packed: z.boolean() })).max(60),
});
export const tripPatch = tripInput.partial();
export type TripInput = z.infer<typeof tripInput>;

const password = z.string().min(8, "Use at least 8 characters").max(200);
const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address").max(200));
export const signupInput = z.object({ name: z.string().trim().min(1, "Enter your name").max(60), email, password });
export const loginInput = z.object({ email, password: z.string().min(1, "Enter your password").max(200) });
export const forgotInput = z.object({ email });
export const resetInput = z.object({ token: z.string().min(20).max(200), password });
export const passwordInput = z.object({ current: z.string().max(200), next: password });
export const deleteInput = z.object({ password: z.string().max(200) });

export const profilePatch = z
  .object({
    name: z.string().trim().min(1, "Enter your name").max(60),
    place: z.object({ name: z.string().max(120), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) }).nullable(),
    fahrenheit: z.boolean(),
    currency: z.string().regex(/^[A-Z]{3}$/),
  })
  .partial();
