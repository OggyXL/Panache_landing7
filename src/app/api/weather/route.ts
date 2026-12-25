import { z } from "zod";
import { daysBetween, isISODate } from "@/lib/dates";
import { ok, secured } from "@/server/http";
import { forecast } from "@/server/weather";

const date = z.string().refine(isISODate);
const input = z
  .object({ lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180), start: date, end: date })
  .refine((v) => v.end >= v.start && daysBetween(v.start, v.end) <= 31, "Choose up to 30 days");

export const GET = secured(async (req) => {
  const { lat, lon, start, end } = input.parse(Object.fromEntries(new URL(req.url).searchParams));
  return ok(await forecast(lat, lon, start, end));
});
