import { z } from "zod";
import { isISODate } from "@/lib/dates";
import { body, ok, secured } from "@/server/http";
import { addSample, getWardrobe, removeSample } from "@/server/repo";

const input = z.object({ today: z.string().refine(isISODate) });

export const POST = secured(async (req, userId) => {
  await addSample(userId, (await body(req, input)).today);
  return ok(await getWardrobe(userId), 201);
});
export const DELETE = secured(async (_req, userId) => {
  await removeSample(userId);
  return ok(await getWardrobe(userId));
});
