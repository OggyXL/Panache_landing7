import { ok, secured } from "@/server/http";
import { searchPlaces } from "@/server/weather";

export const GET = secured(async (req) => {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  return ok(q.length < 2 ? [] : await searchPlaces(q));
});
