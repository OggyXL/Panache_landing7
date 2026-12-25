import { HttpError, ok, secured } from "@/server/http";
import { addPhoto, MAX_PHOTO } from "@/server/repo";

export const POST = secured(async (req, userId) => {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_PHOTO) throw new HttpError(413, "This photo is too large");
  return ok({ id: await addPhoto(userId, new Uint8Array(await req.arrayBuffer())) }, 201);
});
