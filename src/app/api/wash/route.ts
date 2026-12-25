import { getDb } from "@/server/db";
import { ok, secured } from "@/server/http";

/** Laundry day: everything in the wash is clean again. */
export const DELETE = secured(async (_req, userId) => {
  await (await getDb()).query('update items set "inWash" = false where "userId" = $1 and "inWash"', [userId]);
  return ok();
});
