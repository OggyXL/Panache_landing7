import { ok, readBytes, secured } from "@/server/http";
import { addPhoto, MAX_PHOTO } from "@/server/repo";

export const POST = secured(async (req, userId) => {
  return ok({ id: await addPhoto(userId, await readBytes(req, MAX_PHOTO, "This photo is too large")) }, 201);
});
